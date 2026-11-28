import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../test/renderWithProviders';
import { productsApi } from '../products/productsApi';
import { initialProductsState } from '../products/productsSlice';
import { drill } from '../products/testData';
import { checkoutApi } from './checkoutApi';
import { initialCheckoutState } from './checkoutSlice';
import { MAX_RECOVERY_ATTEMPTS, REDIRECT_SECONDS, ResultScreen } from './ResultScreen';
import { transaction } from './testData';

const state = (overrides = {}) => ({
  products: { ...initialProductsState, items: [drill], status: 'succeeded' as const },
  checkout: { ...initialCheckoutState, step: 'result' as const, transactionId: 'tx-1', ...overrides },
});

describe('ResultScreen', () => {
  beforeEach(() => jest.spyOn(productsApi, 'list').mockResolvedValue({ ok: true, data: [drill] }));
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('shows the approved result with the order details', async () => {
    jest.spyOn(checkoutApi, 'getTransaction').mockResolvedValue({ ok: true, data: { ...transaction, status: 'APPROVED' } });
    renderWithProviders(<ResultScreen />, { preloadedState: state({ transaction: { ...transaction, status: 'APPROVED' } }) });

    expect(screen.getByRole('heading', { name: '¡Pago aprobado!' })).toBeInTheDocument();
    expect(screen.getByText('FP-ABC-123')).toBeInTheDocument();
    expect(screen.getByText('Taladro percutor × 1')).toBeInTheDocument();
    expect(screen.getByText(/402\.900/)).toBeInTheDocument();
    expect(screen.getByText(`Volviendo a la tienda en ${REDIRECT_SECONDS} segundos…`)).toBeInTheDocument();
  });

  it('polls a PENDING transaction until it is final (e.g. after a page refresh)', async () => {
    jest.useFakeTimers();
    const get = jest
      .spyOn(checkoutApi, 'getTransaction')
      .mockResolvedValueOnce({ ok: true, data: transaction })
      .mockResolvedValueOnce({ ok: true, data: { ...transaction, status: 'DECLINED', statusMessage: 'Fondos insuficientes' } });
    renderWithProviders(<ResultScreen />, { preloadedState: state() });

    expect(screen.getByRole('heading', { name: 'Procesando tu pago…' })).toBeInTheDocument();
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(get).toHaveBeenCalledWith('tx-1');
    await act(async () => {
      await jest.advanceTimersByTimeAsync(2000);
    });
    expect(screen.getByRole('heading', { name: 'Pago rechazado' })).toBeInTheDocument();
    expect(screen.getByText('Fondos insuficientes')).toBeInTheDocument();
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('returns to the store automatically and reloads the stock', async () => {
    jest.useFakeTimers();
    const { store } = renderWithProviders(<ResultScreen />, {
      preloadedState: state({ transaction: { ...transaction, status: 'ERROR' } }),
    });
    expect(screen.getByRole('heading', { name: 'No pudimos completar el pago' })).toBeInTheDocument();
    for (let second = 0; second <= REDIRECT_SECONDS; second++) {
      await act(async () => {
        await jest.advanceTimersByTimeAsync(1000);
      });
    }
    expect(store.getState().checkout.step).toBe('product');
    expect(productsApi.list).toHaveBeenCalled();
  });

  it('loads the catalog after a reload to name the product', async () => {
    renderWithProviders(<ResultScreen />, {
      preloadedState: {
        ...state({ transaction: { ...transaction, status: 'APPROVED' } }),
        products: initialProductsState,
      },
    });
    expect(await screen.findByText('Taladro percutor × 1')).toBeInTheDocument();
    expect(productsApi.list).toHaveBeenCalled();
  });

  it('lets the customer go back right away', async () => {
    const { store } = renderWithProviders(<ResultScreen />, {
      preloadedState: state({ transaction: { ...transaction, status: 'VOIDED' } }),
    });
    await userEvent.click(screen.getByRole('button', { name: 'Volver a la tienda' }));
    expect(store.getState().checkout.step).toBe('product');
  });

  it('handles an unknown transaction', async () => {
    jest
      .spyOn(checkoutApi, 'getTransaction')
      .mockResolvedValue({ ok: false, error: { code: 'TRANSACTION_NOT_FOUND', status: 404 } });
    renderWithProviders(<ResultScreen />, { preloadedState: state() });
    expect(await screen.findByRole('heading', { name: 'No encontramos tu pedido.' })).toBeInTheDocument();
  });

  it('tells the customer to come back later after a long wait', async () => {
    jest.useFakeTimers();
    jest.spyOn(checkoutApi, 'getTransaction').mockResolvedValue({ ok: true, data: transaction });
    renderWithProviders(<ResultScreen />, { preloadedState: state() });
    for (let i = 0; i < 61; i++) {
      await act(async () => {
        await jest.advanceTimersByTimeAsync(2000);
      });
    }
    await waitFor(() => expect(screen.getByText(/sigue en proceso/)).toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Volver a la tienda' })).toBeInTheDocument();
  });

  describe('after a reload in the middle of the payment', () => {
    const interrupted = { transactionId: null, paymentKey: 'key-1', productId: drill.id, delivery: undefined };

    it('finds the transaction by its idempotency key and shows its status', async () => {
      const find = jest
        .spyOn(checkoutApi, 'findTransactionByKey')
        .mockResolvedValue({ ok: true, data: { ...transaction, status: 'APPROVED' } });
      const { store } = renderWithProviders(<ResultScreen />, {
        preloadedState: state({ ...interrupted, delivery: initialCheckoutState.delivery }),
      });
      expect(await screen.findByRole('heading', { name: '¡Pago aprobado!' })).toBeInTheDocument();
      expect(find).toHaveBeenCalledWith('key-1');
      expect(store.getState().checkout).toMatchObject({ transactionId: 'tx-1', paymentKey: null });
    });

    it('goes back to the form when the payment never reached the server', async () => {
      jest.useFakeTimers();
      const find = jest
        .spyOn(checkoutApi, 'findTransactionByKey')
        .mockResolvedValue({ ok: false, error: { code: 'TRANSACTION_NOT_FOUND', status: 404 } });
      const { store } = renderWithProviders(<ResultScreen />, {
        preloadedState: state({ ...interrupted, delivery: initialCheckoutState.delivery }),
      });
      for (let i = 0; i < MAX_RECOVERY_ATTEMPTS + 1; i++) {
        await act(async () => {
          await jest.advanceTimersByTimeAsync(2000);
        });
      }
      expect(find).toHaveBeenCalledTimes(MAX_RECOVERY_ATTEMPTS);
      expect(store.getState().checkout).toMatchObject({
        step: 'details',
        paymentKey: null,
        payErrorCode: 'PAYMENT_NOT_RECEIVED',
      });
    });
  });
});

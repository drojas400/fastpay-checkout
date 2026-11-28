import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../test/renderWithProviders';
import { drill } from '../products/testData';
import { initialCheckoutState } from './checkoutSlice';
import { SummaryBackdrop } from './SummaryBackdrop';
import { config, delivery, tokenizedCard } from './testData';

const state = (language: 'es' | 'en' = 'es') => ({
  ui: { language },
  checkout: { ...initialCheckoutState, step: 'summary' as const, productId: drill.id, quantity: 2, delivery, config, card: tokenizedCard },
});

describe('SummaryBackdrop', () => {
  it('shows the price breakdown, card and delivery address', () => {
    renderWithProviders(<SummaryBackdrop product={drill} config={config} card={tokenizedCard} onPay={jest.fn()} />, {
      preloadedState: state(),
    });
    expect(screen.getByRole('dialog', { name: 'Resumen del pago' })).toBeInTheDocument();
    expect(screen.getByText('Taladro percutor × 2')).toBeInTheDocument();
    expect(screen.getByText(/779\.800/)).toBeInTheDocument();
    expect(screen.getByText(/3\.000/)).toBeInTheDocument();
    expect(screen.getByText(/10\.000/)).toBeInTheDocument();
    expect(screen.getAllByText(/792\.800/).length).toBeGreaterThan(0);
    expect(screen.getByText(/•••• 4242/)).toBeInTheDocument();
    expect(screen.getByText(/Calle 123 # 45-67, Bogotá, Cundinamarca/)).toBeInTheDocument();
    expect(screen.queryByText(/US\$/)).not.toBeInTheDocument();
  });

  it('shows the USD reference in English', () => {
    renderWithProviders(<SummaryBackdrop product={drill} config={config} card={tokenizedCard} onPay={jest.fn()} />, {
      preloadedState: state('en'),
    });
    expect(screen.getByText('≈ US$226.61 · Charged in COP')).toBeInTheDocument();
  });

  it('pays or goes back to edit the details', async () => {
    const onPay = jest.fn();
    const { store } = renderWithProviders(
      <SummaryBackdrop product={drill} config={config} card={tokenizedCard} onPay={onPay} />,
      { preloadedState: state() },
    );
    await userEvent.click(screen.getByRole('button', { name: /^Pagar/ }));
    expect(onPay).toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Editar datos' }));
    expect(store.getState().checkout).toMatchObject({ step: 'details', card: null });
  });

  it('disables the actions while the payment is processing', () => {
    renderWithProviders(
      <SummaryBackdrop product={drill} config={config} card={{ ...tokenizedCard, brand: 'AMEX' }} paying onPay={jest.fn()} />,
      { preloadedState: state() },
    );
    expect(screen.getByRole('button', { name: 'Procesando pago…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Editar datos' })).toBeDisabled();
    expect(screen.queryByTestId('card-brand')).not.toBeInTheDocument();
  });

  it('shows the payment error returned by the API', () => {
    renderWithProviders(<SummaryBackdrop product={drill} config={config} card={tokenizedCard} onPay={jest.fn()} />, {
      preloadedState: { checkout: { ...state().checkout, payErrorCode: 'OUT_OF_STOCK' } },
    });
    expect(screen.getByRole('alert')).toHaveTextContent('Ya no hay unidades suficientes');
  });
});

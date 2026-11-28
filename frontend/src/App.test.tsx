import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';
import { checkoutApi } from './features/checkout/checkoutApi';
import { initialCheckoutState } from './features/checkout/checkoutSlice';
import { config, delivery, tokenizedCard, transaction } from './features/checkout/testData';
import { productsApi } from './features/products/productsApi';
import { drill } from './features/products/testData';
import { renderWithProviders } from './test/renderWithProviders';

describe('App', () => {
  beforeEach(() => {
    jest.spyOn(productsApi, 'list').mockResolvedValue({ ok: true, data: [drill] });
    jest.spyOn(checkoutApi, 'getConfig').mockResolvedValue({ ok: true, data: config });
  });
  afterEach(() => jest.restoreAllMocks());

  it('renders the shell and catalog in Spanish by default', async () => {
    renderWithProviders(<App />);
    expect(screen.getByText('FastPay')).toBeInTheDocument();
    expect(screen.getByText('Herramientas a un clic')).toBeInTheDocument();
    expect(await screen.findByRole('article', { name: 'Taladro percutor' })).toBeInTheDocument();
  });

  it('shows the USD reference on the catalog in English', async () => {
    renderWithProviders(<App />, { preloadedState: { ui: { language: 'en' } } });
    expect(await screen.findByText('≈ US$111.45 · Charged in COP')).toBeInTheDocument();
  });

  it('opens the payment modal from a product', async () => {
    const user = userEvent.setup();
    renderWithProviders(<App />);
    const pay = await screen.findByRole('button', { name: 'Pagar con tarjeta de crédito' });
    await user.click(pay);
    expect(await screen.findByRole('dialog', { name: 'Pagar con tarjeta de crédito' })).toBeInTheDocument();
  });

  it('shows the summary once the card is tokenized', async () => {
    renderWithProviders(<App />, {
      preloadedState: {
        checkout: {
          ...initialCheckoutState,
          step: 'summary',
          productId: drill.id,
          card: tokenizedCard,
          config,
          configStatus: 'succeeded',
          configFetchedAt: Date.now(),
        },
      },
    });
    await waitFor(() => expect(screen.getByRole('dialog', { name: 'Resumen del pago' })).toBeInTheDocument());
  });

  it('pays from the summary and shows the result screen instead of the catalog', async () => {
    jest.spyOn(checkoutApi, 'createTransaction').mockResolvedValue({ ok: true, data: { ...transaction, status: 'APPROVED' } });
    jest.spyOn(checkoutApi, 'getTransaction').mockResolvedValue({ ok: true, data: { ...transaction, status: 'APPROVED' } });
    const { store } = renderWithProviders(<App />, {
      preloadedState: {
        checkout: {
          ...initialCheckoutState,
          step: 'summary',
          productId: drill.id,
          delivery,
          card: tokenizedCard,
          acceptedContracts: {
            termsUrl: config.acceptance.endUserPolicy.url,
            personalDataUrl: config.acceptance.personalDataAuthorization.url,
          },
          config,
          configStatus: 'succeeded',
          configFetchedAt: Date.now(),
        },
      },
    });
    await userEvent.click(await screen.findByRole('button', { name: /^Pagar \$/ }));
    expect(await screen.findByRole('heading', { name: '¡Pago aprobado!' })).toBeInTheDocument();
    expect(store.getState().checkout.transactionId).toBe('tx-1');
    expect(screen.queryByRole('heading', { name: 'Herramientas' })).not.toBeInTheDocument();
  });
});

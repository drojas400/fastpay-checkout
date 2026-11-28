import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../test/renderWithProviders';
import { drill } from '../products/testData';
import { checkoutApi } from './checkoutApi';
import { CheckoutModal } from './CheckoutModal';
import { initialCheckoutState } from './checkoutSlice';
import { config, delivery, tokenizedCard } from './testData';

const openState = (overrides = {}) => ({
  checkout: {
    ...initialCheckoutState,
    step: 'details' as const,
    productId: drill.id,
    config,
    configStatus: 'succeeded' as const,
    configFetchedAt: Date.now(),
    ...overrides,
  },
});

async function fillCard(user: ReturnType<typeof userEvent.setup>, number = '4242424242424242') {
  await user.type(screen.getByLabelText('Número de la tarjeta'), number);
  await user.type(screen.getByLabelText('Nombre en la tarjeta'), 'Dewin Rojas');
  await user.type(screen.getByLabelText('Vence (MM/AA)'), '1229');
  await user.type(screen.getByLabelText('CVC'), '123');
}

const acceptConsents = async (user: ReturnType<typeof userEvent.setup>) => {
  for (const box of screen.getAllByRole('checkbox')) await user.click(box);
};

describe('CheckoutModal', () => {
  beforeEach(() => jest.spyOn(checkoutApi, 'getConfig').mockResolvedValue({ ok: true, data: config }));
  afterEach(() => jest.restoreAllMocks());

  it('shows the product, formats the card while typing and detects the brand', async () => {
    const user = userEvent.setup();
    renderWithProviders(<CheckoutModal product={drill} />, { preloadedState: openState() });

    expect(screen.getByRole('dialog', { name: 'Pagar con tarjeta de crédito' })).toBeInTheDocument();
    expect(screen.getByText('Taladro percutor')).toBeInTheDocument();
    expect(screen.getByLabelText('Número de la tarjeta')).toHaveFocus();

    await user.type(screen.getByLabelText('Número de la tarjeta'), '4242424242424242');
    expect(screen.getByLabelText('Número de la tarjeta')).toHaveValue('4242 4242 4242 4242');
    expect(screen.getByTestId('card-brand')).toHaveTextContent('VISA');

    await user.clear(screen.getByLabelText('Número de la tarjeta'));
    await user.type(screen.getByLabelText('Número de la tarjeta'), '5555');
    expect(screen.getByTestId('card-brand')).toHaveTextContent('Mastercard');

    await user.type(screen.getByLabelText('Vence (MM/AA)'), '1229');
    expect(screen.getByLabelText('Vence (MM/AA)')).toHaveValue('12/29');
  });

  it('links both acceptance contracts', () => {
    renderWithProviders(<CheckoutModal product={drill} />, { preloadedState: openState() });
    expect(screen.getByRole('link', { name: 'reglamento y los términos de uso' })).toHaveAttribute(
      'href',
      'https://example.com/terms.pdf',
    );
    expect(screen.getByRole('link', { name: 'tratamiento de mis datos personales' })).toHaveAttribute(
      'href',
      'https://example.com/data.pdf',
    );
  });

  it('validates every section before calling the gateway', async () => {
    const user = userEvent.setup();
    const tokenize = jest.spyOn(checkoutApi, 'tokenizeCard');
    renderWithProviders(<CheckoutModal product={drill} />, { preloadedState: openState() });

    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(screen.getByText('Ingresa el número de la tarjeta.')).toBeInTheDocument();
    expect(screen.getByText('Ingresa tu correo.')).toBeInTheDocument();
    expect(screen.getByText('Debes aceptar ambas autorizaciones para continuar.')).toBeInTheDocument();
    expect(screen.getByLabelText('Número de la tarjeta')).toHaveAttribute('aria-invalid', 'true');
    await waitFor(() => expect(screen.getByLabelText('Número de la tarjeta')).toHaveFocus());
    expect(tokenize).not.toHaveBeenCalled();
  });

  it('limits the quantity to the available stock', async () => {
    const user = userEvent.setup();
    const product = { ...drill, stock: 2 };
    const { store } = renderWithProviders(<CheckoutModal product={product} />, { preloadedState: openState() });

    const decrease = screen.getByRole('button', { name: 'Quitar una unidad' });
    const increase = screen.getByRole('button', { name: 'Agregar una unidad' });
    expect(decrease).toBeDisabled();
    await user.click(increase);
    expect(store.getState().checkout.quantity).toBe(2);
    expect(increase).toBeDisabled();
    await user.click(decrease);
    expect(store.getState().checkout.quantity).toBe(1);
  });

  it('warns and blocks when the stock dropped below the selected quantity', async () => {
    const user = userEvent.setup();
    const tokenize = jest.spyOn(checkoutApi, 'tokenizeCard');
    renderWithProviders(<CheckoutModal product={{ ...drill, stock: 1 }} />, {
      preloadedState: openState({ quantity: 3, delivery }),
    });
    expect(screen.getByText('Solo queda 1 unidad disponible.')).toBeInTheDocument();
    await fillCard(user);
    await acceptConsents(user);
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(tokenize).not.toHaveBeenCalled();
  });

  it('tokenizes the card and moves to the summary keeping only the token', async () => {
    const user = userEvent.setup();
    const tokenize = jest.spyOn(checkoutApi, 'tokenizeCard').mockResolvedValue({ ok: true, data: tokenizedCard });
    const { store } = renderWithProviders(<CheckoutModal product={drill} />, {
      preloadedState: openState({ delivery }),
    });

    await fillCard(user);
    await acceptConsents(user);
    await user.click(screen.getByRole('button', { name: 'Continuar' }));

    await waitFor(() => expect(store.getState().checkout.step).toBe('summary'));
    expect(tokenize).toHaveBeenCalledWith(config.payment, {
      number: '4242 4242 4242 4242',
      holder: 'Dewin Rojas',
      expiry: '12/29',
      cvc: '123',
    });
    expect(store.getState().checkout.card).toEqual(tokenizedCard);
    expect(JSON.stringify(store.getState())).not.toContain('4242 4242');
  });

  it('refreshes expired acceptance tokens before tokenizing', async () => {
    const user = userEvent.setup();
    const tokenize = jest.spyOn(checkoutApi, 'tokenizeCard').mockResolvedValue({ ok: true, data: tokenizedCard });
    const getConfig = jest
      .spyOn(checkoutApi, 'getConfig')
      .mockResolvedValueOnce({ ok: false, error: { code: 'NETWORK_ERROR', status: 0 } })
      .mockResolvedValueOnce({ ok: true, data: config });
    // Tokens loaded long ago (stale) and the refresh on open fails.
    renderWithProviders(<CheckoutModal product={drill} />, {
      preloadedState: openState({ delivery, configFetchedAt: 0 }),
    });
    await waitFor(() => expect(getConfig).toHaveBeenCalledTimes(1));

    await fillCard(user);
    await acceptConsents(user);
    await user.click(screen.getByRole('button', { name: 'Continuar' }));

    await waitFor(() => expect(tokenize).toHaveBeenCalled());
    expect(getConfig).toHaveBeenCalledTimes(2);
  });

  it('shows a translated error when the gateway rejects the card', async () => {
    const user = userEvent.setup();
    jest
      .spyOn(checkoutApi, 'tokenizeCard')
      .mockResolvedValue({ ok: false, error: { code: 'CARD_REJECTED', status: 422 } });
    renderWithProviders(<CheckoutModal product={drill} />, { preloadedState: openState({ delivery }) });

    await fillCard(user);
    await acceptConsents(user);
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('La pasarela rechazó los datos de la tarjeta');
  });

  it('shows an error when the config cannot be loaded', async () => {
    const user = userEvent.setup();
    jest
      .spyOn(checkoutApi, 'getConfig')
      .mockResolvedValue({ ok: false, error: { code: 'PAYMENT_GATEWAY_UNAVAILABLE', status: 503 } });
    renderWithProviders(<CheckoutModal product={drill} />, {
      preloadedState: openState({ delivery, config: null, configFetchedAt: null }),
    });

    await fillCard(user);
    await acceptConsents(user);
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('El servicio de pagos no está disponible');
  });

  it('closes with Escape', async () => {
    const user = userEvent.setup();
    const { store } = renderWithProviders(<CheckoutModal product={drill} />, { preloadedState: openState() });
    await user.keyboard('{Escape}');
    expect(store.getState().checkout.step).toBe('product');

  });

  it('closes with the close button', async () => {
    const { store } = renderWithProviders(<CheckoutModal product={drill} />, { preloadedState: openState() });
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(store.getState().checkout.step).toBe('product');
  });

  it('keeps delivery data in the store as the customer types (refresh resilience)', async () => {
    const user = userEvent.setup();
    const { store } = renderWithProviders(<CheckoutModal product={drill} />, { preloadedState: openState() });
    await user.type(screen.getByLabelText('Ciudad'), 'Bogotá');
    expect(store.getState().checkout.delivery.city).toBe('Bogotá');
  });
});

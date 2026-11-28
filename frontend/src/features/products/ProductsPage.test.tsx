import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../test/renderWithProviders';
import { ProductsPage } from './ProductsPage';
import { productsApi } from './productsApi';
import { drill, toolKit } from './testData';

describe('ProductsPage', () => {
  afterEach(() => jest.restoreAllMocks());

  it('shows a loading skeleton and then the catalog in Spanish', async () => {
    jest.spyOn(productsApi, 'list').mockResolvedValue({ ok: true, data: [drill, toolKit] });
    renderWithProviders(<ProductsPage onPay={jest.fn()} />);

    expect(screen.getByLabelText('Cargando productos')).toHaveAttribute('aria-busy', 'true');
    const card = await screen.findByRole('article', { name: 'Taladro percutor' });
    expect(within(card).getByText('Taladro de 20V')).toBeInTheDocument();
    expect(within(card).getByText(/389\.900/)).toBeInTheDocument();
    expect(within(card).getByText('10 disponibles')).toBeInTheDocument();
    expect(within(card).getByRole('img', { name: 'Taladro percutor' })).toHaveAttribute('loading', 'eager');
  });

  it('marks sold out products and disables their pay button', async () => {
    jest.spyOn(productsApi, 'list').mockResolvedValue({ ok: true, data: [drill, toolKit] });
    renderWithProviders(<ProductsPage onPay={jest.fn()} />);

    const card = await screen.findByRole('article', { name: 'Maletín de herramientas' });
    expect(within(card).getAllByText('Agotado')).toHaveLength(2);
    expect(within(card).getByRole('button', { name: 'Pagar con tarjeta de crédito' })).toBeDisabled();
    expect(within(card).getByRole('img')).toHaveAttribute('loading', 'lazy');
  });

  it('highlights low stock and notifies the selected product', async () => {
    const onPay = jest.fn();
    const lastUnits = { ...drill, stock: 2 };
    jest.spyOn(productsApi, 'list').mockResolvedValue({ ok: true, data: [lastUnits] });
    renderWithProviders(<ProductsPage onPay={onPay} />, { preloadedState: { ui: { language: 'en' } } });

    const card = await screen.findByRole('article', { name: 'Hammer drill' });
    expect(within(card).getByText('2 available')).toBeInTheDocument();
    await userEvent.click(within(card).getByRole('button', { name: 'Pay with credit card' }));
    expect(onPay).toHaveBeenCalledWith(lastUnits);
  });

  it('shows a translated error and retries', async () => {
    const list = jest
      .spyOn(productsApi, 'list')
      .mockResolvedValueOnce({ ok: false, error: { code: 'NETWORK_ERROR', status: 0 } })
      .mockResolvedValueOnce({ ok: true, data: [drill] });
    renderWithProviders(<ProductsPage onPay={jest.fn()} />);

    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos conectarnos');
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('article', { name: 'Taladro percutor' })).toBeInTheDocument();
    expect(list).toHaveBeenCalledTimes(2);
  });

  it('uses the generic message for unknown error codes', async () => {
    jest.spyOn(productsApi, 'list').mockResolvedValue({ ok: false, error: { code: 'WEIRD', status: 500 } });
    renderWithProviders(<ProductsPage onPay={jest.fn()} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Algo salió mal');
  });
});

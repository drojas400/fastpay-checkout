import { screen } from '@testing-library/react';
import App from './App';
import { productsApi } from './features/products/productsApi';
import { drill } from './features/products/testData';
import { renderWithProviders } from './test/renderWithProviders';

describe('App', () => {
  beforeEach(() => jest.spyOn(productsApi, 'list').mockResolvedValue({ ok: true, data: [drill] }));
  afterEach(() => jest.restoreAllMocks());

  it('renders the shell and catalog in Spanish by default', async () => {
    renderWithProviders(<App />);
    expect(screen.getByText('FastPay')).toBeInTheDocument();
    expect(screen.getByText('Herramientas a un clic')).toBeInTheDocument();
    expect(await screen.findByRole('article', { name: 'Taladro percutor' })).toBeInTheDocument();
  });

  it('renders in English when the persisted language is English', async () => {
    renderWithProviders(<App />, { preloadedState: { ui: { language: 'en' } } });
    expect(screen.getByText('Tools in one click')).toBeInTheDocument();
    expect(await screen.findByRole('article', { name: 'Hammer drill' })).toBeInTheDocument();
  });
});

import { screen } from '@testing-library/react';
import App from './App';
import { renderWithProviders } from './test/renderWithProviders';

describe('App', () => {
  it('renders the shell in Spanish by default', () => {
    renderWithProviders(<App />);
    expect(screen.getByText('FastPay')).toBeInTheDocument();
    expect(screen.getByText('Compra rápida y segura')).toBeInTheDocument();
  });

  it('renders in English when the persisted language is English', () => {
    renderWithProviders(<App />, { preloadedState: { ui: { language: 'en' } } });
    expect(screen.getByText('Fast and secure checkout')).toBeInTheDocument();
  });
});

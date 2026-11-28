import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../test/renderWithProviders';
import { LanguageSwitcher } from './LanguageSwitcher';

describe('LanguageSwitcher', () => {
  it('marks the active language', () => {
    renderWithProviders(<LanguageSwitcher />);
    expect(screen.getByRole('button', { name: 'ES' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'EN' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('switches language in the store, i18n and <html lang>', async () => {
    const { store } = renderWithProviders(<LanguageSwitcher />);
    await userEvent.click(screen.getByRole('button', { name: 'EN' }));
    expect(store.getState().ui.language).toBe('en');
    await waitFor(() => expect(document.documentElement.lang).toBe('en'));
    expect(screen.getByRole('group', { name: 'Language' })).toBeInTheDocument();
  });
});

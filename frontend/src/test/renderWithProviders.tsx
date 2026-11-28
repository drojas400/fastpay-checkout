import { render, type RenderOptions } from '@testing-library/react';
import type { ReactElement } from 'react';
import { I18nextProvider } from 'react-i18next';
import { Provider } from 'react-redux';
import { setupStore, type RootState } from '../app/store';
import { initI18n } from '../i18n';

interface Options extends Omit<RenderOptions, 'wrapper'> {
  preloadedState?: Partial<RootState>;
}

/** Renders a component with a fresh Redux store and i18n, like in the app. */
export function renderWithProviders(ui: ReactElement, { preloadedState, ...options }: Options = {}) {
  const store = setupStore(preloadedState);
  const i18n = initI18n(store.getState().ui.language);
  const result = render(
    <Provider store={store}>
      <I18nextProvider i18n={i18n}>{ui}</I18nextProvider>
    </Provider>,
    options,
  );
  return { store, ...result };
}

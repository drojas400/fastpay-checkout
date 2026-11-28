import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import App from './App';
import { createPersistedStore } from './app/store';
import { initI18n } from './i18n';
import './index.css';

const store = createPersistedStore();
initI18n(store.getState().ui.language);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={store}>
      <App />
    </Provider>
  </StrictMode>,
);

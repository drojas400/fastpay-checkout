import { combineReducers, configureStore } from '@reduxjs/toolkit';
import checkoutReducer, { initialCheckoutState } from '../features/checkout/checkoutSlice';
import type { CheckoutStep } from '../features/checkout/types';
import productsReducer from '../features/products/productsSlice';
import uiReducer, { initialUiState, isLanguage } from '../features/ui/uiSlice';
import { loadState, saveState } from '../shared/persistence/storage';

const rootReducer = combineReducers({
  ui: uiReducer,
  products: productsReducer,
  checkout: checkoutReducer,
});

export type RootState = ReturnType<typeof rootReducer>;

/**
 * Only the slices listed here survive a page refresh. Products are always
 * re-fetched so the stock shown is never stale.
 */
export function selectPersistedState(state: RootState) {
  const { step, productId, quantity, delivery } = state.checkout;
  // Card token, config and acceptance tokens are deliberately NOT persisted.
  return { ui: state.ui, checkout: { step, productId, quantity, delivery } };
}

type PersistedState = Partial<ReturnType<typeof selectPersistedState>>;

const RESUMABLE_STEPS: CheckoutStep[] = ['product', 'details'];
const isText = (value: unknown): value is string => typeof value === 'string';

/** Rebuilds a safe preloaded state, ignoring anything malformed. */
export function hydrate(persisted: unknown): Partial<RootState> {
  const candidate = (persisted ?? {}) as PersistedState;
  const language = candidate.ui?.language;
  const saved = candidate.checkout;
  const delivery = { ...initialCheckoutState.delivery };
  for (const key of Object.keys(delivery) as (keyof typeof delivery)[]) {
    if (isText(saved?.delivery?.[key])) delivery[key] = saved.delivery[key];
  }
  const productId = isText(saved?.productId) ? saved.productId : null;
  // After a refresh the card must be entered again (it is never stored), so a
  // checkout that was on the summary resumes on the details form.
  const step: CheckoutStep = !productId
    ? 'product'
    : saved?.step && RESUMABLE_STEPS.includes(saved.step)
      ? saved.step
      : 'details';
  const quantity = Number.isInteger(saved?.quantity) && (saved?.quantity ?? 0) > 0 ? saved!.quantity! : 1;

  return {
    ui: { ...initialUiState, language: isLanguage(language) ? language : initialUiState.language },
    checkout: { ...initialCheckoutState, step, productId, quantity, delivery },
  };
}

export function setupStore(preloadedState?: Partial<RootState>) {
  return configureStore({ reducer: rootReducer, preloadedState });
}

export function createPersistedStore() {
  const store = setupStore(hydrate(loadState()));
  store.subscribe(() => saveState(selectPersistedState(store.getState())));
  return store;
}

export type AppStore = ReturnType<typeof setupStore>;
export type AppDispatch = AppStore['dispatch'];

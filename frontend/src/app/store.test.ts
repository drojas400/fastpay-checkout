import { checkoutStarted, deliveryChanged } from '../features/checkout/checkoutSlice';
import { languageChanged } from '../features/ui/uiSlice';
import { loadState, STORAGE_KEY } from '../shared/persistence/storage';
import { createPersistedStore, hydrate, selectPersistedState, setupStore } from './store';

const delivery = {
  fullName: 'Dewin Rojas',
  email: 'dewin@example.com',
  phone: '3001234567',
  address: 'Calle 123 # 45-67',
  city: 'Bogotá',
  region: 'Cundinamarca',
};

describe('store', () => {
  beforeEach(() => window.localStorage.clear());

  it('hydrates a valid persisted language', () => {
    expect(hydrate({ ui: { language: 'en' } }).ui?.language).toBe('en');
  });

  it('falls back to defaults on malformed persisted data', () => {
    const state = hydrate({ ui: { language: 'xx' }, checkout: { step: 'hacked', quantity: -3, delivery: { email: 7 } } });
    expect(state.ui?.language).toBe('es');
    expect(state.checkout).toMatchObject({ step: 'product', productId: null, quantity: 1 });
    expect(state.checkout?.delivery.email).toBe('');
    expect(hydrate(undefined).checkout?.step).toBe('product');
  });

  it('resumes a checkout on the details form, even if it was on the summary', () => {
    const fromDetails = hydrate({ checkout: { step: 'details', productId: 'p1', quantity: 2, delivery } });
    expect(fromDetails.checkout).toMatchObject({ step: 'details', productId: 'p1', quantity: 2, delivery, card: null });
    // The card token is never stored, so the customer must enter the card again.
    expect(hydrate({ checkout: { step: 'summary', productId: 'p1' } }).checkout?.step).toBe('details');
  });

  it('resumes on the result screen when a payment was interrupted mid-request', () => {
    const state = hydrate({ checkout: { step: 'summary', productId: 'p1', paymentKey: 'key-1' } });
    expect(state.checkout).toMatchObject({ step: 'result', paymentKey: 'key-1', transactionId: null });
    expect(hydrate({ checkout: { step: 'result', transactionId: 'tx-1' } }).checkout).toMatchObject({
      step: 'result',
      transactionId: 'tx-1',
    });
  });

  it('persists the checkout progress but never card data or config', () => {
    const store = setupStore();
    store.dispatch(checkoutStarted('p1'));
    expect(selectPersistedState(store.getState())).toEqual({
      ui: { language: 'es' },
      checkout: { step: 'details', productId: 'p1', quantity: 1, delivery: expect.any(Object), transactionId: null, paymentKey: null },
    });
  });

  it('persists changes and restores them in a new store (page refresh)', () => {
    const first = createPersistedStore();
    first.dispatch(languageChanged('en'));
    first.dispatch(checkoutStarted('p1'));
    first.dispatch(deliveryChanged(delivery));
    expect(JSON.stringify(loadState(STORAGE_KEY))).not.toMatch(/token|card/i);

    const afterRefresh = createPersistedStore();
    expect(afterRefresh.getState().ui.language).toBe('en');
    expect(afterRefresh.getState().checkout).toMatchObject({ step: 'details', productId: 'p1', delivery });
  });
});

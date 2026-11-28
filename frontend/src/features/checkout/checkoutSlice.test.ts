import { setupStore } from '../../app/store';
import { checkoutApi } from './checkoutApi';
import reducer, {
  backToDetails,
  cardTokenized,
  checkoutClosed,
  checkoutStarted,
  CONFIG_MAX_AGE_MS,
  fetchCheckoutConfig,
  initialCheckoutState,
  isConfigFresh,
  quantityChanged,
} from './checkoutSlice';
import { config, tokenizedCard } from './testData';

describe('checkoutSlice', () => {
  afterEach(() => jest.restoreAllMocks());

  it('walks through the checkout steps', () => {
    let state = reducer(initialCheckoutState, checkoutStarted('p1'));
    expect(state).toMatchObject({ step: 'details', productId: 'p1', quantity: 1 });
    state = reducer(state, quantityChanged(3));
    expect(state.quantity).toBe(3);
    state = reducer(state, quantityChanged(0));
    expect(state.quantity).toBe(1);
    state = reducer(state, cardTokenized(tokenizedCard));
    expect(state).toMatchObject({ step: 'summary', card: tokenizedCard });
    state = reducer(state, backToDetails());
    expect(state).toMatchObject({ step: 'details', card: null });
    state = reducer(state, checkoutClosed());
    expect(state).toMatchObject({ step: 'product', productId: null, card: null });
  });

  it('knows when the config (acceptance tokens) is too old', () => {
    const loaded = { ...initialCheckoutState, config, configFetchedAt: 1000 };
    expect(isConfigFresh(loaded, 1000 + CONFIG_MAX_AGE_MS - 1)).toBe(true);
    expect(isConfigFresh(loaded, 1000 + CONFIG_MAX_AGE_MS)).toBe(false);
    expect(isConfigFresh(initialCheckoutState)).toBe(false);
  });

  it('loads the config once while fresh and refetches when forced', async () => {
    const spy = jest.spyOn(checkoutApi, 'getConfig').mockResolvedValue({ ok: true, data: config });
    const store = setupStore();
    await store.dispatch(fetchCheckoutConfig());
    await store.dispatch(fetchCheckoutConfig());
    expect(spy).toHaveBeenCalledTimes(1);
    expect(store.getState().checkout).toMatchObject({ config, configStatus: 'succeeded' });
    await store.dispatch(fetchCheckoutConfig({ force: true }));
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('does not refetch while a request is in flight', async () => {
    const spy = jest.spyOn(checkoutApi, 'getConfig').mockResolvedValue({ ok: true, data: config });
    const store = setupStore();
    const first = store.dispatch(fetchCheckoutConfig());
    void store.dispatch(fetchCheckoutConfig({ force: true }));
    await first;
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('stores the error code when the config cannot be loaded', async () => {
    jest
      .spyOn(checkoutApi, 'getConfig')
      .mockResolvedValue({ ok: false, error: { code: 'PAYMENT_GATEWAY_UNAVAILABLE', status: 503 } });
    const store = setupStore();
    await store.dispatch(fetchCheckoutConfig());
    expect(store.getState().checkout).toMatchObject({
      configStatus: 'failed',
      configErrorCode: 'PAYMENT_GATEWAY_UNAVAILABLE',
    });
    const fallback = reducer(initialCheckoutState, {
      type: fetchCheckoutConfig.rejected.type,
      payload: undefined,
      error: {},
    });
    expect(fallback.configErrorCode).toBe('UNKNOWN_ERROR');
  });
});

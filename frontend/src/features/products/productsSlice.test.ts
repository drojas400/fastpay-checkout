import { setupStore } from '../../app/store';
import { productsApi } from './productsApi';
import reducer, { fetchProducts, initialProductsState } from './productsSlice';
import { drill } from './testData';

describe('productsSlice', () => {
  afterEach(() => jest.restoreAllMocks());

  it('loads products', async () => {
    jest.spyOn(productsApi, 'list').mockResolvedValue({ ok: true, data: [drill] });
    const store = setupStore();
    await store.dispatch(fetchProducts());
    expect(store.getState().products).toEqual({ items: [drill], status: 'succeeded', errorCode: undefined });
  });

  it('stores the error code when loading fails', async () => {
    jest
      .spyOn(productsApi, 'list')
      .mockResolvedValue({ ok: false, error: { code: 'NETWORK_ERROR', status: 0 } });
    const store = setupStore();
    await store.dispatch(fetchProducts());
    expect(store.getState().products.status).toBe('failed');
    expect(store.getState().products.errorCode).toBe('NETWORK_ERROR');
  });

  it('does not fire a second request while one is in flight', async () => {
    const spy = jest.spyOn(productsApi, 'list').mockResolvedValue({ ok: true, data: [] });
    const store = setupStore();
    const first = store.dispatch(fetchProducts());
    void store.dispatch(fetchProducts());
    await first;
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('falls back to UNKNOWN_ERROR for unexpected rejections', () => {
    const state = reducer(initialProductsState, {
      type: fetchProducts.rejected.type,
      payload: undefined,
      error: { message: 'boom' },
    });
    expect(state.errorCode).toBe('UNKNOWN_ERROR');
  });
});

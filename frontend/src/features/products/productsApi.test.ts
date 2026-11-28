import { request } from '../../shared/api/httpClient';
import { productsApi } from './productsApi';

jest.mock('../../shared/api/httpClient', () => ({ request: jest.fn() }));

describe('productsApi', () => {
  it('lists products from GET /products', async () => {
    jest.mocked(request).mockResolvedValue({ ok: true, data: [] });
    await expect(productsApi.list()).resolves.toEqual({ ok: true, data: [] });
    expect(request).toHaveBeenCalledWith('/products');
  });
});

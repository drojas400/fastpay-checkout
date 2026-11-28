import { request } from './httpClient';

const jsonResponse = (status: number, body: unknown) =>
  ({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) }) as Response;

describe('request', () => {
  const fetchMock = jest.fn();
  beforeEach(() => {
    fetchMock.mockReset();
    globalThis.fetch = fetchMock;
  });

  it('prefixes the base URL and returns data on success', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, [{ id: 1 }]));
    await expect(request('/products')).resolves.toEqual({ ok: true, data: [{ id: 1 }] });
    expect(fetchMock).toHaveBeenCalledWith(
      'http://api.test/api/v1/products',
      expect.objectContaining({ headers: expect.objectContaining({ Accept: 'application/json' }) }),
    );
  });

  it('returns the API error code on HTTP errors', async () => {
    fetchMock.mockResolvedValue(jsonResponse(404, { code: 'PRODUCT_NOT_FOUND', message: 'x' }));
    await expect(request('/products/1')).resolves.toEqual({
      ok: false,
      error: { code: 'PRODUCT_NOT_FOUND', status: 404, message: 'x' },
    });
  });

  it('falls back to UNKNOWN_ERROR when the body is not an API error', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 502,
      json: () => Promise.reject(new Error('html')),
    } as unknown as Response);
    await expect(request('/x')).resolves.toEqual({
      ok: false,
      error: { code: 'UNKNOWN_ERROR', status: 502 },
    });
  });

  it('returns NETWORK_ERROR when the request cannot be sent', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(request('/x')).resolves.toEqual({
      ok: false,
      error: { code: 'NETWORK_ERROR', status: 0 },
    });
  });
});

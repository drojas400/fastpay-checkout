import { err, ok } from '../../../../shared/domain/result';
import { TrmExchangeRateProvider } from './trm-exchange-rate.provider';

const row = {
  valor: '3498.46',
  unidad: 'COP',
  vigenciadesde: '2026-11-28T00:00:00.000',
  vigenciahasta: '2026-11-30T00:00:00.000',
};
const expected = {
  copPerUsd: 3498.46,
  validFrom: '2026-11-28',
  validUntil: '2026-11-30',
  source: 'TRM - Superintendencia Financiera de Colombia',
};
const response = (status: number, body: unknown) =>
  ({
    ok: status < 300,
    status,
    json: () => Promise.resolve(body),
  }) as unknown as Response;

describe('TrmExchangeRateProvider', () => {
  it('fetches the latest official TRM', async () => {
    const fetchFn = jest.fn().mockResolvedValue(response(200, [row]));
    const provider = new TrmExchangeRateProvider('https://trm.test', fetchFn);
    await expect(provider.getUsdRate()).resolves.toEqual(ok(expected));
    expect(fetchFn).toHaveBeenCalledWith(
      'https://trm.test?$order=vigenciadesde%20DESC&$limit=1',
      expect.anything(),
    );
  });

  it('caches the rate for one hour', async () => {
    let now = 0;
    const fetchFn = jest.fn().mockResolvedValue(response(200, [row]));
    const provider = new TrmExchangeRateProvider(
      'https://trm.test',
      fetchFn,
      () => now,
    );
    await provider.getUsdRate();
    now = 59 * 60 * 1000;
    await provider.getUsdRate();
    expect(fetchFn).toHaveBeenCalledTimes(1);
    now = 61 * 60 * 1000;
    await provider.getUsdRate();
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it('serves the stale rate when a refresh fails', async () => {
    let now = 0;
    const fetchFn = jest
      .fn()
      .mockResolvedValueOnce(response(200, [row]))
      .mockRejectedValueOnce(new Error('down'));
    const provider = new TrmExchangeRateProvider(
      'https://trm.test',
      fetchFn,
      () => now,
    );
    await provider.getUsdRate();
    now = 2 * 60 * 60 * 1000;
    await expect(provider.getUsdRate()).resolves.toEqual(ok(expected));
  });

  it.each([
    ['an HTTP error', response(500, {})],
    ['an empty list', response(200, [])],
    ['a non numeric value', response(200, [{ ...row, valor: 'abc' }])],
    ['missing validity dates', response(200, [{ valor: '3500' }])],
  ])('reports unavailable on %s', async (_case, res) => {
    const provider = new TrmExchangeRateProvider(
      'https://trm.test',
      jest.fn().mockResolvedValue(res),
    );
    await expect(provider.getUsdRate()).resolves.toEqual(
      err({ code: 'EXCHANGE_RATE_UNAVAILABLE' }),
    );
  });

  it('reports unavailable on network errors', async () => {
    const provider = new TrmExchangeRateProvider(
      'https://trm.test',
      jest.fn().mockRejectedValue(new Error('x')),
    );
    await expect(provider.getUsdRate()).resolves.toEqual(
      err({ code: 'EXCHANGE_RATE_UNAVAILABLE' }),
    );
  });
});

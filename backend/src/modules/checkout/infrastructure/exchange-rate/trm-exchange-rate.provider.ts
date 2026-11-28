import { err, ok, Result } from '../../../../shared/domain/result';
import {
  ExchangeRate,
  ExchangeRateProvider,
  ExchangeRateUnavailable,
} from '../../domain/exchange-rate.port';

/** Official TRM published by Superintendencia Financiera on datos.gov.co. */
export const DEFAULT_TRM_URL =
  'https://www.datos.gov.co/resource/32sa-8pi3.json';

const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour: the TRM changes at most once a day
const REQUEST_TIMEOUT_MS = 5_000;

interface TrmRow {
  valor?: string;
  vigenciadesde?: string;
  vigenciahasta?: string;
}

const unavailable: ExchangeRateUnavailable = {
  code: 'EXCHANGE_RATE_UNAVAILABLE',
};

export class TrmExchangeRateProvider implements ExchangeRateProvider {
  private cache?: { rate: ExchangeRate; expiresAt: number };

  constructor(
    private readonly url: string = DEFAULT_TRM_URL,
    private readonly fetchFn: typeof fetch = fetch,
    private readonly now: () => number = Date.now,
  ) {}

  async getUsdRate(): Promise<Result<ExchangeRate, ExchangeRateUnavailable>> {
    if (this.cache && this.cache.expiresAt > this.now())
      return ok(this.cache.rate);

    const fresh = await this.fetchLatest();
    if (fresh.ok) {
      this.cache = { rate: fresh.value, expiresAt: this.now() + CACHE_TTL_MS };
      return fresh;
    }
    // Serve a stale value rather than nothing if the source is temporarily down.
    return this.cache ? ok(this.cache.rate) : fresh;
  }

  private async fetchLatest(): Promise<
    Result<ExchangeRate, ExchangeRateUnavailable>
  > {
    try {
      const query = '?$order=vigenciadesde%20DESC&$limit=1';
      const response = await this.fetchFn(`${this.url}${query}`, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (!response.ok) return err(unavailable);
      const [row] = (await response.json()) as TrmRow[];
      const value = Number(row?.valor);
      if (
        !row?.vigenciadesde ||
        !row.vigenciahasta ||
        !Number.isFinite(value) ||
        value <= 0
      ) {
        return err(unavailable);
      }
      return ok({
        copPerUsd: value,
        validFrom: row.vigenciadesde.slice(0, 10),
        validUntil: row.vigenciahasta.slice(0, 10),
        source: 'TRM - Superintendencia Financiera de Colombia',
      });
    } catch {
      return err(unavailable);
    }
  }
}

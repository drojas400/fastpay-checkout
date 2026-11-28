import { Result } from '../../../shared/domain/result';

export interface ExchangeRate {
  /** Colombian pesos per 1 US dollar (official TRM). */
  readonly copPerUsd: number;
  readonly validFrom: string;
  readonly validUntil: string;
  readonly source: string;
}

export type ExchangeRateUnavailable = {
  readonly code: 'EXCHANGE_RATE_UNAVAILABLE';
};

/** Port: where the USD reference rate comes from. Optional data, never blocks a payment. */
export interface ExchangeRateProvider {
  getUsdRate(): Promise<Result<ExchangeRate, ExchangeRateUnavailable>>;
}

export const EXCHANGE_RATE_PROVIDER = Symbol('EXCHANGE_RATE_PROVIDER');

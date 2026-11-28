import { AcceptanceTokens } from '../../payments/domain/payment-gateway.port';
import { ExchangeRate } from './exchange-rate.port';

export interface CheckoutFees {
  readonly baseFeeInCents: number;
  readonly deliveryFeeInCents: number;
  readonly currency: string;
}

export interface CheckoutConfig {
  readonly fees: CheckoutFees;
  readonly acceptance: AcceptanceTokens;
  /** Public by design: the browser needs it to tokenize the card. */
  readonly paymentPublicKey: string;
  /** Reference only (prices are always charged in COP). Null when unavailable. */
  readonly exchangeRate: ExchangeRate | null;
}

export const CHECKOUT_SETTINGS = Symbol('CHECKOUT_SETTINGS');

export interface CheckoutSettings {
  readonly fees: CheckoutFees;
  readonly paymentPublicKey: string;
}

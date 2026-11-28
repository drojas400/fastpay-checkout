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
  readonly payment: PaymentClientSettings;
  /** Reference only (prices are always charged in COP). Null when unavailable. */
  readonly exchangeRate: ExchangeRate | null;
}

export const CHECKOUT_SETTINGS = Symbol('CHECKOUT_SETTINGS');

/**
 * Everything the browser needs to tokenize the card directly with the
 * provider. All of it is public by design; card data never reaches our API.
 */
export interface PaymentClientSettings {
  readonly apiUrl: string;
  readonly publicKey: string;
  /** RSA public key (PEM) to encrypt the card as a JWE before tokenizing. */
  readonly cardEncryptionKey: string;
}

export interface CheckoutSettings {
  readonly fees: CheckoutFees;
  readonly paymentApiUrl: string;
  readonly paymentPublicKey: string;
}

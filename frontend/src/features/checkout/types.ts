import type { CardBrand } from '../../shared/payment/card';

export interface Contract {
  token: string;
  url: string;
}

export interface CheckoutConfig {
  fees: { baseFeeInCents: number; deliveryFeeInCents: number; currency: string };
  acceptance: { endUserPolicy: Contract; personalDataAuthorization: Contract };
  payment: { apiUrl: string; publicKey: string; cardEncryptionKey: string };
  exchangeRate: { copPerUsd: number; validFrom: string; validUntil: string; source: string } | null;
}

export interface Delivery {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  region: string;
}

/** What remains of the card after tokenization. Never the number or CVC. */
export interface TokenizedCard {
  token: string;
  brand: CardBrand | string;
  lastFour: string;
  holder: string;
}

export type CheckoutStep = 'product' | 'details' | 'summary' | 'result';

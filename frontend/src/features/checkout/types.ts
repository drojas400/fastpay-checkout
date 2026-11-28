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

export type TransactionStatus = 'PENDING' | 'APPROVED' | 'DECLINED' | 'VOIDED' | 'ERROR';

export interface Transaction {
  id: string;
  reference: string;
  status: TransactionStatus;
  statusMessage: string | null;
  productId: string;
  customerId: string;
  deliveryId: string;
  quantity: number;
  unitPriceInCents: number;
  amounts: { productInCents: number; baseFeeInCents: number; deliveryFeeInCents: number; totalInCents: number };
  currency: string;
  providerTransactionId: string | null;
  createdAt: string;
  finalizedAt: string | null;
}

export interface CreateTransactionBody {
  productId: string;
  quantity: number;
  customer: { fullName: string; email: string; phone: string };
  delivery: { address: string; city: string; region: string };
  payment: { cardToken: string; installments: number; acceptanceToken: string; personalDataToken: string };
}

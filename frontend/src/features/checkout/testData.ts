import type { CheckoutConfig, TokenizedCard } from './types';

export const config: CheckoutConfig = {
  fees: { baseFeeInCents: 300000, deliveryFeeInCents: 1000000, currency: 'COP' },
  acceptance: {
    endUserPolicy: { token: 'tok-terms', url: 'https://example.com/terms.pdf' },
    personalDataAuthorization: { token: 'tok-data', url: 'https://example.com/data.pdf' },
  },
  payment: { apiUrl: 'https://gateway.test/v1', publicKey: 'pub_test', cardEncryptionKey: 'PEM' },
  exchangeRate: { copPerUsd: 3498.46, validFrom: '2026-11-28', validUntil: '2026-11-30', source: 'TRM' },
};

export const tokenizedCard: TokenizedCard = {
  token: 'tok_test_123',
  brand: 'VISA',
  lastFour: '4242',
  holder: 'Dewin Rojas',
};

export const delivery = {
  fullName: 'Dewin Rojas',
  email: 'dewin@example.com',
  phone: '3001234567',
  address: 'Calle 123 # 45-67',
  city: 'Bogotá',
  region: 'Cundinamarca',
};

export const transaction = {
  id: 'tx-1',
  reference: 'FP-ABC-123',
  status: 'PENDING' as const,
  statusMessage: null,
  productId: 'p1',
  customerId: 'c1',
  deliveryId: 'd1',
  quantity: 1,
  unitPriceInCents: 38990000,
  amounts: { productInCents: 38990000, baseFeeInCents: 300000, deliveryFeeInCents: 1000000, totalInCents: 40290000 },
  currency: 'COP',
  providerTransactionId: 'g-1',
  createdAt: '2026-11-28T18:00:00.000Z',
  finalizedAt: null,
};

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

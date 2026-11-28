import { ProviderStatus } from '../../payments/domain/payment-gateway.port';

export type TransactionStatus = ProviderStatus;

export const FINAL_STATUSES: readonly TransactionStatus[] = [
  'APPROVED',
  'DECLINED',
  'VOIDED',
  'ERROR',
];

export const isFinal = (status: TransactionStatus) =>
  FINAL_STATUSES.includes(status);

export interface TransactionAmounts {
  readonly productInCents: number;
  readonly baseFeeInCents: number;
  readonly deliveryFeeInCents: number;
  readonly totalInCents: number;
}

export interface Transaction {
  readonly id: string;
  readonly reference: string;
  readonly productId: string;
  readonly customerId: string;
  readonly deliveryId: string;
  readonly quantity: number;
  readonly unitPriceInCents: number;
  readonly amounts: TransactionAmounts;
  readonly currency: string;
  readonly status: TransactionStatus;
  readonly providerTransactionId: string | null;
  readonly statusMessage: string | null;
  readonly createdAt: Date;
  readonly finalizedAt: Date | null;
}

/** Amounts are always computed on the server: the client never sets prices. */
export function computeAmounts(
  unitPriceInCents: number,
  quantity: number,
  fees: { baseFeeInCents: number; deliveryFeeInCents: number },
): TransactionAmounts {
  const productInCents = unitPriceInCents * quantity;
  return {
    productInCents,
    baseFeeInCents: fees.baseFeeInCents,
    deliveryFeeInCents: fees.deliveryFeeInCents,
    totalInCents:
      productInCents + fees.baseFeeInCents + fees.deliveryFeeInCents,
  };
}

/** Unique, unguessable, provider-friendly reference: FP-<time base36>-<random hex>. */
export function generateReference(
  now: number = Date.now(),
  random: () => string = randomHex,
): string {
  return `FP-${now.toString(36).toUpperCase()}-${random()}`;
}

function randomHex(): string {
  return globalThis.crypto
    .randomUUID()
    .replace(/-/g, '')
    .slice(0, 10)
    .toUpperCase();
}

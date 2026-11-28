import type { Product } from '../products/types';
import type { CheckoutConfig } from './types';

export interface PriceBreakdown {
  productAmountInCents: number;
  baseFeeInCents: number;
  deliveryFeeInCents: number;
  totalInCents: number;
}

/** Display-only estimate. The backend recalculates the real amount to charge. */
export function priceBreakdown(product: Product, quantity: number, fees: CheckoutConfig['fees']): PriceBreakdown {
  const productAmountInCents = product.priceInCents * quantity;
  return {
    productAmountInCents,
    baseFeeInCents: fees.baseFeeInCents,
    deliveryFeeInCents: fees.deliveryFeeInCents,
    totalInCents: productAmountInCents + fees.baseFeeInCents + fees.deliveryFeeInCents,
  };
}

/** USD reference with 2 decimals, or null when no rate is available. */
export function toUsdReference(amountInCents: number, rate: CheckoutConfig['exchangeRate']): number | null {
  if (!rate) return null;
  return Math.round((amountInCents / 100 / rate.copPerUsd) * 100) / 100;
}

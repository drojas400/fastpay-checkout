export interface LocalizedText {
  readonly es: string;
  readonly en: string;
}

export interface Product {
  readonly id: string;
  readonly name: LocalizedText;
  readonly description: LocalizedText;
  /** Unit price in cents (COP has no decimals in practice, but we stay consistent with the payment provider). */
  readonly priceInCents: number;
  readonly currency: string;
  readonly stock: number;
  /** Key of the optimized image set served by the frontend CDN. */
  readonly imageKey: string;
}

export const hasStockFor = (product: Product, quantity: number): boolean =>
  Number.isInteger(quantity) && quantity > 0 && product.stock >= quantity;

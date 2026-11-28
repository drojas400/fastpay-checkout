export interface LocalizedText {
  es: string;
  en: string;
}

export interface Product {
  id: string;
  name: LocalizedText;
  description: LocalizedText;
  priceInCents: number;
  currency: string;
  stock: number;
  images: { small: string; large: string };
}

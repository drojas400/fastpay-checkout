import type { Product } from './types';

export const drill: Product = {
  id: 'p1',
  name: { es: 'Taladro percutor', en: 'Hammer drill' },
  description: { es: 'Taladro de 20V', en: '20V drill' },
  priceInCents: 38990000,
  currency: 'COP',
  stock: 10,
  images: { small: '/images/products/hammer-drill-400.webp', large: '/images/products/hammer-drill-800.webp' },
};

export const toolKit: Product = {
  ...drill,
  id: 'p4',
  name: { es: 'Maletín de herramientas', en: 'Tool kit' },
  stock: 0,
};

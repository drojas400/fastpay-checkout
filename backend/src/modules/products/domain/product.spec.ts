import { hasStockFor, Product } from './product';
import { productNotFound } from './product.errors';

const product: Product = {
  id: 'p1',
  name: { es: 'Taladro', en: 'Drill' },
  description: { es: 'd', en: 'd' },
  priceInCents: 100,
  currency: 'COP',
  stock: 3,
  imageKey: 'drill',
};

describe('Product domain', () => {
  it.each([
    [1, true],
    [3, true],
    [4, false],
    [0, false],
    [-1, false],
    [1.5, false],
  ])('hasStockFor(%p) -> %p', (quantity, expected) => {
    expect(hasStockFor(product, quantity)).toBe(expected);
  });

  it('builds a not found error with a stable code', () => {
    expect(productNotFound('p9')).toEqual({
      code: 'PRODUCT_NOT_FOUND',
      message: 'Product p9 was not found',
      productId: 'p9',
    });
  });
});

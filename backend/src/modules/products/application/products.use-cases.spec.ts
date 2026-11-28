import { err, ok } from '../../../shared/domain/result';
import { Product } from '../domain/product';
import { productNotFound } from '../domain/product.errors';
import { ProductRepository } from '../domain/product.repository';
import { GetProductUseCase } from './get-product.use-case';
import { ListProductsUseCase } from './list-products.use-case';

const drill: Product = {
  id: 'p1',
  name: { es: 'Taladro', en: 'Drill' },
  description: { es: 'd', en: 'd' },
  priceInCents: 100,
  currency: 'COP',
  stock: 3,
  imageKey: 'drill',
};

const fakeRepository = (items: Product[]): ProductRepository => ({
  findAll: () => Promise.resolve(items),
  findById: (id) => Promise.resolve(items.find((p) => p.id === id) ?? null),
});

describe('Products use cases', () => {
  it('lists every product', async () => {
    await expect(
      new ListProductsUseCase(fakeRepository([drill])).execute(),
    ).resolves.toEqual(ok([drill]));
  });

  it('gets an existing product', async () => {
    await expect(
      new GetProductUseCase(fakeRepository([drill])).execute('p1'),
    ).resolves.toEqual(ok(drill));
  });

  it('fails with PRODUCT_NOT_FOUND for unknown ids', async () => {
    await expect(
      new GetProductUseCase(fakeRepository([])).execute('p9'),
    ).resolves.toEqual(err(productNotFound('p9')));
  });
});

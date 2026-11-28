import { HttpException } from '@nestjs/common';
import { err, ok } from '../../../../shared/domain/result';
import { GetProductUseCase } from '../../application/get-product.use-case';
import { ListProductsUseCase } from '../../application/list-products.use-case';
import { Product } from '../../domain/product';
import { productNotFound } from '../../domain/product.errors';
import { ProductsController } from './products.controller';

const drill: Product = {
  id: 'p1',
  name: { es: 'Taladro', en: 'Drill' },
  description: { es: 'Desc', en: 'Desc EN' },
  priceInCents: 38990000,
  currency: 'COP',
  stock: 10,
  imageKey: 'hammer-drill',
};

const expected = {
  id: 'p1',
  name: { es: 'Taladro', en: 'Drill' },
  description: { es: 'Desc', en: 'Desc EN' },
  priceInCents: 38990000,
  currency: 'COP',
  stock: 10,
  images: {
    small: '/images/products/hammer-drill-400.webp',
    large: '/images/products/hammer-drill-800.webp',
  },
};

describe('ProductsController', () => {
  const listExecute = jest.fn();
  const getExecute = jest.fn();
  const controller = new ProductsController(
    { execute: listExecute } as unknown as ListProductsUseCase,
    { execute: getExecute } as unknown as GetProductUseCase,
  );

  it('lists products as response DTOs with image URLs', async () => {
    listExecute.mockResolvedValue(ok([drill]));
    await expect(controller.list()).resolves.toEqual([expected]);
  });

  it('propagates unexpected list failures as HTTP errors', async () => {
    listExecute.mockResolvedValue(err({ code: 'BOOM', message: 'x' }));
    await expect(controller.list()).rejects.toBeInstanceOf(HttpException);
  });

  it('returns one product', async () => {
    getExecute.mockResolvedValue(ok(drill));
    await expect(controller.findOne('p1')).resolves.toEqual(expected);
  });

  it('answers 404 with the PRODUCT_NOT_FOUND code', async () => {
    getExecute.mockResolvedValue(err(productNotFound('p9')));
    await expect(controller.findOne('p9')).rejects.toMatchObject({
      status: 404,
      response: { code: 'PRODUCT_NOT_FOUND' },
    });
  });
});

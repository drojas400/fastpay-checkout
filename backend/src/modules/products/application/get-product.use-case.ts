import { Inject, Injectable } from '@nestjs/common';
import { err, ok, Result } from '../../../shared/domain/result';
import { Product } from '../domain/product';
import { productNotFound, ProductError } from '../domain/product.errors';
import {
  PRODUCT_REPOSITORY,
  type ProductRepository,
} from '../domain/product.repository';

@Injectable()
export class GetProductUseCase {
  constructor(
    @Inject(PRODUCT_REPOSITORY) private readonly products: ProductRepository,
  ) {}

  async execute(id: string): Promise<Result<Product, ProductError>> {
    const product = await this.products.findById(id);
    return product ? ok(product) : err(productNotFound(id));
  }
}

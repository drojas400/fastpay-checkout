import { Inject, Injectable } from '@nestjs/common';
import { ok, Result } from '../../../shared/domain/result';
import { Product } from '../domain/product';
import {
  PRODUCT_REPOSITORY,
  type ProductRepository,
} from '../domain/product.repository';

@Injectable()
export class ListProductsUseCase {
  constructor(
    @Inject(PRODUCT_REPOSITORY) private readonly products: ProductRepository,
  ) {}

  async execute(): Promise<Result<Product[], never>> {
    return ok(await this.products.findAll());
  }
}

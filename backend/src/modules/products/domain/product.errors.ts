import { DomainError } from '../../../shared/domain/domain-error';

export type ProductNotFound = DomainError<'PRODUCT_NOT_FOUND'> & {
  readonly productId: string;
};

export type ProductError = ProductNotFound;

export const productNotFound = (productId: string): ProductNotFound => ({
  code: 'PRODUCT_NOT_FOUND',
  message: `Product ${productId} was not found`,
  productId,
});

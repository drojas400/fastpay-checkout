import { DomainError } from '../../../shared/domain/domain-error';

export type OutOfStock = DomainError<'OUT_OF_STOCK'> & {
  readonly available: number;
};
export type InvalidQuantity = DomainError<'INVALID_QUANTITY'>;
export type TransactionNotFound = DomainError<'TRANSACTION_NOT_FOUND'>;

export const outOfStock = (available: number): OutOfStock => ({
  code: 'OUT_OF_STOCK',
  message: `Not enough stock (available: ${available})`,
  available,
});

export const invalidQuantity = (max: number): InvalidQuantity => ({
  code: 'INVALID_QUANTITY',
  message: `Quantity must be an integer between 1 and ${max}`,
});

export const transactionNotFound = (id: string): TransactionNotFound => ({
  code: 'TRANSACTION_NOT_FOUND',
  message: `Transaction ${id} was not found`,
});

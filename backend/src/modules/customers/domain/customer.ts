import { DomainError } from '../../../shared/domain/domain-error';

export interface Customer {
  readonly id: string;
  readonly fullName: string;
  readonly email: string;
  readonly phone: string;
}

export type CustomerNotFound = DomainError<'CUSTOMER_NOT_FOUND'>;
export const customerNotFound = (id: string): CustomerNotFound => ({
  code: 'CUSTOMER_NOT_FOUND',
  message: `Customer ${id} was not found`,
});

export interface CustomerRepository {
  findById(id: string): Promise<Customer | null>;
}
export const CUSTOMER_REPOSITORY = Symbol('CUSTOMER_REPOSITORY');

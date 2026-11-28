import { DomainError } from '../../../shared/domain/domain-error';

export type DeliveryStatus = 'PENDING' | 'ASSIGNED' | 'CANCELLED';

export interface Delivery {
  readonly id: string;
  readonly transactionId: string;
  readonly productId: string;
  readonly quantity: number;
  readonly recipientName: string;
  readonly address: string;
  readonly city: string;
  readonly region: string;
  readonly status: DeliveryStatus;
  readonly updatedAt: Date;
}

export type DeliveryNotFound = DomainError<'DELIVERY_NOT_FOUND'>;
export const deliveryNotFound = (id: string): DeliveryNotFound => ({
  code: 'DELIVERY_NOT_FOUND',
  message: `Delivery ${id} was not found`,
});

export interface DeliveryRepository {
  findById(id: string): Promise<Delivery | null>;
}
export const DELIVERY_REPOSITORY = Symbol('DELIVERY_REPOSITORY');

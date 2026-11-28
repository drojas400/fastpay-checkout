import { Transaction } from '../../domain/transaction';
import { TransactionOrmEntity } from './transaction.orm-entity';

export const toDomainTransaction = (
  row: TransactionOrmEntity,
  deliveryId: string,
): Transaction => ({
  id: row.id,
  reference: row.reference,
  productId: row.productId,
  customerId: row.customerId,
  deliveryId,
  quantity: row.quantity,
  unitPriceInCents: row.unitPriceInCents,
  amounts: {
    productInCents: row.productAmountInCents,
    baseFeeInCents: row.baseFeeInCents,
    deliveryFeeInCents: row.deliveryFeeInCents,
    totalInCents: row.totalInCents,
  },
  currency: row.currency,
  status: row.status,
  providerTransactionId: row.providerTransactionId,
  statusMessage: row.statusMessage,
  createdAt: row.createdAt,
  finalizedAt: row.finalizedAt,
});

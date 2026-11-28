import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { err, ok, Result } from '../../../../shared/domain/result';
import { CustomerOrmEntity } from '../../../customers/infrastructure/persistence/customer.orm-entity';
import { DeliveryOrmEntity } from '../../../deliveries/infrastructure/persistence/delivery.orm-entity';
import { ProductOrmEntity } from '../../../products/infrastructure/persistence/product.orm-entity';
import { Transaction, TransactionStatus } from '../../domain/transaction';
import { OutOfStock, outOfStock } from '../../domain/transaction.errors';
import {
  NewTransaction,
  TransactionRepository,
} from '../../domain/transaction.repository';
import { toDomainTransaction } from './transaction.mapper';
import { TransactionOrmEntity } from './transaction.orm-entity';

const MAX_MESSAGE_LENGTH = 255;
const UNIQUE_VIOLATION = '23505';
const IDEMPOTENCY_CONSTRAINT = 'UQ_transactions_idempotency_key';

const isIdempotencyConflict = (error: unknown) => {
  const driverError = error as {
    code?: string;
    constraint?: string;
    driverError?: { code?: string; constraint?: string };
  };
  const details = driverError.driverError ?? driverError;
  return (
    details.code === UNIQUE_VIOLATION &&
    details.constraint === IDEMPOTENCY_CONSTRAINT
  );
};
const truncate = (message: string | null) =>
  message ? message.slice(0, MAX_MESSAGE_LENGTH) : null;

/**
 * Adapter: implements the TransactionRepository port on PostgreSQL. Each
 * method runs inside one database transaction, and stock changes are
 * conditional UPDATEs so concurrent buyers can never oversell.
 */
@Injectable()
export class TypeOrmTransactionRepository implements TransactionRepository {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async createPending(
    input: NewTransaction,
  ): Promise<Result<Transaction, OutOfStock>> {
    try {
      return await this.insertPending(input);
    } catch (error) {
      // Two identical requests raced: the loser's whole DB transaction (stock
      // reservation included) was rolled back. Return the winner's transaction.
      if (!isIdempotencyConflict(error)) throw error;
      const existing = await this.findByIdempotencyKey(input.idempotencyKey);
      if (!existing) throw error;
      return ok(existing);
    }
  }

  private insertPending(
    input: NewTransaction,
  ): Promise<Result<Transaction, OutOfStock>> {
    return this.dataSource.transaction(async (manager) => {
      // 1. Reserve stock atomically: succeeds only if enough units are left.
      const reserved = await manager
        .createQueryBuilder()
        .update(ProductOrmEntity)
        .set({ stock: () => `stock - ${input.quantity}` })
        .where('id = :id AND stock >= :quantity', {
          id: input.productId,
          quantity: input.quantity,
        })
        .execute();
      if (!reserved.affected) {
        const product = await manager.findOne(ProductOrmEntity, {
          where: { id: input.productId },
        });
        return err(outOfStock(product?.stock ?? 0));
      }

      // 2. Upsert the customer by email (returning customers keep their id).
      const email = input.customer.email.trim().toLowerCase();
      await manager
        .createQueryBuilder()
        .insert()
        .into(CustomerOrmEntity)
        .values({
          email,
          fullName: input.customer.fullName.trim(),
          phone: input.customer.phone,
        })
        .orUpdate(['full_name', 'phone', 'updated_at'], ['email'])
        .execute();
      const customer = await manager.findOneOrFail(CustomerOrmEntity, {
        where: { email },
      });

      // 3. Transaction and delivery, both PENDING.
      const transaction = await manager.save(
        manager.create(TransactionOrmEntity, {
          idempotencyKey: input.idempotencyKey,
          reference: input.reference,
          productId: input.productId,
          customerId: customer.id,
          quantity: input.quantity,
          unitPriceInCents: input.unitPriceInCents,
          productAmountInCents: input.amounts.productInCents,
          baseFeeInCents: input.amounts.baseFeeInCents,
          deliveryFeeInCents: input.amounts.deliveryFeeInCents,
          totalInCents: input.amounts.totalInCents,
          currency: input.currency,
          status: 'PENDING',
          providerTransactionId: null,
          statusMessage: null,
          clientIp: input.ip,
          finalizedAt: null,
        }),
      );
      const delivery = await manager.save(
        manager.create(DeliveryOrmEntity, {
          transactionId: transaction.id,
          customerId: customer.id,
          productId: input.productId,
          quantity: input.quantity,
          recipientName: input.customer.fullName.trim(),
          phone: input.customer.phone,
          address: input.delivery.address.trim(),
          city: input.delivery.city.trim(),
          region: input.delivery.region.trim(),
          status: 'PENDING',
        }),
      );
      return ok(toDomainTransaction(transaction, delivery.id));
    });
  }

  async recordProviderResult(
    id: string,
    providerTransactionId: string,
    statusMessage: string | null,
  ): Promise<Transaction> {
    await this.dataSource.manager.update(
      TransactionOrmEntity,
      { id, status: 'PENDING' },
      { providerTransactionId, statusMessage: truncate(statusMessage) },
    );
    return this.getOrFail(this.dataSource.manager, id);
  }

  settle(
    id: string,
    status: TransactionStatus,
    statusMessage: string | null,
  ): Promise<Transaction> {
    return this.dataSource.transaction(async (manager) => {
      // Only a PENDING transaction can be settled: polling and webhooks may
      // race, and this conditional update guarantees a single settlement.
      const updated = await manager.update(
        TransactionOrmEntity,
        { id, status: 'PENDING' },
        {
          status,
          statusMessage: truncate(statusMessage),
          finalizedAt: new Date(),
        },
      );
      if (updated.affected) {
        const transaction = await manager.findOneOrFail(TransactionOrmEntity, {
          where: { id },
        });
        if (status === 'APPROVED') {
          await manager.update(
            DeliveryOrmEntity,
            { transactionId: id },
            { status: 'ASSIGNED' },
          );
        } else {
          await manager.update(
            DeliveryOrmEntity,
            { transactionId: id },
            { status: 'CANCELLED' },
          );
          await manager.increment(
            ProductOrmEntity,
            { id: transaction.productId },
            'stock',
            transaction.quantity,
          );
        }
      }
      return this.getOrFail(manager, id);
    });
  }

  async findById(id: string): Promise<Transaction | null> {
    const row = await this.dataSource.manager.findOne(TransactionOrmEntity, {
      where: { id },
    });
    if (!row) return null;
    const delivery = await this.dataSource.manager.findOneOrFail(
      DeliveryOrmEntity,
      { where: { transactionId: id } },
    );
    return toDomainTransaction(row, delivery.id);
  }

  async findByIdempotencyKey(key: string): Promise<Transaction | null> {
    const row = await this.dataSource.manager.findOne(TransactionOrmEntity, {
      where: { idempotencyKey: key },
    });
    return row ? this.getOrFail(this.dataSource.manager, row.id) : null;
  }

  private async getOrFail(
    manager: EntityManager,
    id: string,
  ): Promise<Transaction> {
    const row = await manager.findOneOrFail(TransactionOrmEntity, {
      where: { id },
    });
    const delivery = await manager.findOneOrFail(DeliveryOrmEntity, {
      where: { transactionId: id },
    });
    return toDomainTransaction(row, delivery.id);
  }
}

import { DataSource } from 'typeorm';
import { err, ok } from '../../../../shared/domain/result';
import { CustomerOrmEntity } from '../../../customers/infrastructure/persistence/customer.orm-entity';
import { DeliveryOrmEntity } from '../../../deliveries/infrastructure/persistence/delivery.orm-entity';
import { ProductOrmEntity } from '../../../products/infrastructure/persistence/product.orm-entity';
import { outOfStock } from '../../domain/transaction.errors';
import { NewTransaction } from '../../domain/transaction.repository';
import { TransactionOrmEntity } from './transaction.orm-entity';
import { TypeOrmTransactionRepository } from './typeorm-transaction.repository';

const row: TransactionOrmEntity = {
  id: 't1',
  idempotencyKey: 'key-1',
  reference: 'FP-REF',
  productId: 'p1',
  customerId: 'c1',
  quantity: 2,
  unitPriceInCents: 100,
  productAmountInCents: 200,
  baseFeeInCents: 10,
  deliveryFeeInCents: 20,
  totalInCents: 230,
  currency: 'COP',
  status: 'PENDING',
  providerTransactionId: null,
  statusMessage: null,
  clientIp: '1.2.3.4',
  createdAt: new Date(0),
  updatedAt: new Date(0),
  finalizedAt: null,
};

const input: NewTransaction = {
  idempotencyKey: 'key-1',
  reference: 'FP-REF',
  productId: 'p1',
  quantity: 2,
  unitPriceInCents: 100,
  amounts: {
    productInCents: 200,
    baseFeeInCents: 10,
    deliveryFeeInCents: 20,
    totalInCents: 230,
  },
  currency: 'COP',
  customer: {
    fullName: ' Dewin Rojas ',
    email: ' Dewin@Example.com ',
    phone: '3001234567',
  },
  delivery: { address: ' Calle 123 ', city: 'Bogotá', region: 'Cundinamarca' },
  ip: '1.2.3.4',
};

function buildManager() {
  const queryBuilder = {
    update: jest.fn().mockReturnThis(),
    set: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    insert: jest.fn().mockReturnThis(),
    into: jest.fn().mockReturnThis(),
    values: jest.fn().mockReturnThis(),
    orUpdate: jest.fn().mockReturnThis(),
    execute: jest.fn().mockResolvedValue({ affected: 1 }),
  };
  const manager = {
    createQueryBuilder: jest.fn(() => queryBuilder),
    findOne: jest.fn(),
    findOneOrFail: jest.fn((entity: unknown) =>
      Promise.resolve(
        entity === CustomerOrmEntity
          ? { id: 'c1' }
          : entity === DeliveryOrmEntity
            ? { id: 'd1' }
            : row,
      ),
    ),
    create: jest.fn((_entity: unknown, values: object) => values),
    save: jest.fn((values: object) =>
      Promise.resolve(
        'reference' in values
          ? { ...row, ...values, id: 't1' }
          : { ...values, id: 'd1' },
      ),
    ),
    update: jest.fn().mockResolvedValue({ affected: 1 }),
    increment: jest.fn().mockResolvedValue({ affected: 1 }),
  };
  const dataSource = {
    manager,
    transaction: jest.fn((work: (m: typeof manager) => unknown) =>
      work(manager),
    ),
  };
  return {
    queryBuilder,
    manager,
    repository: new TypeOrmTransactionRepository(
      dataSource as unknown as DataSource,
    ),
  };
}

describe('TypeOrmTransactionRepository', () => {
  describe('createPending', () => {
    it('reserves stock, upserts the customer and creates transaction + delivery atomically', async () => {
      const { queryBuilder, manager, repository } = buildManager();
      const result = await repository.createPending(input);

      expect(result).toEqual(
        ok(
          expect.objectContaining({
            id: 't1',
            deliveryId: 'd1',
            status: 'PENDING',
          }),
        ),
      );
      expect(queryBuilder.update).toHaveBeenCalledWith(ProductOrmEntity);
      expect(queryBuilder.where).toHaveBeenCalledWith(
        'id = :id AND stock >= :quantity',
        {
          id: 'p1',
          quantity: 2,
        },
      );
      expect(queryBuilder.values).toHaveBeenCalledWith({
        email: 'dewin@example.com',
        fullName: 'Dewin Rojas',
        phone: '3001234567',
      });
      expect(queryBuilder.orUpdate).toHaveBeenCalledWith(
        ['full_name', 'phone', 'updated_at'],
        ['email'],
      );
      expect(manager.create).toHaveBeenCalledWith(
        DeliveryOrmEntity,
        expect.objectContaining({
          address: 'Calle 123',
          recipientName: 'Dewin Rojas',
          status: 'PENDING',
        }),
      );
    });

    it('returns OUT_OF_STOCK (and writes nothing else) when the reservation fails', async () => {
      const { queryBuilder, manager, repository } = buildManager();
      queryBuilder.execute.mockResolvedValueOnce({ affected: 0 });
      manager.findOne.mockResolvedValue({ stock: 1 });

      await expect(repository.createPending(input)).resolves.toEqual(
        err(outOfStock(1)),
      );
      expect(manager.save).not.toHaveBeenCalled();
    });

    it('reports 0 available when the product disappeared', async () => {
      const { queryBuilder, manager, repository } = buildManager();
      queryBuilder.execute.mockResolvedValueOnce({ affected: 0 });
      manager.findOne.mockResolvedValue(null);
      await expect(repository.createPending(input)).resolves.toEqual(
        err(outOfStock(0)),
      );
    });
  });

  it('records the provider result only while PENDING', async () => {
    const { manager, repository } = buildManager();
    await repository.recordProviderResult('t1', 'g1', 'x'.repeat(300));
    expect(manager.update).toHaveBeenCalledWith(
      TransactionOrmEntity,
      { id: 't1', status: 'PENDING' },
      { providerTransactionId: 'g1', statusMessage: 'x'.repeat(255) },
    );
  });

  describe('settle', () => {
    it('assigns the delivery when APPROVED', async () => {
      const { manager, repository } = buildManager();
      await repository.settle('t1', 'APPROVED', null);
      expect(manager.update).toHaveBeenCalledWith(
        TransactionOrmEntity,
        { id: 't1', status: 'PENDING' },
        expect.objectContaining({
          status: 'APPROVED',
          finalizedAt: expect.any(Date) as unknown,
        }),
      );
      expect(manager.update).toHaveBeenCalledWith(
        DeliveryOrmEntity,
        { transactionId: 't1' },
        { status: 'ASSIGNED' },
      );
      expect(manager.increment).not.toHaveBeenCalled();
    });

    it('cancels the delivery and releases the stock otherwise', async () => {
      const { manager, repository } = buildManager();
      await repository.settle('t1', 'DECLINED', 'Fondos insuficientes');
      expect(manager.update).toHaveBeenCalledWith(
        DeliveryOrmEntity,
        { transactionId: 't1' },
        { status: 'CANCELLED' },
      );
      expect(manager.increment).toHaveBeenCalledWith(
        ProductOrmEntity,
        { id: 'p1' },
        'stock',
        2,
      );
    });

    it('is idempotent: an already settled transaction changes nothing', async () => {
      const { manager, repository } = buildManager();
      manager.update.mockResolvedValueOnce({ affected: 0 });
      await expect(repository.settle('t1', 'ERROR', null)).resolves.toEqual(
        expect.objectContaining({ id: 't1' }),
      );
      expect(manager.increment).not.toHaveBeenCalled();
      expect(manager.update).toHaveBeenCalledTimes(1);
    });
  });

  it('finds a transaction with its delivery id, or null', async () => {
    const { manager, repository } = buildManager();
    manager.findOne.mockResolvedValueOnce(row);
    await expect(repository.findById('t1')).resolves.toEqual(
      expect.objectContaining({
        id: 't1',
        deliveryId: 'd1',
        amounts: expect.objectContaining({ totalInCents: 230 }) as unknown,
      }),
    );
    manager.findOne.mockResolvedValueOnce(null);
    await expect(repository.findById('nope')).resolves.toBeNull();
  });

  it('finds a transaction by idempotency key, or null', async () => {
    const { manager, repository } = buildManager();
    manager.findOne.mockResolvedValueOnce(row);
    await expect(repository.findByIdempotencyKey('key-1')).resolves.toEqual(
      expect.objectContaining({ id: 't1', deliveryId: 'd1' }),
    );
    expect(manager.findOne).toHaveBeenCalledWith(TransactionOrmEntity, {
      where: { idempotencyKey: 'key-1' },
    });
    manager.findOne.mockResolvedValueOnce(null);
    await expect(repository.findByIdempotencyKey('nope')).resolves.toBeNull();
  });

  describe('createPending with a concurrent duplicate key', () => {
    const conflict = Object.assign(new Error('duplicate'), {
      driverError: {
        code: '23505',
        constraint: 'UQ_transactions_idempotency_key',
      },
    });

    it("returns the winner's transaction when the same key raced", async () => {
      const { manager, repository } = buildManager();
      manager.save.mockRejectedValueOnce(conflict);
      manager.findOne.mockResolvedValueOnce(row);
      await expect(repository.createPending(input)).resolves.toEqual(
        ok(expect.objectContaining({ id: 't1' })),
      );
    });

    it('rethrows when the winner cannot be found', async () => {
      const { manager, repository } = buildManager();
      manager.save.mockRejectedValueOnce(conflict);
      manager.findOne.mockResolvedValueOnce(null);
      await expect(repository.createPending(input)).rejects.toBe(conflict);
    });

    it('rethrows any other database error', async () => {
      const { manager, repository } = buildManager();
      const other = Object.assign(new Error('boom'), { code: '23503' });
      manager.save.mockRejectedValueOnce(other);
      await expect(repository.createPending(input)).rejects.toBe(other);
    });
  });
});

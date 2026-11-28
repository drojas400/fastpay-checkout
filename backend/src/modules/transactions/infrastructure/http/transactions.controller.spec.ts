import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { err, ok } from '../../../../shared/domain/result';
import { productNotFound } from '../../../products/domain/product.errors';
import { CreateTransactionUseCase } from '../../application/create-transaction.use-case';
import { GetTransactionUseCase } from '../../application/get-transaction.use-case';
import { Transaction } from '../../domain/transaction';
import {
  outOfStock,
  transactionNotFound,
} from '../../domain/transaction.errors';
import { CreateTransactionRequest } from './create-transaction.request';
import { TransactionsController } from './transactions.controller';

const transaction: Transaction = {
  id: 't1',
  reference: 'FP-REF',
  productId: 'p1',
  customerId: 'c1',
  deliveryId: 'd1',
  quantity: 1,
  unitPriceInCents: 100,
  amounts: {
    productInCents: 100,
    baseFeeInCents: 10,
    deliveryFeeInCents: 20,
    totalInCents: 130,
  },
  currency: 'COP',
  status: 'APPROVED',
  providerTransactionId: 'g1',
  statusMessage: null,
  createdAt: new Date('2026-11-28T18:00:00.000Z'),
  finalizedAt: new Date('2026-11-28T18:00:05.000Z'),
};

const KEY = '1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed';

const body = {
  productId: '8f1c2d3e-4a5b-4c6d-8e7f-0a1b2c3d4e01',
  quantity: 1,
  customer: {
    fullName: ' Dewin Rojas ',
    email: 'dewin@example.com',
    phone: '300 123 4567',
  },
  delivery: {
    address: 'Calle 123 # 45-67',
    city: 'Bogotá',
    region: 'Cundinamarca',
  },
  payment: {
    cardToken: 'tok_stagtest_5113_abc',
    installments: 1,
    acceptanceToken: 'a',
    personalDataToken: 'p',
  },
};

describe('TransactionsController', () => {
  const create = jest.fn();
  const get = jest.fn();
  const controller = new TransactionsController(
    { execute: create } as unknown as CreateTransactionUseCase,
    { execute: get } as unknown as GetTransactionUseCase,
  );

  it('creates a transaction passing the client ip', async () => {
    create.mockResolvedValue(ok(transaction));
    const response = await controller.create(body, KEY, '190.1.2.3');
    expect(create).toHaveBeenCalledWith({
      ...body,
      idempotencyKey: KEY,
      ip: '190.1.2.3',
    });
    expect(response).toMatchObject({
      id: 't1',
      status: 'APPROVED',
      amounts: { totalInCents: 130 },
      createdAt: '2026-11-28T18:00:00.000Z',
      finalizedAt: '2026-11-28T18:00:05.000Z',
    });
  });

  it('maps business errors to HTTP codes', async () => {
    create.mockResolvedValueOnce(err(outOfStock(0)));
    await expect(controller.create(body, KEY, '')).rejects.toMatchObject({
      status: 409,
      response: { code: 'OUT_OF_STOCK' },
    });
    create.mockResolvedValueOnce(err(productNotFound('p9')));
    await expect(controller.create(body, KEY, '')).rejects.toMatchObject({
      status: 404,
    });
    expect(create).toHaveBeenLastCalledWith(
      expect.objectContaining({ ip: null }),
    );
  });

  it.each([undefined, 'not-a-uuid'])(
    'requires a UUID Idempotency-Key (%p)',
    async (key) => {
      create.mockClear();
      await expect(controller.create(body, key, '')).rejects.toMatchObject({
        status: 400,
        response: { code: 'INVALID_IDEMPOTENCY_KEY' },
      });
      expect(create).not.toHaveBeenCalled();
    },
  );

  it('recovers a transaction by idempotency key', async () => {
    const byKey = jest
      .fn()
      .mockResolvedValueOnce(ok(transaction))
      .mockResolvedValueOnce(err(transactionNotFound(KEY)));
    const withLookup = new TransactionsController(
      { execute: create } as unknown as CreateTransactionUseCase,
      { executeByIdempotencyKey: byKey } as unknown as GetTransactionUseCase,
    );
    await expect(withLookup.findByIdempotencyKey(KEY)).resolves.toMatchObject({
      id: 't1',
    });
    await expect(withLookup.findByIdempotencyKey(KEY)).rejects.toMatchObject({
      status: 404,
    });
  });

  it('returns a transaction or 404', async () => {
    get.mockResolvedValueOnce(
      ok({ ...transaction, finalizedAt: null, status: 'PENDING' }),
    );
    await expect(controller.findOne('t1')).resolves.toMatchObject({
      status: 'PENDING',
      finalizedAt: null,
    });
    get.mockResolvedValueOnce(err(transactionNotFound('t9')));
    await expect(controller.findOne('t9')).rejects.toMatchObject({
      status: 404,
      response: { code: 'TRANSACTION_NOT_FOUND' },
    });
  });
});

describe('CreateTransactionRequest validation', () => {
  const validate = (payload: unknown) =>
    validateSync(plainToInstance(CreateTransactionRequest, payload), {
      whitelist: true,
      forbidNonWhitelisted: true,
    });

  it('accepts a valid request and normalizes text and phone', () => {
    const instance = plainToInstance(CreateTransactionRequest, body);
    expect(validateSync(instance)).toEqual([]);
    expect(instance.customer.fullName).toBe('Dewin Rojas');
    expect(instance.customer.phone).toBe('3001234567');
  });

  it.each([
    ['a non uuid product', { productId: 'abc' }],
    ['too many units', { quantity: 11 }],
    [
      'a raw card number instead of a token',
      { payment: { ...body.payment, cardToken: '4242424242424242' } },
    ],
    ['an invalid email', { customer: { ...body.customer, email: 'nope' } }],
    [
      'a foreign phone',
      { customer: { ...body.customer, phone: '+1 555 123 4567' } },
    ],
    ['unknown fields (e.g. a client-side price)', { totalInCents: 1 }],
  ])('rejects %s', (_case, override) => {
    expect(validate({ ...body, ...override }).length).toBeGreaterThan(0);
  });
});

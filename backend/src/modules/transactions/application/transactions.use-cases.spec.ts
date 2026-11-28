import { err, ok } from '../../../shared/domain/result';
import {
  PaymentGateway,
  paymentGatewayUnavailable,
  paymentRejected,
} from '../../payments/domain/payment-gateway.port';
import { Product } from '../../products/domain/product';
import { productNotFound } from '../../products/domain/product.errors';
import { ProductRepository } from '../../products/domain/product.repository';
import { Transaction } from '../domain/transaction';
import {
  invalidQuantity,
  outOfStock,
  transactionNotFound,
} from '../domain/transaction.errors';
import { TransactionRepository } from '../domain/transaction.repository';
import {
  CreateTransactionCommand,
  CreateTransactionUseCase,
  MAX_UNITS_PER_ORDER,
} from './create-transaction.use-case';
import {
  GetTransactionUseCase,
  NEVER_CONFIRMED,
  UNCONFIRMED_TIMEOUT_MS,
} from './get-transaction.use-case';

const product: Product = {
  id: 'p1',
  name: { es: 'Taladro', en: 'Drill' },
  description: { es: '', en: '' },
  priceInCents: 38990000,
  currency: 'COP',
  stock: 5,
  imageKey: 'drill',
};

const settings = {
  fees: {
    baseFeeInCents: 300000,
    deliveryFeeInCents: 1000000,
    currency: 'COP',
  },
  paymentApiUrl: 'x',
  paymentPublicKey: 'pub',
};

const pending: Transaction = {
  id: 't1',
  reference: 'FP-REF',
  productId: 'p1',
  customerId: 'c1',
  deliveryId: 'd1',
  quantity: 2,
  unitPriceInCents: 38990000,
  amounts: {
    productInCents: 77980000,
    baseFeeInCents: 300000,
    deliveryFeeInCents: 1000000,
    totalInCents: 79280000,
  },
  currency: 'COP',
  status: 'PENDING',
  providerTransactionId: null,
  statusMessage: null,
  createdAt: new Date(0),
  finalizedAt: null,
};

const command: CreateTransactionCommand = {
  idempotencyKey: 'key-1',
  productId: 'p1',
  quantity: 2,
  customer: {
    fullName: 'Dewin Rojas',
    email: 'dewin@example.com',
    phone: '3001234567',
  },
  delivery: { address: 'Calle 123', city: 'Bogotá', region: 'Cundinamarca' },
  payment: {
    cardToken: 'tok',
    installments: 1,
    acceptanceToken: 'a',
    personalDataToken: 'p',
  },
  ip: '1.2.3.4',
};

function setup(overrides: { product?: Product | null } = {}) {
  const products = {
    findAll: jest.fn(),
    findById: jest
      .fn()
      .mockResolvedValue(
        overrides.product === undefined ? product : overrides.product,
      ),
  } satisfies ProductRepository;
  const transactions = {
    createPending: jest.fn().mockResolvedValue(ok(pending)),
    recordProviderResult: jest.fn(
      (
        id: string,
        providerTransactionId: string,
        statusMessage: string | null,
      ) =>
        Promise.resolve({ ...pending, providerTransactionId, statusMessage }),
    ),
    settle: jest.fn(
      (
        id: string,
        status: Transaction['status'],
        statusMessage: string | null,
      ) =>
        Promise.resolve({
          ...pending,
          status,
          statusMessage,
          finalizedAt: new Date(),
        }),
    ),
    findById: jest.fn().mockResolvedValue(pending),
    findByIdempotencyKey: jest.fn().mockResolvedValue(null),
  } satisfies TransactionRepository;
  const gateway = {
    getAcceptanceTokens: jest.fn(),
    getCardEncryptionKey: jest.fn(),
    chargeCard: jest
      .fn()
      .mockResolvedValue(
        ok({ id: 'g1', status: 'PENDING', statusMessage: null }),
      ),
    getTransaction: jest.fn(),
  } satisfies PaymentGateway;
  const create = new CreateTransactionUseCase(
    products,
    transactions,
    gateway,
    settings,
  );
  return { products, transactions, gateway, create };
}

describe('CreateTransactionUseCase', () => {
  it('reserves stock, creates the PENDING transaction with server-side amounts and charges the card', async () => {
    const { transactions, gateway, create } = setup();
    const result = await create.execute(command);

    expect(result).toEqual(
      ok(
        expect.objectContaining({
          status: 'PENDING',
          providerTransactionId: 'g1',
        }),
      ),
    );
    expect(transactions.createPending).toHaveBeenCalledWith(
      expect.objectContaining({
        productId: 'p1',
        quantity: 2,
        unitPriceInCents: 38990000,
        amounts: {
          productInCents: 77980000,
          baseFeeInCents: 300000,
          deliveryFeeInCents: 1000000,
          totalInCents: 79280000,
        },
        reference: expect.stringMatching(/^FP-/) as unknown,
        ip: '1.2.3.4',
      }),
    );
    expect(gateway.chargeCard).toHaveBeenCalledWith(
      expect.objectContaining({
        reference: 'FP-REF',
        amountInCents: 79280000,
        cardToken: 'tok',
      }),
    );
  });

  it('settles immediately when the gateway already returns a final status', async () => {
    const { transactions, gateway, create } = setup();
    gateway.chargeCard.mockResolvedValue(
      ok({
        id: 'g1',
        status: 'DECLINED',
        statusMessage: 'Fondos insuficientes',
      }),
    );
    const result = await create.execute(command);
    expect(transactions.settle).toHaveBeenCalledWith(
      't1',
      'DECLINED',
      'Fondos insuficientes',
    );
    expect(result).toEqual(ok(expect.objectContaining({ status: 'DECLINED' })));
  });

  it('returns the existing transaction for a repeated idempotency key without charging again', async () => {
    const { transactions, gateway, products, create } = setup();
    transactions.findByIdempotencyKey.mockResolvedValue({
      ...pending,
      status: 'APPROVED',
    });
    await expect(create.execute(command)).resolves.toEqual(
      ok(expect.objectContaining({ status: 'APPROVED' })),
    );
    expect(transactions.findByIdempotencyKey).toHaveBeenCalledWith('key-1');
    expect(products.findById).not.toHaveBeenCalled();
    expect(transactions.createPending).not.toHaveBeenCalled();
    expect(gateway.chargeCard).not.toHaveBeenCalled();
  });

  it('marks ERROR and releases stock when the gateway rejects the request', async () => {
    const { transactions, gateway, create } = setup();
    gateway.chargeCard.mockResolvedValue(
      err(paymentRejected('signature invalid')),
    );
    const result = await create.execute(command);
    expect(transactions.settle).toHaveBeenCalledWith(
      't1',
      'ERROR',
      expect.stringContaining('signature invalid'),
    );
    expect(result).toEqual(ok(expect.objectContaining({ status: 'ERROR' })));
  });

  it('keeps the transaction PENDING when the gateway is unreachable (outcome unknown)', async () => {
    const { transactions, gateway, create } = setup();
    gateway.chargeCard.mockResolvedValue(
      err(paymentGatewayUnavailable('network error')),
    );
    await expect(create.execute(command)).resolves.toEqual(ok(pending));
    expect(transactions.settle).not.toHaveBeenCalled();
  });

  it.each([0, -1, 1.5, MAX_UNITS_PER_ORDER + 1])(
    'rejects quantity %p before touching anything',
    async (quantity) => {
      const { products, create } = setup();
      await expect(create.execute({ ...command, quantity })).resolves.toEqual(
        err(invalidQuantity(MAX_UNITS_PER_ORDER)),
      );
      expect(products.findById).not.toHaveBeenCalled();
    },
  );

  it('fails when the product does not exist', async () => {
    const { transactions, create } = setup({ product: null });
    await expect(create.execute(command)).resolves.toEqual(
      err(productNotFound('p1')),
    );
    expect(transactions.createPending).not.toHaveBeenCalled();
  });

  it('fails when there is not enough stock', async () => {
    const { gateway, create } = setup({ product: { ...product, stock: 1 } });
    await expect(create.execute(command)).resolves.toEqual(err(outOfStock(1)));
    expect(gateway.chargeCard).not.toHaveBeenCalled();
  });

  it('fails when the stock was taken by a concurrent purchase during the reservation', async () => {
    const { transactions, gateway, create } = setup();
    transactions.createPending.mockResolvedValue(err(outOfStock(0)));
    await expect(create.execute(command)).resolves.toEqual(err(outOfStock(0)));
    expect(gateway.chargeCard).not.toHaveBeenCalled();
  });
});

describe('GetTransactionUseCase', () => {
  const build = (now = 0) => {
    const ctx = setup();
    return {
      ...ctx,
      get: new GetTransactionUseCase(ctx.transactions, ctx.gateway, () => now),
    };
  };

  it('finds (and synchronizes) a transaction by idempotency key', async () => {
    const { transactions, get } = build();
    transactions.findByIdempotencyKey.mockResolvedValueOnce({
      ...pending,
      status: 'APPROVED',
    });
    await expect(get.executeByIdempotencyKey('key-1')).resolves.toEqual(
      ok(expect.objectContaining({ status: 'APPROVED' })),
    );
    transactions.findByIdempotencyKey.mockResolvedValueOnce(null);
    await expect(get.executeByIdempotencyKey('key-9')).resolves.toEqual(
      err(transactionNotFound('key-9')),
    );
  });

  it('returns TRANSACTION_NOT_FOUND for unknown ids', async () => {
    const { transactions, get } = build();
    transactions.findById.mockResolvedValue(null);
    await expect(get.execute('x')).resolves.toEqual(
      err(transactionNotFound('x')),
    );
  });

  it('returns final transactions without calling the gateway', async () => {
    const { transactions, gateway, get } = build();
    transactions.findById.mockResolvedValue({ ...pending, status: 'APPROVED' });
    await expect(get.execute('t1')).resolves.toEqual(
      ok(expect.objectContaining({ status: 'APPROVED' })),
    );
    expect(gateway.getTransaction).not.toHaveBeenCalled();
  });

  it('settles a PENDING transaction once the gateway reports a final status', async () => {
    const { transactions, gateway, get } = build();
    transactions.findById.mockResolvedValue({
      ...pending,
      providerTransactionId: 'g1',
    });
    gateway.getTransaction.mockResolvedValue(
      ok({ id: 'g1', status: 'APPROVED', statusMessage: null }),
    );
    await expect(get.execute('t1')).resolves.toEqual(
      ok(expect.objectContaining({ status: 'APPROVED' })),
    );
    expect(transactions.settle).toHaveBeenCalledWith('t1', 'APPROVED', null);
  });

  it('stays PENDING while the gateway is still processing or unreachable', async () => {
    const { transactions, gateway, get } = build();
    const withProvider = { ...pending, providerTransactionId: 'g1' };
    transactions.findById.mockResolvedValue(withProvider);
    gateway.getTransaction.mockResolvedValueOnce(
      ok({ id: 'g1', status: 'PENDING', statusMessage: null }),
    );
    await expect(get.execute('t1')).resolves.toEqual(ok(withProvider));
    gateway.getTransaction.mockResolvedValueOnce(
      err(paymentGatewayUnavailable('network error')),
    );
    await expect(get.execute('t1')).resolves.toEqual(ok(withProvider));
    expect(transactions.settle).not.toHaveBeenCalled();
  });

  it('expires a charge that never reached the gateway', async () => {
    const fresh = build(UNCONFIRMED_TIMEOUT_MS - 1);
    await expect(fresh.get.execute('t1')).resolves.toEqual(ok(pending));
    expect(fresh.transactions.settle).not.toHaveBeenCalled();

    const old = build(UNCONFIRMED_TIMEOUT_MS + 1);
    await old.get.execute('t1');
    expect(old.transactions.settle).toHaveBeenCalledWith(
      't1',
      'ERROR',
      NEVER_CONFIRMED,
    );
  });
});

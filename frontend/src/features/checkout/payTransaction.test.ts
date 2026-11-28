import { setupStore } from '../../app/store';
import { checkoutApi } from './checkoutApi';
import {
  cardTokenized,
  checkoutFinished,
  checkoutStarted,
  deliveryChanged,
  fetchCheckoutConfig,
  payTransaction,
  refreshTransaction,
} from './checkoutSlice';
import { config, delivery, tokenizedCard, transaction } from './testData';

async function readyToPay() {
  jest.spyOn(checkoutApi, 'getConfig').mockResolvedValue({ ok: true, data: config });
  const store = setupStore();
  await store.dispatch(fetchCheckoutConfig());
  store.dispatch(checkoutStarted('p1'));
  store.dispatch(deliveryChanged(delivery));
  store.dispatch(cardTokenized(tokenizedCard));
  return store;
}

describe('payTransaction', () => {
  afterEach(() => jest.restoreAllMocks());

  it('requests fresh acceptance tokens and creates the transaction', async () => {
    const store = await readyToPay();
    const fresh = {
      ...config,
      acceptance: {
        endUserPolicy: { ...config.acceptance.endUserPolicy, token: 'fresh-terms' },
        personalDataAuthorization: { ...config.acceptance.personalDataAuthorization, token: 'fresh-data' },
      },
    };
    jest.spyOn(checkoutApi, 'getConfig').mockResolvedValue({ ok: true, data: fresh });
    const create = jest.spyOn(checkoutApi, 'createTransaction').mockResolvedValue({ ok: true, data: transaction });

    await store.dispatch(payTransaction());

    expect(create).toHaveBeenCalledWith(
      {
      productId: 'p1',
      quantity: 1,
      customer: { fullName: 'Dewin Rojas', email: 'dewin@example.com', phone: '3001234567' },
      delivery: { address: 'Calle 123 # 45-67', city: 'Bogotá', region: 'Cundinamarca' },
      payment: { cardToken: 'tok_test_123', installments: 1, acceptanceToken: 'fresh-terms', personalDataToken: 'fresh-data' },
      },
      expect.stringMatching(/^[0-9a-f-]{36}$/),
    );
    expect(store.getState().checkout).toMatchObject({
      step: 'result',
      transactionId: 'tx-1',
      transaction,
      card: null,
      paying: false,
      paymentKey: null,
    });
  });

  it('saves the idempotency key before sending the request', async () => {
    const store = await readyToPay();
    let keyWhileSending: string | null = null;
    jest.spyOn(checkoutApi, 'createTransaction').mockImplementation((_body, key) => {
      keyWhileSending = store.getState().checkout.paymentKey;
      expect(key).toBe(keyWhileSending);
      return Promise.resolve({ ok: true, data: transaction });
    });
    await store.dispatch(payTransaction());
    expect(keyWhileSending).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('reuses the same key to retry after a network error, so it can never charge twice', async () => {
    const store = await readyToPay();
    const create = jest
      .spyOn(checkoutApi, 'createTransaction')
      .mockResolvedValueOnce({ ok: false, error: { code: 'NETWORK_ERROR', status: 0 } })
      .mockResolvedValueOnce({ ok: true, data: transaction });
    await store.dispatch(payTransaction());
    const key = store.getState().checkout.paymentKey;
    expect(key).not.toBeNull();
    await store.dispatch(payTransaction());
    expect(create.mock.calls[0][1]).toBe(key);
    expect(create.mock.calls[1][1]).toBe(key);
  });

  it('asks to accept the contracts again when they changed', async () => {
    const store = await readyToPay();
    const changed = {
      ...config,
      acceptance: { ...config.acceptance, endUserPolicy: { token: 't', url: 'https://example.com/terms-v2.pdf' } },
    };
    jest.spyOn(checkoutApi, 'getConfig').mockResolvedValue({ ok: true, data: changed });
    const create = jest.spyOn(checkoutApi, 'createTransaction');

    await store.dispatch(payTransaction());
    expect(create).not.toHaveBeenCalled();
    expect(store.getState().checkout).toMatchObject({ step: 'details', card: null, payErrorCode: 'CONTRACTS_CHANGED' });
  });

  it('keeps the summary with an error code when the API refuses', async () => {
    const store = await readyToPay();
    jest.spyOn(checkoutApi, 'createTransaction').mockResolvedValue({ ok: false, error: { code: 'OUT_OF_STOCK', status: 409 } });
    await store.dispatch(payTransaction());
    expect(store.getState().checkout).toMatchObject({
      step: 'summary',
      payErrorCode: 'OUT_OF_STOCK',
      paying: false,
      paymentKey: null, // definitive answer: the next attempt uses a new key
    });
  });

  it('fails when fresh tokens cannot be obtained', async () => {
    const store = await readyToPay();
    jest
      .spyOn(checkoutApi, 'getConfig')
      .mockResolvedValue({ ok: false, error: { code: 'PAYMENT_GATEWAY_UNAVAILABLE', status: 503 } });
    await store.dispatch(payTransaction());
    expect(store.getState().checkout.payErrorCode).toBe('PAYMENT_GATEWAY_UNAVAILABLE');
  });

  it('refuses to pay without a tokenized card', async () => {
    const store = setupStore();
    await store.dispatch(payTransaction());
    expect(store.getState().checkout.payErrorCode).toBe('CARD_INVALID');
  });

  it('ignores a second click while paying', async () => {
    const store = await readyToPay();
    const create = jest.spyOn(checkoutApi, 'createTransaction').mockResolvedValue({ ok: true, data: transaction });
    const first = store.dispatch(payTransaction());
    void store.dispatch(payTransaction());
    await first;
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('refreshes the transaction and finishes keeping the delivery data', async () => {
    const store = await readyToPay();
    jest.spyOn(checkoutApi, 'getTransaction').mockResolvedValue({ ok: true, data: { ...transaction, status: 'APPROVED' } });
    await store.dispatch(refreshTransaction('tx-1'));
    expect(store.getState().checkout.transaction?.status).toBe('APPROVED');

    jest.spyOn(checkoutApi, 'getTransaction').mockResolvedValue({ ok: false, error: { code: 'NETWORK_ERROR', status: 0 } });
    await store.dispatch(refreshTransaction('tx-1'));
    expect(store.getState().checkout.transaction?.status).toBe('APPROVED');

    store.dispatch(checkoutFinished());
    expect(store.getState().checkout).toMatchObject({
      step: 'product',
      productId: null,
      transactionId: null,
      transaction: null,
      delivery,
      config,
    });
  });
});

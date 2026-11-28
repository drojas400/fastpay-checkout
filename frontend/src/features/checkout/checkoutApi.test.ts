import { request } from '../../shared/api/httpClient';
import { checkoutApi } from './checkoutApi';
import { config } from './testData';

jest.mock('../../shared/api/httpClient', () => ({ request: jest.fn() }));

const card = { number: '4242 4242 4242 4242', holder: ' Dewin Rojas ', expiry: '12/29', cvc: '123' };

describe('checkoutApi', () => {
  const encrypt = jest.fn().mockResolvedValue('jwe-payload');
  beforeEach(() => jest.mocked(request).mockReset());

  it('gets the checkout config from our API', async () => {
    jest.mocked(request).mockResolvedValue({ ok: true, data: config });
    await expect(checkoutApi.getConfig()).resolves.toEqual({ ok: true, data: config });
    expect(request).toHaveBeenCalledWith('/checkout/config');
  });

  it('creates transactions with an Idempotency-Key and finds them by key', async () => {
    jest.mocked(request).mockResolvedValue({ ok: true, data: {} });
    const body = { productId: 'p1' } as never;
    await checkoutApi.createTransaction(body, 'key-1');
    expect(request).toHaveBeenCalledWith('/transactions', {
      method: 'POST',
      body: JSON.stringify(body),
      headers: { 'Idempotency-Key': 'key-1' },
    });
    await checkoutApi.findTransactionByKey('key 1');
    expect(request).toHaveBeenCalledWith('/transactions?idempotencyKey=key%201');
    await checkoutApi.getTransaction('tx/1');
    expect(request).toHaveBeenCalledWith('/transactions/tx%2F1');
  });

  it('encrypts the card and tokenizes it with the provider', async () => {
    jest.mocked(request).mockResolvedValue({
      ok: true,
      data: { data: { id: 'tok_1', brand: 'VISA', last_four: '4242' } },
    });
    await expect(checkoutApi.tokenizeCard(config.payment, card, encrypt)).resolves.toEqual({
      ok: true,
      data: { token: 'tok_1', brand: 'VISA', lastFour: '4242', holder: 'Dewin Rojas' },
    });
    expect(encrypt).toHaveBeenCalledWith(
      { number: '4242424242424242', cvc: '123', exp_month: '12', exp_year: '29', card_holder: 'Dewin Rojas' },
      'PEM',
    );
    expect(request).toHaveBeenCalledWith(
      '/tokens/cards',
      { method: 'POST', body: JSON.stringify({ payload: 'jwe-payload' }), headers: { Authorization: 'Bearer pub_test' } },
      'https://gateway.test/v1',
    );
  });

  it('rejects malformed expiry dates before calling anything', async () => {
    await expect(checkoutApi.tokenizeCard(config.payment, { ...card, expiry: '99' }, encrypt)).resolves.toEqual({
      ok: false,
      error: { code: 'CARD_INVALID', status: 0 },
    });
  });

  it('reports encryption failures', async () => {
    const failing = jest.fn().mockRejectedValue(new Error('no subtle'));
    await expect(checkoutApi.tokenizeCard(config.payment, card, failing)).resolves.toMatchObject({
      ok: false,
      error: { code: 'CARD_ENCRYPTION_FAILED' },
    });
  });

  it.each([
    [422, 'CARD_REJECTED'],
    [500, 'PAYMENT_GATEWAY_UNAVAILABLE'],
  ])('maps provider HTTP %p to %p', async (status, code) => {
    jest.mocked(request).mockResolvedValue({ ok: false, error: { code: 'X', status } });
    await expect(checkoutApi.tokenizeCard(config.payment, card, encrypt)).resolves.toEqual({
      ok: false,
      error: { code, status },
    });
  });

  it('treats an incomplete provider response as unavailable', async () => {
    jest.mocked(request).mockResolvedValue({ ok: true, data: { data: { id: 'tok_1' } } });
    await expect(checkoutApi.tokenizeCard(config.payment, card, encrypt)).resolves.toMatchObject({
      ok: false,
      error: { code: 'PAYMENT_GATEWAY_UNAVAILABLE' },
    });
  });

  it('accepts a response without brand', async () => {
    jest.mocked(request).mockResolvedValue({ ok: true, data: { data: { id: 'tok_1', last_four: '0000' } } });
    await expect(checkoutApi.tokenizeCard(config.payment, card, encrypt)).resolves.toMatchObject({
      ok: true,
      data: { brand: '' },
    });
  });
});

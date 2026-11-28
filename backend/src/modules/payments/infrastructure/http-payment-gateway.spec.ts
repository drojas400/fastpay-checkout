import { ConfigService } from '@nestjs/config';
import { err, ok } from '../../../shared/domain/result';
import {
  paymentGatewayUnavailable,
  paymentRejected,
} from '../domain/payment-gateway.port';
import { HttpPaymentGateway, integritySignature } from './http-payment-gateway';

const config = {
  getOrThrow: (key: string) =>
    ({
      PAYMENT_API_URL: 'https://gateway.test/v1',
      PAYMENT_PUBLIC_KEY: 'pub_test_1',
      PAYMENT_PRIVATE_KEY: 'prv_test_1',
      PAYMENT_INTEGRITY_SECRET: 'integrity_test_1',
    })[key],
} as unknown as ConfigService;

const response = (status: number, body: unknown) =>
  ({
    ok: status < 300,
    status,
    json: () => Promise.resolve(body),
  }) as unknown as Response;

const merchantBody = {
  data: {
    presigned_acceptance: {
      acceptance_token: 'tok-terms',
      permalink: 'https://x/terms.pdf',
    },
    presigned_personal_data_auth: {
      acceptance_token: 'tok-data',
      permalink: 'https://x/data.pdf',
    },
  },
};

describe('HttpPaymentGateway.getAcceptanceTokens', () => {
  it('requests merchant info with the public key header and maps both contracts', async () => {
    const fetchFn = jest.fn().mockResolvedValue(response(200, merchantBody));
    const gateway = new HttpPaymentGateway(config, fetchFn);

    await expect(gateway.getAcceptanceTokens()).resolves.toEqual(
      ok({
        endUserPolicy: { token: 'tok-terms', url: 'https://x/terms.pdf' },
        personalDataAuthorization: {
          token: 'tok-data',
          url: 'https://x/data.pdf',
        },
      }),
    );
    expect(fetchFn).toHaveBeenCalledWith(
      'https://gateway.test/v1/merchants/info',
      expect.objectContaining({
        headers: expect.objectContaining({
          'x-merchant-public-key': 'pub_test_1',
        }) as unknown,
      }),
    );
  });

  it('fails on network errors', async () => {
    const gateway = new HttpPaymentGateway(
      config,
      jest.fn().mockRejectedValue(new Error('down')),
    );
    await expect(gateway.getAcceptanceTokens()).resolves.toEqual(
      err(paymentGatewayUnavailable('network error')),
    );
  });

  it('fails on HTTP errors', async () => {
    const gateway = new HttpPaymentGateway(
      config,
      jest.fn().mockResolvedValue(response(503, {})),
    );
    await expect(gateway.getAcceptanceTokens()).resolves.toEqual(
      err(paymentGatewayUnavailable('HTTP 503')),
    );
  });

  it.each([
    ['missing data', {}],
    [
      'missing personal data contract',
      {
        data: { presigned_acceptance: merchantBody.data.presigned_acceptance },
      },
    ],
  ])('fails when the response has %s', async (_case, body) => {
    const gateway = new HttpPaymentGateway(
      config,
      jest.fn().mockResolvedValue(response(200, body)),
    );
    await expect(gateway.getAcceptanceTokens()).resolves.toEqual(
      err(paymentGatewayUnavailable('incomplete acceptance tokens')),
    );
  });

  it('fails when the body is not JSON', async () => {
    const gateway = new HttpPaymentGateway(
      config,
      jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: () => Promise.reject(new Error('html')),
      }),
    );
    await expect(gateway.getAcceptanceTokens()).resolves.toEqual(
      err(paymentGatewayUnavailable('incomplete acceptance tokens')),
    );
  });
});

describe('HttpPaymentGateway.getCardEncryptionKey', () => {
  const pem = '-----BEGIN PUBLIC KEY----- MIIB -----END PUBLIC KEY-----';

  it('fetches the key with the public key as bearer and caches it', async () => {
    let now = 0;
    const fetchFn = jest
      .fn()
      .mockResolvedValue(response(200, { data: { publicKey: pem } }));
    const gateway = new HttpPaymentGateway(config, fetchFn, () => now);

    await expect(gateway.getCardEncryptionKey()).resolves.toEqual(ok(pem));
    expect(fetchFn).toHaveBeenCalledWith(
      'https://gateway.test/v1/tokens/keys/tokenization',
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer pub_test_1',
        }) as unknown,
      }),
    );
    now = 5 * 60 * 60 * 1000;
    await gateway.getCardEncryptionKey();
    expect(fetchFn).toHaveBeenCalledTimes(1);
    now = 7 * 60 * 60 * 1000;
    await gateway.getCardEncryptionKey();
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it('fails on network errors', async () => {
    const gateway = new HttpPaymentGateway(
      config,
      jest.fn().mockRejectedValue(new Error('x')),
    );
    await expect(gateway.getCardEncryptionKey()).resolves.toEqual(
      err(paymentGatewayUnavailable('network error')),
    );
  });

  it('fails on HTTP errors', async () => {
    const gateway = new HttpPaymentGateway(
      config,
      jest.fn().mockResolvedValue(response(401, {})),
    );
    await expect(gateway.getCardEncryptionKey()).resolves.toEqual(
      err(paymentGatewayUnavailable('HTTP 401')),
    );
  });

  it.each([
    ['no key', { data: {} }],
    ['a non PEM value', { data: { publicKey: 'abc' } }],
  ])('rejects a response with %s', async (_case, body) => {
    const gateway = new HttpPaymentGateway(
      config,
      jest.fn().mockResolvedValue(response(200, body)),
    );
    await expect(gateway.getCardEncryptionKey()).resolves.toEqual(
      err(paymentGatewayUnavailable('invalid card encryption key')),
    );
  });

  it('rejects a body that is not JSON', async () => {
    const gateway = new HttpPaymentGateway(
      config,
      jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: () => Promise.reject(new Error('x')),
      }),
    );
    await expect(gateway.getCardEncryptionKey()).resolves.toEqual(
      err(paymentGatewayUnavailable('invalid card encryption key')),
    );
  });
});

describe('integritySignature', () => {
  it('matches the example published in the provider documentation', () => {
    expect(
      integritySignature(
        'sk8-438k4-xmxm392-sn2m',
        2490000,
        'COP',
        'prod_integrity_Z5mMke9x0k8gpErbDqwrJXMqsI6SFli6',
      ),
    ).toBe('37c8407747e595535433ef8f6a811d853cd943046624a0ec04662b17bbf33bf5');
  });
});

describe('HttpPaymentGateway.chargeCard', () => {
  const request = {
    reference: 'FP-REF-1',
    amountInCents: 40290000,
    currency: 'COP',
    customerEmail: 'dewin@example.com',
    customerFullName: 'Dewin Rojas',
    customerPhone: '3001234567',
    cardToken: 'tok_test_1',
    installments: 1,
    acceptanceToken: 'acc-1',
    personalDataToken: 'pd-1',
    ip: '190.1.2.3',
  };

  it('posts a signed card charge with the private key', async () => {
    const fetchFn = jest.fn().mockResolvedValue(
      response(201, {
        data: { id: '1-2-3', status: 'PENDING', status_message: null },
      }),
    );
    const gateway = new HttpPaymentGateway(config, fetchFn);

    await expect(gateway.chargeCard(request)).resolves.toEqual(
      ok({ id: '1-2-3', status: 'PENDING', statusMessage: null }),
    );
    const [url, init] = fetchFn.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://gateway.test/v1/transactions');
    expect(init.headers).toMatchObject({ Authorization: 'Bearer prv_test_1' });
    expect(JSON.parse(init.body as string)).toEqual({
      acceptance_token: 'acc-1',
      accept_personal_auth: 'pd-1',
      amount_in_cents: 40290000,
      currency: 'COP',
      customer_email: 'dewin@example.com',
      reference: 'FP-REF-1',
      signature: integritySignature(
        'FP-REF-1',
        40290000,
        'COP',
        'integrity_test_1',
      ),
      payment_method: { type: 'CARD', token: 'tok_test_1', installments: 1 },
      customer_data: { full_name: 'Dewin Rojas', phone_number: '3001234567' },
      ip: '190.1.2.3',
    });
  });

  it('omits the ip when unknown', async () => {
    const fetchFn = jest
      .fn()
      .mockResolvedValue(
        response(201, { data: { id: '1', status: 'PENDING' } }),
      );
    await new HttpPaymentGateway(config, fetchFn).chargeCard({
      ...request,
      ip: null,
    });
    const [, init] = fetchFn.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(init.body as string)).not.toHaveProperty('ip');
  });

  it('maps a 4xx answer to PAYMENT_REJECTED with the provider messages', async () => {
    const fetchFn = jest.fn().mockResolvedValue(
      response(422, {
        error: {
          type: 'INPUT_VALIDATION_ERROR',
          messages: { signature: ['La firma es inválida'] },
        },
      }),
    );
    await expect(
      new HttpPaymentGateway(config, fetchFn).chargeCard(request),
    ).resolves.toEqual(err(paymentRejected('signature: La firma es inválida')));
  });

  it.each([
    [{ error: { reason: 'Token expired' } }, 'Token expired'],
    [{ error: { type: 'NOT_FOUND_ERROR' } }, 'NOT_FOUND_ERROR'],
    [{}, 'HTTP 401'],
  ])('describes rejections from %p', async (body, reason) => {
    const fetchFn = jest.fn().mockResolvedValue(response(401, body));
    await expect(
      new HttpPaymentGateway(config, fetchFn).chargeCard(request),
    ).resolves.toEqual(err(paymentRejected(reason)));
  });

  it('maps network errors and 5xx to UNAVAILABLE (outcome unknown)', async () => {
    const down = new HttpPaymentGateway(
      config,
      jest.fn().mockRejectedValue(new Error('x')),
    );
    await expect(down.chargeCard(request)).resolves.toEqual(
      err(paymentGatewayUnavailable('network error')),
    );
    const failing = new HttpPaymentGateway(
      config,
      jest.fn().mockResolvedValue(response(502, {})),
    );
    await expect(failing.chargeCard(request)).resolves.toEqual(
      err(paymentGatewayUnavailable('HTTP 502')),
    );
  });

  it('rejects unexpected success bodies', async () => {
    const odd = new HttpPaymentGateway(
      config,
      jest
        .fn()
        .mockResolvedValue(
          response(201, { data: { id: '1', status: 'WEIRD' } }),
        ),
    );
    await expect(odd.chargeCard(request)).resolves.toEqual(
      err(paymentGatewayUnavailable('unexpected response')),
    );
  });
});

describe('HttpPaymentGateway.getTransaction', () => {
  it('reads the transaction status with the private key', async () => {
    const fetchFn = jest.fn().mockResolvedValue(
      response(200, {
        data: { id: '1-2-3', status: 'APPROVED', status_message: 'Aprobada' },
      }),
    );
    await expect(
      new HttpPaymentGateway(config, fetchFn).getTransaction('1-2-3'),
    ).resolves.toEqual(
      ok({ id: '1-2-3', status: 'APPROVED', statusMessage: 'Aprobada' }),
    );
    expect(fetchFn).toHaveBeenCalledWith(
      'https://gateway.test/v1/transactions/1-2-3',
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer prv_test_1',
        }) as unknown,
      }),
    );
  });

  it('fails on network errors, HTTP errors and malformed bodies', async () => {
    const cases: [jest.Mock, string][] = [
      [jest.fn().mockRejectedValue(new Error('x')), 'network error'],
      [jest.fn().mockResolvedValue(response(404, {})), 'HTTP 404'],
      [
        jest.fn().mockResolvedValue({
          ok: true,
          status: 200,
          json: () => Promise.reject(new Error('html')),
        }),
        'unexpected response',
      ],
    ];
    for (const [fetchFn, reason] of cases) {
      await expect(
        new HttpPaymentGateway(config, fetchFn).getTransaction('1'),
      ).resolves.toEqual(err(paymentGatewayUnavailable(reason)));
    }
  });
});

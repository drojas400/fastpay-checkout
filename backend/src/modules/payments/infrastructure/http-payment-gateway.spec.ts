import { ConfigService } from '@nestjs/config';
import { err, ok } from '../../../shared/domain/result';
import { paymentGatewayUnavailable } from '../domain/payment-gateway.port';
import { HttpPaymentGateway } from './http-payment-gateway';

const config = {
  getOrThrow: (key: string) =>
    ({
      PAYMENT_API_URL: 'https://gateway.test/v1',
      PAYMENT_PUBLIC_KEY: 'pub_test_1',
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

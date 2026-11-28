import { err, ok } from '../../../../shared/domain/result';
import { paymentGatewayUnavailable } from '../../../payments/domain/payment-gateway.port';
import { GetCheckoutConfigUseCase } from '../../application/get-checkout-config.use-case';
import { CheckoutController } from './checkout.controller';

const config = {
  fees: {
    baseFeeInCents: 300000,
    deliveryFeeInCents: 1000000,
    currency: 'COP',
  },
  acceptance: {
    endUserPolicy: { token: 't1', url: 'https://x/1.pdf' },
    personalDataAuthorization: { token: 't2', url: 'https://x/2.pdf' },
  },
  payment: {
    apiUrl: 'https://g.test/v1',
    publicKey: 'pub_test',
    cardEncryptionKey: 'pem',
  },
  exchangeRate: null,
};

describe('CheckoutController', () => {
  const execute = jest.fn();
  const controller = new CheckoutController({
    execute,
  } as unknown as GetCheckoutConfigUseCase);

  it('returns the checkout configuration', async () => {
    execute.mockResolvedValue(ok(config));
    await expect(controller.config()).resolves.toEqual(config);
  });

  it('includes the exchange rate when available', async () => {
    const rate = {
      copPerUsd: 3498.46,
      validFrom: 'a',
      validUntil: 'b',
      source: 's',
    };
    execute.mockResolvedValue(ok({ ...config, exchangeRate: rate }));
    await expect(controller.config()).resolves.toMatchObject({
      exchangeRate: rate,
    });
  });

  it('answers 503 when the payment gateway is down', async () => {
    execute.mockResolvedValue(err(paymentGatewayUnavailable('HTTP 503')));
    await expect(controller.config()).rejects.toMatchObject({
      status: 503,
      response: { code: 'PAYMENT_GATEWAY_UNAVAILABLE' },
    });
  });
});

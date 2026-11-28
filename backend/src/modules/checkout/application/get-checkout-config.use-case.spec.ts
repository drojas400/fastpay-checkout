import { err, ok } from '../../../shared/domain/result';
import {
  paymentGatewayUnavailable,
  PaymentGateway,
} from '../../payments/domain/payment-gateway.port';
import { ExchangeRateProvider } from '../domain/exchange-rate.port';
import { GetCheckoutConfigUseCase } from './get-checkout-config.use-case';

const settings = {
  fees: {
    baseFeeInCents: 300000,
    deliveryFeeInCents: 1000000,
    currency: 'COP',
  },
  paymentApiUrl: 'https://gateway.test/v1',
  paymentPublicKey: 'pub_test',
};
const pem = '-----BEGIN PUBLIC KEY----- x -----END PUBLIC KEY-----';
const tokens = {
  endUserPolicy: { token: 't1', url: 'https://x/1.pdf' },
  personalDataAuthorization: { token: 't2', url: 'https://x/2.pdf' },
};
const rate = {
  copPerUsd: 3498.46,
  validFrom: '2026-11-28',
  validUntil: '2026-11-30',
  source: 'TRM',
};

const build = (
  tokensResult: unknown,
  rateResult: unknown,
  keyResult: unknown = ok(pem),
) =>
  new GetCheckoutConfigUseCase(
    settings,
    {
      getAcceptanceTokens: () => Promise.resolve(tokensResult),
      getCardEncryptionKey: () => Promise.resolve(keyResult),
    } as PaymentGateway,
    { getUsdRate: () => Promise.resolve(rateResult) } as ExchangeRateProvider,
  );

describe('GetCheckoutConfigUseCase', () => {
  it('combines fees, acceptance tokens, payment client settings and exchange rate', async () => {
    await expect(build(ok(tokens), ok(rate)).execute()).resolves.toEqual(
      ok({
        fees: settings.fees,
        acceptance: tokens,
        payment: {
          apiUrl: 'https://gateway.test/v1',
          publicKey: 'pub_test',
          cardEncryptionKey: pem,
        },
        exchangeRate: rate,
      }),
    );
  });

  it('degrades gracefully when the exchange rate is unavailable', async () => {
    const result = await build(
      ok(tokens),
      err({ code: 'EXCHANGE_RATE_UNAVAILABLE' }),
    ).execute();
    expect(result).toEqual(ok(expect.objectContaining({ exchangeRate: null })));
  });

  it('fails when the payment gateway cannot provide acceptance tokens', async () => {
    const failure = paymentGatewayUnavailable('HTTP 503');
    await expect(build(err(failure), ok(rate)).execute()).resolves.toEqual(
      err(failure),
    );
  });

  it('fails when the card encryption key is unavailable', async () => {
    const failure = paymentGatewayUnavailable('invalid card encryption key');
    await expect(
      build(ok(tokens), ok(rate), err(failure)).execute(),
    ).resolves.toEqual(err(failure));
  });
});

import { Inject, Injectable } from '@nestjs/common';
import { bind, map, Result } from '../../../shared/domain/result';
import {
  PAYMENT_GATEWAY,
  type PaymentGateway,
  PaymentGatewayUnavailable,
} from '../../payments/domain/payment-gateway.port';
import {
  CHECKOUT_SETTINGS,
  CheckoutConfig,
  type CheckoutSettings,
} from '../domain/checkout-config';
import {
  EXCHANGE_RATE_PROVIDER,
  type ExchangeRateProvider,
} from '../domain/exchange-rate.port';

@Injectable()
export class GetCheckoutConfigUseCase {
  constructor(
    @Inject(CHECKOUT_SETTINGS) private readonly settings: CheckoutSettings,
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway,
    @Inject(EXCHANGE_RATE_PROVIDER)
    private readonly rates: ExchangeRateProvider,
  ) {}

  /**
   * Acceptance tokens and the card encryption key are mandatory (no payment
   * without them); the exchange
   * rate is a nice-to-have, so its failure degrades to `null` instead of failing.
   */
  async execute(): Promise<Result<CheckoutConfig, PaymentGatewayUnavailable>> {
    const [acceptance, encryptionKey, rate] = await Promise.all([
      this.gateway.getAcceptanceTokens(),
      this.gateway.getCardEncryptionKey(),
      this.rates.getUsdRate(),
    ]);
    return bind(acceptance, (tokens) =>
      map(encryptionKey, (cardEncryptionKey) => ({
        fees: this.settings.fees,
        acceptance: tokens,
        payment: {
          apiUrl: this.settings.paymentApiUrl,
          publicKey: this.settings.paymentPublicKey,
          cardEncryptionKey,
        },
        exchangeRate: rate.ok ? rate.value : null,
      })),
    );
  }
}

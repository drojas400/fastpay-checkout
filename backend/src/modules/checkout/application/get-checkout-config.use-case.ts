import { Inject, Injectable } from '@nestjs/common';
import { map, Result } from '../../../shared/domain/result';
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
   * Acceptance tokens are mandatory (no payment without them); the exchange
   * rate is a nice-to-have, so its failure degrades to `null` instead of failing.
   */
  async execute(): Promise<Result<CheckoutConfig, PaymentGatewayUnavailable>> {
    const [acceptance, rate] = await Promise.all([
      this.gateway.getAcceptanceTokens(),
      this.rates.getUsdRate(),
    ]);
    return map(acceptance, (tokens) => ({
      fees: this.settings.fees,
      acceptance: tokens,
      paymentPublicKey: this.settings.paymentPublicKey,
      exchangeRate: rate.ok ? rate.value : null,
    }));
  }
}

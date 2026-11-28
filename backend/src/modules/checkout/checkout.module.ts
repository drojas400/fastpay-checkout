import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PaymentsModule } from '../payments/payments.module';
import { GetCheckoutConfigUseCase } from './application/get-checkout-config.use-case';
import { CHECKOUT_SETTINGS, CheckoutSettings } from './domain/checkout-config';
import { EXCHANGE_RATE_PROVIDER } from './domain/exchange-rate.port';
import { TrmExchangeRateProvider } from './infrastructure/exchange-rate/trm-exchange-rate.provider';
import { CheckoutController } from './infrastructure/http/checkout.controller';

@Module({
  imports: [PaymentsModule],
  controllers: [CheckoutController],
  providers: [
    GetCheckoutConfigUseCase,
    {
      provide: CHECKOUT_SETTINGS,
      inject: [ConfigService],
      useFactory: (config: ConfigService): CheckoutSettings => ({
        fees: {
          baseFeeInCents: config.getOrThrow<number>('BASE_FEE_IN_CENTS'),
          deliveryFeeInCents: config.getOrThrow<number>(
            'DELIVERY_FEE_IN_CENTS',
          ),
          currency: 'COP',
        },
        paymentApiUrl: config.getOrThrow<string>('PAYMENT_API_URL'),
        paymentPublicKey: config.getOrThrow<string>('PAYMENT_PUBLIC_KEY'),
      }),
    },
    {
      provide: EXCHANGE_RATE_PROVIDER,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        new TrmExchangeRateProvider(
          config.get<string>('TRM_API_URL') || undefined,
        ),
    },
  ],
  exports: [CHECKOUT_SETTINGS],
})
export class CheckoutModule {}

import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PAYMENT_GATEWAY } from './domain/payment-gateway.port';
import { HttpPaymentGateway } from './infrastructure/http-payment-gateway';

@Module({
  providers: [
    {
      provide: PAYMENT_GATEWAY,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => new HttpPaymentGateway(config),
    },
  ],
  exports: [PAYMENT_GATEWAY],
})
export class PaymentsModule {}

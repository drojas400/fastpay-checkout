import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CheckoutConfig } from '../../domain/checkout-config';

class FeesResponse {
  @ApiProperty({ example: 300000 }) baseFeeInCents!: number;
  @ApiProperty({ example: 1000000 }) deliveryFeeInCents!: number;
  @ApiProperty({ example: 'COP' }) currency!: string;
}

class ContractResponse {
  @ApiProperty() token!: string;
  @ApiProperty({ description: 'PDF the customer must read and accept' })
  url!: string;
}

class AcceptanceResponse {
  @ApiProperty({ type: ContractResponse }) endUserPolicy!: ContractResponse;
  @ApiProperty({ type: ContractResponse })
  personalDataAuthorization!: ContractResponse;
}

class ExchangeRateResponse {
  @ApiProperty({ example: 3498.46 }) copPerUsd!: number;
  @ApiProperty({ example: '2026-11-28' }) validFrom!: string;
  @ApiProperty({ example: '2026-11-30' }) validUntil!: string;
  @ApiProperty() source!: string;
}

class PaymentClientResponse {
  @ApiProperty({
    description:
      'Payment provider API used by the browser to tokenize the card',
  })
  apiUrl!: string;
  @ApiProperty({ description: 'Public key of the merchant' })
  publicKey!: string;
  @ApiProperty({
    description: 'RSA public key (PEM) to encrypt the card as JWE',
  })
  cardEncryptionKey!: string;
}

export class CheckoutConfigResponse {
  @ApiProperty({ type: FeesResponse }) fees!: FeesResponse;
  @ApiProperty({ type: AcceptanceResponse }) acceptance!: AcceptanceResponse;
  @ApiProperty({ type: PaymentClientResponse })
  payment!: PaymentClientResponse;
  @ApiPropertyOptional({
    type: ExchangeRateResponse,
    nullable: true,
    description: 'USD reference only; charges are in COP',
  })
  exchangeRate!: ExchangeRateResponse | null;

  static fromDomain(config: CheckoutConfig): CheckoutConfigResponse {
    return {
      fees: { ...config.fees },
      acceptance: {
        endUserPolicy: { ...config.acceptance.endUserPolicy },
        personalDataAuthorization: {
          ...config.acceptance.personalDataAuthorization,
        },
      },
      payment: { ...config.payment },
      exchangeRate: config.exchangeRate ? { ...config.exchangeRate } : null,
    };
  }
}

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

export class CheckoutConfigResponse {
  @ApiProperty({ type: FeesResponse }) fees!: FeesResponse;
  @ApiProperty({ type: AcceptanceResponse }) acceptance!: AcceptanceResponse;
  @ApiProperty({
    description: 'Public key used by the browser to tokenize the card',
  })
  paymentPublicKey!: string;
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
      paymentPublicKey: config.paymentPublicKey,
      exchangeRate: config.exchangeRate ? { ...config.exchangeRate } : null,
    };
  }
}

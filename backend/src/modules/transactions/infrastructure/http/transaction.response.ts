import { ApiProperty } from '@nestjs/swagger';
import { Transaction } from '../../domain/transaction';

class AmountsResponse {
  @ApiProperty({ example: 38990000 }) productInCents!: number;
  @ApiProperty({ example: 300000 }) baseFeeInCents!: number;
  @ApiProperty({ example: 1000000 }) deliveryFeeInCents!: number;
  @ApiProperty({ example: 40290000 }) totalInCents!: number;
}

export class TransactionResponse {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ example: 'FP-MIJ2K3-1A2B3C4D5E' }) reference!: string;
  @ApiProperty({ enum: ['PENDING', 'APPROVED', 'DECLINED', 'VOIDED', 'ERROR'] })
  status!: string;
  @ApiProperty({ nullable: true, type: String }) statusMessage!: string | null;
  @ApiProperty({ format: 'uuid' }) productId!: string;
  @ApiProperty({ format: 'uuid' }) customerId!: string;
  @ApiProperty({ format: 'uuid' }) deliveryId!: string;
  @ApiProperty({ example: 1 }) quantity!: number;
  @ApiProperty({ example: 38990000 }) unitPriceInCents!: number;
  @ApiProperty({ type: AmountsResponse }) amounts!: AmountsResponse;
  @ApiProperty({ example: 'COP' }) currency!: string;
  @ApiProperty({
    nullable: true,
    type: String,
    description: 'Id at the payment provider',
  })
  providerTransactionId!: string | null;
  @ApiProperty() createdAt!: string;
  @ApiProperty({ nullable: true, type: String }) finalizedAt!: string | null;

  static fromDomain(t: Transaction): TransactionResponse {
    return {
      id: t.id,
      reference: t.reference,
      status: t.status,
      statusMessage: t.statusMessage,
      productId: t.productId,
      customerId: t.customerId,
      deliveryId: t.deliveryId,
      quantity: t.quantity,
      unitPriceInCents: t.unitPriceInCents,
      amounts: { ...t.amounts },
      currency: t.currency,
      providerTransactionId: t.providerTransactionId,
      createdAt: t.createdAt.toISOString(),
      finalizedAt: t.finalizedAt ? t.finalizedAt.toISOString() : null,
    };
  }
}

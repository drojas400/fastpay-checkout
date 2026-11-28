import { ApiProperty } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { MAX_UNITS_PER_ORDER } from '../../application/create-transaction.use-case';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

class CustomerRequest {
  @ApiProperty({ example: 'Dewin Rojas' })
  @Transform(trim)
  @IsString()
  @MinLength(5)
  @MaxLength(120)
  fullName!: string;

  @ApiProperty({ example: 'dewin@example.com' })
  @Transform(trim)
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @ApiProperty({
    example: '3001234567',
    description: 'Colombian number, 10 digits',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.replace(/[\s-]/g, '') : value,
  )
  @Matches(/^(3\d{9}|60\d{8})$/, {
    message: 'phone must be a 10-digit Colombian number',
  })
  phone!: string;
}

class DeliveryRequest {
  @ApiProperty({ example: 'Calle 123 # 45-67' })
  @Transform(trim)
  @IsString()
  @MinLength(6)
  @MaxLength(200)
  address!: string;

  @ApiProperty({ example: 'Bogotá' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  city!: string;

  @ApiProperty({ example: 'Cundinamarca' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  region!: string;
}

class PaymentRequest {
  @ApiProperty({
    description:
      'Card token created by the browser with the provider (never the card number)',
  })
  @IsString()
  @Matches(/^tok_[A-Za-z0-9_]+$/, { message: 'cardToken must be a card token' })
  @MaxLength(100)
  cardToken!: string;

  @ApiProperty({ example: 1, minimum: 1, maximum: 36 })
  @IsInt()
  @Min(1)
  @Max(36)
  installments!: number;

  @ApiProperty({ description: 'presigned acceptance token (end user policy)' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  acceptanceToken!: string;

  @ApiProperty({
    description: 'presigned acceptance token (personal data authorization)',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  personalDataToken!: string;
}

export class CreateTransactionRequest {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  productId!: string;

  @ApiProperty({ example: 1, minimum: 1, maximum: MAX_UNITS_PER_ORDER })
  @IsInt()
  @Min(1)
  @Max(MAX_UNITS_PER_ORDER)
  quantity!: number;

  @ApiProperty({ type: CustomerRequest })
  @ValidateNested()
  @Type(() => CustomerRequest)
  customer!: CustomerRequest;

  @ApiProperty({ type: DeliveryRequest })
  @ValidateNested()
  @Type(() => DeliveryRequest)
  delivery!: DeliveryRequest;

  @ApiProperty({ type: PaymentRequest })
  @ValidateNested()
  @Type(() => PaymentRequest)
  payment!: PaymentRequest;
}

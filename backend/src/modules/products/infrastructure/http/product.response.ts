import { ApiProperty } from '@nestjs/swagger';
import { Product } from '../../domain/product';

class LocalizedTextResponse {
  @ApiProperty({ example: 'Taladro percutor inalámbrico 20V' })
  es!: string;

  @ApiProperty({ example: 'Cordless Hammer Drill 20V' })
  en!: string;
}

class ProductImagesResponse {
  @ApiProperty({ example: '/images/products/hammer-drill-400.webp' })
  small!: string;

  @ApiProperty({ example: '/images/products/hammer-drill-800.webp' })
  large!: string;
}

export class ProductResponse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: LocalizedTextResponse })
  name!: LocalizedTextResponse;

  @ApiProperty({ type: LocalizedTextResponse })
  description!: LocalizedTextResponse;

  @ApiProperty({ example: 38990000, description: 'Unit price in cents' })
  priceInCents!: number;

  @ApiProperty({ example: 'COP' })
  currency!: string;

  @ApiProperty({ example: 10 })
  stock!: number;

  @ApiProperty({ type: ProductImagesResponse })
  images!: ProductImagesResponse;

  static fromDomain(product: Product): ProductResponse {
    const base = `/images/products/${product.imageKey}`;
    return {
      id: product.id,
      name: { ...product.name },
      description: { ...product.description },
      priceInCents: product.priceInCents,
      currency: product.currency,
      stock: product.stock,
      images: { small: `${base}-400.webp`, large: `${base}-800.webp` },
    };
  }
}

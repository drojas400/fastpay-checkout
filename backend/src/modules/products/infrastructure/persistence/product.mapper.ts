import { Product } from '../../domain/product';
import { ProductOrmEntity } from './product.orm-entity';

export const toDomainProduct = (row: ProductOrmEntity): Product => ({
  id: row.id,
  name: { es: row.nameEs, en: row.nameEn },
  description: { es: row.descriptionEs, en: row.descriptionEn },
  priceInCents: row.priceInCents,
  currency: row.currency,
  stock: row.stock,
  imageKey: row.imageKey,
});

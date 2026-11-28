import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Product } from '../../domain/product';
import { ProductRepository } from '../../domain/product.repository';
import { toDomainProduct } from './product.mapper';
import { ProductOrmEntity } from './product.orm-entity';

/** Adapter: implements the ProductRepository port with TypeORM + PostgreSQL. */
@Injectable()
export class TypeOrmProductRepository implements ProductRepository {
  constructor(
    @InjectRepository(ProductOrmEntity)
    private readonly repository: Repository<ProductOrmEntity>,
  ) {}

  async findAll(): Promise<Product[]> {
    const rows = await this.repository.find({
      order: { position: 'ASC', nameEn: 'ASC' },
    });
    return rows.map(toDomainProduct);
  }

  async findById(id: string): Promise<Product | null> {
    const row = await this.repository.findOne({ where: { id } });
    return row ? toDomainProduct(row) : null;
  }
}

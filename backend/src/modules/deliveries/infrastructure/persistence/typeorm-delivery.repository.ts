import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Delivery, DeliveryRepository } from '../../domain/delivery';
import { DeliveryOrmEntity } from './delivery.orm-entity';

@Injectable()
export class TypeOrmDeliveryRepository implements DeliveryRepository {
  constructor(
    @InjectRepository(DeliveryOrmEntity)
    private readonly repository: Repository<DeliveryOrmEntity>,
  ) {}

  async findById(id: string): Promise<Delivery | null> {
    const row = await this.repository.findOne({ where: { id } });
    if (!row) return null;
    return {
      id: row.id,
      transactionId: row.transactionId,
      productId: row.productId,
      quantity: row.quantity,
      recipientName: row.recipientName,
      address: row.address,
      city: row.city,
      region: row.region,
      status: row.status,
      updatedAt: row.updatedAt,
    };
  }
}

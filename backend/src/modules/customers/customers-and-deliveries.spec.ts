import { Repository } from 'typeorm';
import { DeliveriesController } from '../deliveries/infrastructure/http/deliveries.controller';
import { DeliveryOrmEntity } from '../deliveries/infrastructure/persistence/delivery.orm-entity';
import { TypeOrmDeliveryRepository } from '../deliveries/infrastructure/persistence/typeorm-delivery.repository';
import { CustomersController } from './infrastructure/http/customers.controller';
import { CustomerOrmEntity } from './infrastructure/persistence/customer.orm-entity';
import { TypeOrmCustomerRepository } from './infrastructure/persistence/typeorm-customer.repository';

const repo = <T extends object>(row: T | null) =>
  ({ findOne: jest.fn().mockResolvedValue(row) }) as unknown as Repository<T>;

describe('CustomersController', () => {
  const row = {
    id: 'c1',
    fullName: 'Dewin Rojas',
    email: 'dewin.rojas@example.com',
    phone: '3001234567',
  } as CustomerOrmEntity;

  it('returns the customer with masked personal data', async () => {
    const controller = new CustomersController(
      new TypeOrmCustomerRepository(repo(row)),
    );
    await expect(controller.findOne('c1')).resolves.toEqual({
      id: 'c1',
      fullName: 'Dewin Rojas',
      email: 'd***s@example.com',
      phone: '******4567',
    });
  });

  it('answers 404 CUSTOMER_NOT_FOUND', async () => {
    const controller = new CustomersController(
      new TypeOrmCustomerRepository(repo<CustomerOrmEntity>(null)),
    );
    await expect(controller.findOne('c9')).rejects.toMatchObject({
      status: 404,
      response: { code: 'CUSTOMER_NOT_FOUND' },
    });
  });
});

describe('DeliveriesController', () => {
  const updatedAt = new Date('2026-11-28T18:00:00.000Z');
  const row = {
    id: 'd1',
    transactionId: 't1',
    customerId: 'c1',
    productId: 'p1',
    quantity: 2,
    recipientName: 'Dewin Rojas',
    phone: '3001234567',
    address: 'Calle 123',
    city: 'Bogotá',
    region: 'Cundinamarca',
    status: 'ASSIGNED',
    createdAt: updatedAt,
    updatedAt,
  } as DeliveryOrmEntity;

  it('returns the delivery status without contact data', async () => {
    const controller = new DeliveriesController(
      new TypeOrmDeliveryRepository(repo(row)),
    );
    const response = await controller.findOne('d1');
    expect(response).toEqual({
      id: 'd1',
      transactionId: 't1',
      productId: 'p1',
      quantity: 2,
      recipientName: 'Dewin Rojas',
      address: 'Calle 123',
      city: 'Bogotá',
      region: 'Cundinamarca',
      status: 'ASSIGNED',
      updatedAt: '2026-11-28T18:00:00.000Z',
    });
  });

  it('answers 404 DELIVERY_NOT_FOUND', async () => {
    const controller = new DeliveriesController(
      new TypeOrmDeliveryRepository(repo<DeliveryOrmEntity>(null)),
    );
    await expect(controller.findOne('d9')).rejects.toMatchObject({
      status: 404,
      response: { code: 'DELIVERY_NOT_FOUND' },
    });
  });
});

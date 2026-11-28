import { Repository } from 'typeorm';
import { ProductOrmEntity } from './product.orm-entity';
import { TypeOrmProductRepository } from './typeorm-product.repository';

const row: ProductOrmEntity = {
  id: 'p1',
  nameEs: 'Taladro',
  nameEn: 'Drill',
  descriptionEs: 'Desc',
  descriptionEn: 'Desc EN',
  priceInCents: 38990000,
  currency: 'COP',
  stock: 10,
  imageKey: 'hammer-drill',
  position: 1,
  createdAt: new Date(),
};

const domain = {
  id: 'p1',
  name: { es: 'Taladro', en: 'Drill' },
  description: { es: 'Desc', en: 'Desc EN' },
  priceInCents: 38990000,
  currency: 'COP',
  stock: 10,
  imageKey: 'hammer-drill',
};

describe('TypeOrmProductRepository', () => {
  const find = jest.fn();
  const findOne = jest.fn();
  const repository = new TypeOrmProductRepository({
    find,
    findOne,
  } as unknown as Repository<ProductOrmEntity>);

  beforeEach(() => jest.resetAllMocks());

  it('lists products in catalog order mapped to the domain', async () => {
    find.mockResolvedValue([row]);
    await expect(repository.findAll()).resolves.toEqual([domain]);
    expect(find).toHaveBeenCalledWith({
      order: { position: 'ASC', nameEn: 'ASC' },
    });
  });

  it('finds one product by id', async () => {
    findOne.mockResolvedValue(row);
    await expect(repository.findById('p1')).resolves.toEqual(domain);
    expect(findOne).toHaveBeenCalledWith({ where: { id: 'p1' } });
  });

  it('returns null when the product does not exist', async () => {
    findOne.mockResolvedValue(null);
    await expect(repository.findById('nope')).resolves.toBeNull();
  });
});

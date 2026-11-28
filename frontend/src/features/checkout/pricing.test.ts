import { drill } from '../products/testData';
import { priceBreakdown, toUsdReference } from './pricing';
import { config } from './testData';

describe('pricing', () => {
  it('adds product amount, base fee and delivery fee', () => {
    expect(priceBreakdown(drill, 2, config.fees)).toEqual({
      productAmountInCents: 77980000,
      baseFeeInCents: 300000,
      deliveryFeeInCents: 1000000,
      totalInCents: 79280000,
    });
  });

  it('converts to a USD reference with 2 decimals', () => {
    expect(toUsdReference(38990000, config.exchangeRate)).toBe(111.45);
    expect(toUsdReference(38990000, null)).toBeNull();
  });
});

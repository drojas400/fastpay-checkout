import { computeAmounts, generateReference, isFinal } from './transaction';
import {
  invalidQuantity,
  outOfStock,
  transactionNotFound,
} from './transaction.errors';

describe('Transaction domain', () => {
  it('computes amounts on the server', () => {
    expect(
      computeAmounts(38990000, 2, {
        baseFeeInCents: 300000,
        deliveryFeeInCents: 1000000,
      }),
    ).toEqual({
      productInCents: 77980000,
      baseFeeInCents: 300000,
      deliveryFeeInCents: 1000000,
      totalInCents: 79280000,
    });
  });

  it('knows which statuses are final', () => {
    expect(isFinal('PENDING')).toBe(false);
    expect(
      ['APPROVED', 'DECLINED', 'VOIDED', 'ERROR'].every((s) =>
        isFinal(s as never),
      ),
    ).toBe(true);
  });

  it('generates prefixed unique references', () => {
    expect(generateReference(1_700_000_000_000, () => 'ABC123')).toBe(
      'FP-LOYW3V28-ABC123',
    );
    const a = generateReference();
    const b = generateReference();
    expect(a).toMatch(/^FP-[0-9A-Z]+-[0-9A-F]{10}$/);
    expect(a).not.toBe(b);
  });

  it('builds descriptive errors with stable codes', () => {
    expect(outOfStock(2)).toMatchObject({ code: 'OUT_OF_STOCK', available: 2 });
    expect(invalidQuantity(10).code).toBe('INVALID_QUANTITY');
    expect(transactionNotFound('t1').code).toBe('TRANSACTION_NOT_FOUND');
  });
});

import {
  detectBrand,
  formatCardNumber,
  formatExpiry,
  isValidLuhn,
  parseExpiry,
  validateCard,
} from './card';

const now = new Date(2026, 10, 28); // 28 Nov 2026
const valid = { number: '4242 4242 4242 4242', holder: 'Dewin Rojas', expiry: '12/29', cvc: '123' };

describe('card utilities', () => {
  it.each([
    ['4242424242424242', 'VISA'],
    ['4111 1111', 'VISA'],
    ['5555555555554444', 'MASTERCARD'],
    ['5105', 'MASTERCARD'],
    ['2221000000000009', 'MASTERCARD'],
    ['2720', 'MASTERCARD'],
    ['378282246310005', null],
    ['6011', null],
    ['', null],
  ])('detectBrand(%p) -> %p', (number, brand) => {
    expect(detectBrand(number)).toBe(brand);
  });

  it.each([
    ['4242424242424242', true],
    ['4111 1111 1111 1111', true],
    ['5555555555554444', true],
    ['4242424242424241', false],
    ['1234', false],
  ])('isValidLuhn(%p) -> %p', (number, expected) => {
    expect(isValidLuhn(number)).toBe(expected);
  });

  it('formats the card number in groups of four', () => {
    expect(formatCardNumber('4242abc424242424242')).toBe('4242 4242 4242 4242');
  });

  it('formats and parses the expiry date', () => {
    expect(formatExpiry('1')).toBe('1');
    expect(formatExpiry('122')).toBe('12/2');
    expect(formatExpiry('12/299')).toBe('12/29');
    expect(parseExpiry('12/29')).toEqual({ month: '12', year: '29' });
    expect(parseExpiry('13/29')).toBeNull();
    expect(parseExpiry('1229')).toBeNull();
  });
});

describe('validateCard', () => {
  it('accepts a valid card', () => {
    expect(validateCard(valid, now)).toEqual({});
  });

  it('reports missing fields', () => {
    expect(validateCard({ number: '', holder: ' ', expiry: '', cvc: '' }, now)).toEqual({
      number: 'required',
      holder: 'required',
      expiry: 'required',
      cvc: 'required',
    });
  });

  it('reports invalid values', () => {
    expect(
      validateCard({ number: '4242 4242 4242 4241', holder: 'Ab', expiry: '13/29', cvc: '12' }, now),
    ).toEqual({ number: 'invalid', holder: 'invalid', expiry: 'invalid', cvc: 'invalid' });
    expect(validateCard({ ...valid, holder: 'Dewin R0jas' }, now).holder).toBe('invalid');
  });

  it('accepts a card expiring this month and rejects last month', () => {
    expect(validateCard({ ...valid, expiry: '11/26' }, now).expiry).toBeUndefined();
    expect(validateCard({ ...valid, expiry: '10/26' }, now).expiry).toBe('expired');
  });
});

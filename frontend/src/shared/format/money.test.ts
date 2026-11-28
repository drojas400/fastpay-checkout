import { formatMoney, formatUsd } from './money';

const normalize = (value: string) => value.replace(/\s/g, ' '); // Intl may use non-breaking spaces

describe('formatMoney', () => {
  it('formats COP for Spanish (Colombia) with the currency code', () => {
    expect(normalize(formatMoney(38990000, 'es'))).toBe('$ 389.900 COP');
  });

  it('formats the same COP amount for English, without converting it', () => {
    expect(normalize(formatMoney(38990000, 'en'))).toBe('$389,900 COP');
  });
});

describe('formatUsd', () => {
  it('formats a USD reference with cents', () => {
    expect(formatUsd(111.45, 'en')).toBe('US$111.45');
    expect(normalize(formatUsd(1234.5, 'es'))).toBe('US$ 1.234,50');
  });
});

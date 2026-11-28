import { formatMoney } from './money';

describe('formatMoney', () => {
  it('formats COP cents for Spanish (Colombia)', () => {
    const value = formatMoney(15000000, 'es');
    expect(value).toContain('150.000');
    expect(value).toContain('$');
  });

  it('formats COP cents for English', () => {
    expect(formatMoney(15000000, 'en')).toContain('150,000');
  });
});

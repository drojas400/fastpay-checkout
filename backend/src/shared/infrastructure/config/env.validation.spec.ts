import { validateEnv } from './env.validation';

const validEnv = {
  NODE_ENV: 'test',
  PORT: '3001',
  DATABASE_URL: 'postgres://user:pass@localhost:5432/db',
  PAYMENT_API_URL: 'https://payments.example.com/v1',
  PAYMENT_PUBLIC_KEY: 'pub_test',
  PAYMENT_PRIVATE_KEY: 'prv_test',
  PAYMENT_INTEGRITY_SECRET: 'integrity_test',
  PAYMENT_EVENTS_SECRET: 'events_test',
  BASE_FEE_IN_CENTS: '300000',
  DELIVERY_FEE_IN_CENTS: '1000000',
};

describe('validateEnv', () => {
  it('accepts a complete environment and converts numbers', () => {
    const env = validateEnv(validEnv);
    expect(env.PORT).toBe(3001);
    expect(env.BASE_FEE_IN_CENTS).toBe(300000);
    expect(env.DELIVERY_FEE_IN_CENTS).toBe(1000000);
  });

  it('fails fast listing the missing variables', () => {
    const incomplete: Record<string, string> = { ...validEnv };
    delete incomplete.PAYMENT_PRIVATE_KEY;
    expect(() => validateEnv(incomplete)).toThrow(/PAYMENT_PRIVATE_KEY/);
  });

  it('rejects negative fees', () => {
    expect(() => validateEnv({ ...validEnv, BASE_FEE_IN_CENTS: '-1' })).toThrow(
      /BASE_FEE_IN_CENTS/,
    );
  });
});

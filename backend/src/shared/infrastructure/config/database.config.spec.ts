import { ConfigService } from '@nestjs/config';
import { buildTypeOrmOptions } from './database.config';

const configWith = (values: Record<string, string>) =>
  ({
    getOrThrow: (key: string) => {
      if (!(key in values)) throw new Error(`missing ${key}`);
      return values[key];
    },
    get: (key: string) => values[key],
  }) as unknown as ConfigService;

describe('buildTypeOrmOptions', () => {
  it('uses migrations and never synchronizes the schema', () => {
    const options = buildTypeOrmOptions(
      configWith({ DATABASE_URL: 'postgres://x', NODE_ENV: 'production' }),
    );
    expect(options).toMatchObject({
      type: 'postgres',
      url: 'postgres://x',
      synchronize: false,
      migrationsRun: true,
      logging: ['error'],
    });
  });

  it('logs warnings in development', () => {
    const options = buildTypeOrmOptions(
      configWith({ DATABASE_URL: 'postgres://x', NODE_ENV: 'development' }),
    );
    expect(options.logging).toEqual(['error', 'warn']);
  });
});

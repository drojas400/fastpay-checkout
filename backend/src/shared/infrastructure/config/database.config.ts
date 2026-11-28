import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';

export const buildTypeOrmOptions = (
  config: ConfigService,
): TypeOrmModuleOptions => ({
  type: 'postgres',
  url: config.getOrThrow<string>('DATABASE_URL'),
  autoLoadEntities: true,
  // Schema changes go through versioned migrations, never auto-sync.
  synchronize: false,
  migrationsRun: true,
  migrations: [__dirname + '/../persistence/migrations/*.{ts,js}'],
  logging:
    config.get<string>('NODE_ENV') === 'development'
      ? ['error', 'warn']
      : ['error'],
});

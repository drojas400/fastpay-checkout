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
  // Only compiled .js files: the build also emits .d.ts files that must not be loaded.
  migrations: [__dirname + '/../persistence/migrations/*.js'],
  logging:
    config.get<string>('NODE_ENV') === 'development'
      ? ['error', 'warn']
      : ['error'],
});

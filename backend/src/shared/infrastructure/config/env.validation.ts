import 'reflect-metadata';
import { plainToInstance, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Min,
  validateSync,
} from 'class-validator';

export class EnvironmentVariables {
  @IsIn(['development', 'test', 'production'])
  NODE_ENV: 'development' | 'test' | 'production' = 'development';

  @Type(() => Number)
  @IsInt()
  @Min(1)
  PORT = 3000;

  @IsString()
  @IsNotEmpty()
  DATABASE_URL!: string;

  /** Number of reverse proxies in front of the API (CloudFront + Nginx = 2). */
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @IsOptional()
  TRUST_PROXY_HOPS?: number;

  /** Comma separated list of allowed browser origins. */
  @IsString()
  @IsOptional()
  CORS_ORIGINS?: string;

  @IsUrl({ require_tld: false })
  PAYMENT_API_URL!: string;

  @IsString()
  @IsNotEmpty()
  PAYMENT_PUBLIC_KEY!: string;

  @IsString()
  @IsNotEmpty()
  PAYMENT_PRIVATE_KEY!: string;

  @IsString()
  @IsNotEmpty()
  PAYMENT_INTEGRITY_SECRET!: string;

  @IsString()
  @IsNotEmpty()
  PAYMENT_EVENTS_SECRET!: string;

  /** Official TRM source (datos.gov.co). Optional, has a sensible default. */
  @IsUrl({ require_tld: false })
  @IsOptional()
  TRM_API_URL?: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  BASE_FEE_IN_CENTS = 0;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  DELIVERY_FEE_IN_CENTS = 0;
}

/** Fails fast at boot when the environment is incomplete or malformed. */
export function validateEnv(config: Record<string, unknown>) {
  const validated = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: false,
  });
  const errors = validateSync(validated, { skipMissingProperties: false });
  if (errors.length > 0) {
    const details = errors
      .map(
        (e) =>
          `${e.property}: ${Object.values(e.constraints ?? {}).join(', ')}`,
      )
      .join('; ');
    throw new Error(`Invalid environment configuration -> ${details}`);
  }
  return validated;
}

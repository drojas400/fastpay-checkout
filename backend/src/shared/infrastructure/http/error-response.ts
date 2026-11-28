import {
  BadRequestException,
  HttpException,
  HttpStatus,
  ValidationError,
  ValidationPipe,
} from '@nestjs/common';
import { DomainError } from '../../domain/domain-error';

/** Every error leaving the API has the same body: statusCode, code, message. */
export interface ErrorBody {
  statusCode: number;
  code: string;
  message: string;
  details?: unknown;
}

const STATUS_BY_CODE: Record<string, HttpStatus> = {
  PRODUCT_NOT_FOUND: HttpStatus.NOT_FOUND,
  CUSTOMER_NOT_FOUND: HttpStatus.NOT_FOUND,
  DELIVERY_NOT_FOUND: HttpStatus.NOT_FOUND,
  TRANSACTION_NOT_FOUND: HttpStatus.NOT_FOUND,
  OUT_OF_STOCK: HttpStatus.CONFLICT,
  INVALID_QUANTITY: HttpStatus.UNPROCESSABLE_ENTITY,
  PAYMENT_GATEWAY_UNAVAILABLE: HttpStatus.SERVICE_UNAVAILABLE,
};

export function domainErrorToHttp(error: DomainError): HttpException {
  const statusCode = STATUS_BY_CODE[error.code] ?? HttpStatus.BAD_REQUEST;
  const body: ErrorBody = {
    statusCode,
    code: error.code,
    message: error.message,
  };
  return new HttpException(body, statusCode);
}

export function invalidIdException(): BadRequestException {
  const body: ErrorBody = {
    statusCode: HttpStatus.BAD_REQUEST,
    code: 'INVALID_ID',
    message: 'The id must be a valid UUID',
  };
  return new BadRequestException(body);
}

export function invalidIdempotencyKeyException(): BadRequestException {
  const body: ErrorBody = {
    statusCode: HttpStatus.BAD_REQUEST,
    code: 'INVALID_IDEMPOTENCY_KEY',
    message: 'The Idempotency-Key must be a UUID',
  };
  return new BadRequestException(body);
}

const flattenValidationErrors = (
  errors: ValidationError[],
  parent = '',
): string[] =>
  errors.flatMap((e) => {
    const path = parent ? `${parent}.${e.property}` : e.property;
    const own = Object.values(e.constraints ?? {}).map(
      (msg) => `${path}: ${msg}`,
    );
    return [...own, ...flattenValidationErrors(e.children ?? [], path)];
  });

export function validationException(
  errors: ValidationError[],
): BadRequestException {
  const body: ErrorBody = {
    statusCode: HttpStatus.BAD_REQUEST,
    code: 'VALIDATION_ERROR',
    message: 'The request payload is invalid',
    details: flattenValidationErrors(errors),
  };
  return new BadRequestException(body);
}

export const buildValidationPipe = () =>
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: validationException,
  });

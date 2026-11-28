import { HttpStatus, ValidationError, ValidationPipe } from '@nestjs/common';
import {
  buildValidationPipe,
  domainErrorToHttp,
  invalidIdException,
  validationException,
} from './error-response';

describe('error-response', () => {
  it('maps known domain error codes to their HTTP status', () => {
    const ex = domainErrorToHttp({
      code: 'PRODUCT_NOT_FOUND',
      message: 'nope',
    });
    expect(ex.getStatus()).toBe(HttpStatus.NOT_FOUND);
    expect(ex.getResponse()).toEqual({
      statusCode: 404,
      code: 'PRODUCT_NOT_FOUND',
      message: 'nope',
    });
  });

  it('defaults unknown domain errors to 400', () => {
    expect(
      domainErrorToHttp({ code: 'SOMETHING', message: 'x' }).getStatus(),
    ).toBe(HttpStatus.BAD_REQUEST);
  });

  it('builds the invalid id error', () => {
    expect(invalidIdException().getResponse()).toMatchObject({
      code: 'INVALID_ID',
    });
  });

  it('flattens nested validation errors', () => {
    const errors: ValidationError[] = [
      {
        property: 'customer',
        children: [
          {
            property: 'email',
            constraints: { isEmail: 'email must be an email' },
            children: [],
          },
        ],
      },
      {
        property: 'quantity',
        constraints: { min: 'quantity must not be less than 1' },
      },
    ];
    expect(validationException(errors).getResponse()).toEqual({
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'The request payload is invalid',
      details: [
        'customer.email: email must be an email',
        'quantity: quantity must not be less than 1',
      ],
    });
  });

  it('builds a strict validation pipe', () => {
    expect(buildValidationPipe()).toBeInstanceOf(ValidationPipe);
  });
});

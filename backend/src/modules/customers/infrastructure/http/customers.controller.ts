import { Controller, Get, Inject, Param, ParseUUIDPipe } from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiProperty,
  ApiTags,
} from '@nestjs/swagger';
import { maskEmail, maskPhone } from '../../../../shared/domain/masking';
import {
  domainErrorToHttp,
  invalidIdException,
} from '../../../../shared/infrastructure/http/error-response';
import {
  CUSTOMER_REPOSITORY,
  customerNotFound,
  type CustomerRepository,
} from '../../domain/customer';

export class CustomerResponse {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ example: 'Dewin Rojas' }) fullName!: string;
  @ApiProperty({
    example: 'd***s@example.com',
    description: 'Masked (personal data)',
  })
  email!: string;
  @ApiProperty({ example: '******4567', description: 'Masked (personal data)' })
  phone!: string;
}

/** Read-only, and personal data is masked: ids are unguessable but not secret. */
@ApiTags('customers')
@Controller('customers')
export class CustomersController {
  constructor(
    @Inject(CUSTOMER_REPOSITORY) private readonly customers: CustomerRepository,
  ) {}

  @Get(':id')
  @ApiOkResponse({ type: CustomerResponse })
  @ApiNotFoundResponse({ description: 'CUSTOMER_NOT_FOUND' })
  async findOne(
    @Param('id', new ParseUUIDPipe({ exceptionFactory: invalidIdException }))
    id: string,
  ): Promise<CustomerResponse> {
    const customer = await this.customers.findById(id);
    if (!customer) throw domainErrorToHttp(customerNotFound(id));
    return {
      id: customer.id,
      fullName: customer.fullName,
      email: maskEmail(customer.email),
      phone: maskPhone(customer.phone),
    };
  }
}

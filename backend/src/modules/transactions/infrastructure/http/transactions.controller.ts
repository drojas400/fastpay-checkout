import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Ip,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { match } from '../../../../shared/domain/result';
import {
  domainErrorToHttp,
  invalidIdException,
} from '../../../../shared/infrastructure/http/error-response';
import { CreateTransactionUseCase } from '../../application/create-transaction.use-case';
import { GetTransactionUseCase } from '../../application/get-transaction.use-case';
import { Transaction } from '../../domain/transaction';
import { CreateTransactionRequest } from './create-transaction.request';
import { TransactionResponse } from './transaction.response';

const toResponse = {
  ok: (transaction: Transaction) => TransactionResponse.fromDomain(transaction),
};
const fail = (e: { code: string; message: string }): never => {
  throw domainErrorToHttp(e);
};

@ApiTags('transactions')
@Controller('transactions')
export class TransactionsController {
  constructor(
    private readonly createTransaction: CreateTransactionUseCase,
    private readonly getTransaction: GetTransactionUseCase,
  ) {}

  /**
   * Creates the transaction (PENDING), reserves the stock and charges the
   * tokenized card. The response carries the status known so far; the
   * client polls GET /transactions/:id until it is final.
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiCreatedResponse({ type: TransactionResponse })
  @ApiNotFoundResponse({ description: 'PRODUCT_NOT_FOUND' })
  @ApiConflictResponse({ description: 'OUT_OF_STOCK' })
  @ApiUnprocessableEntityResponse({ description: 'INVALID_QUANTITY' })
  async create(
    @Body() body: CreateTransactionRequest,
    @Ip() ip: string,
  ): Promise<TransactionResponse> {
    const result = await this.createTransaction.execute({
      ...body,
      ip: ip || null,
    });
    return match(result, { ...toResponse, err: fail });
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({ type: TransactionResponse })
  @ApiNotFoundResponse({ description: 'TRANSACTION_NOT_FOUND' })
  async findOne(
    @Param('id', new ParseUUIDPipe({ exceptionFactory: invalidIdException }))
    id: string,
  ): Promise<TransactionResponse> {
    return match(await this.getTransaction.execute(id), {
      ...toResponse,
      err: fail,
    });
  }
}

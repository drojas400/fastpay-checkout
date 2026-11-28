import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CheckoutModule } from '../checkout/checkout.module';
import {
  PAYMENT_GATEWAY,
  PaymentGateway,
} from '../payments/domain/payment-gateway.port';
import { PaymentsModule } from '../payments/payments.module';
import { ProductsModule } from '../products/products.module';
import { CreateTransactionUseCase } from './application/create-transaction.use-case';
import { GetTransactionUseCase } from './application/get-transaction.use-case';
import {
  TRANSACTION_REPOSITORY,
  TransactionRepository,
} from './domain/transaction.repository';
import { TransactionsController } from './infrastructure/http/transactions.controller';
import { TransactionOrmEntity } from './infrastructure/persistence/transaction.orm-entity';
import { TypeOrmTransactionRepository } from './infrastructure/persistence/typeorm-transaction.repository';

@Module({
  imports: [
    TypeOrmModule.forFeature([TransactionOrmEntity]),
    ProductsModule,
    PaymentsModule,
    CheckoutModule,
  ],
  controllers: [TransactionsController],
  providers: [
    CreateTransactionUseCase,
    {
      provide: GetTransactionUseCase,
      inject: [TRANSACTION_REPOSITORY, PAYMENT_GATEWAY],
      useFactory: (
        repository: TransactionRepository,
        gateway: PaymentGateway,
      ) => new GetTransactionUseCase(repository, gateway),
    },
    { provide: TRANSACTION_REPOSITORY, useClass: TypeOrmTransactionRepository },
  ],
})
export class TransactionsModule {}

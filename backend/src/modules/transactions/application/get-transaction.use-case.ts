import { Inject, Injectable } from '@nestjs/common';
import { err, ok, Result } from '../../../shared/domain/result';
import {
  PAYMENT_GATEWAY,
  type PaymentGateway,
} from '../../payments/domain/payment-gateway.port';
import { isFinal, Transaction } from '../domain/transaction';
import {
  transactionNotFound,
  TransactionNotFound,
} from '../domain/transaction.errors';
import {
  TRANSACTION_REPOSITORY,
  type TransactionRepository,
} from '../domain/transaction.repository';

/** A charge that never reached the gateway is given up after this time. */
export const UNCONFIRMED_TIMEOUT_MS = 15 * 60 * 1000;
export const NEVER_CONFIRMED = 'The payment gateway never confirmed the charge';

/**
 * Returns the transaction, synchronizing it with the gateway while PENDING
 * (the frontend polls this endpoint until a final status arrives).
 */
@Injectable()
export class GetTransactionUseCase {
  constructor(
    @Inject(TRANSACTION_REPOSITORY)
    private readonly transactions: TransactionRepository,
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway,
    private readonly now: () => number = Date.now,
  ) {}

  async execute(id: string): Promise<Result<Transaction, TransactionNotFound>> {
    return this.sync(await this.transactions.findById(id), id);
  }

  /** Lookup used to recover a payment interrupted by a page reload. */
  async executeByIdempotencyKey(
    key: string,
  ): Promise<Result<Transaction, TransactionNotFound>> {
    return this.sync(await this.transactions.findByIdempotencyKey(key), key);
  }

  private async sync(
    transaction: Transaction | null,
    id: string,
  ): Promise<Result<Transaction, TransactionNotFound>> {
    if (!transaction) return err(transactionNotFound(id));
    if (transaction.status !== 'PENDING') return ok(transaction);
    return ok(await this.synchronize(transaction));
  }

  private async synchronize(transaction: Transaction): Promise<Transaction> {
    if (!transaction.providerTransactionId) {
      const age = this.now() - transaction.createdAt.getTime();
      return age > UNCONFIRMED_TIMEOUT_MS
        ? this.transactions.settle(transaction.id, 'ERROR', NEVER_CONFIRMED)
        : transaction;
    }
    const remote = await this.gateway.getTransaction(
      transaction.providerTransactionId,
    );
    if (!remote.ok || !isFinal(remote.value.status)) return transaction; // try again on the next poll
    return this.transactions.settle(
      transaction.id,
      remote.value.status,
      remote.value.statusMessage,
    );
  }
}

import { Result } from '../../../shared/domain/result';
import {
  Transaction,
  TransactionAmounts,
  TransactionStatus,
} from './transaction';
import { OutOfStock } from './transaction.errors';

export interface NewTransaction {
  /** Client generated key: the same key never creates (or charges) twice. */
  readonly idempotencyKey: string;
  readonly reference: string;
  readonly productId: string;
  readonly quantity: number;
  readonly unitPriceInCents: number;
  readonly amounts: TransactionAmounts;
  readonly currency: string;
  readonly customer: { fullName: string; email: string; phone: string };
  readonly delivery: { address: string; city: string; region: string };
  readonly ip: string | null;
}

/**
 * Port for transaction persistence. Every method is atomic: implementations
 * must keep stock, transaction and delivery consistent with each other.
 */
export interface TransactionRepository {
  /**
   * Upserts the customer, reserves stock (only if enough units are left),
   * and creates the PENDING transaction and its PENDING delivery.
   */
  createPending(
    input: NewTransaction,
  ): Promise<Result<Transaction, OutOfStock>>;

  /** Stores the provider id/message of a transaction that is still PENDING. */
  recordProviderResult(
    id: string,
    providerTransactionId: string,
    statusMessage: string | null,
  ): Promise<Transaction>;

  /**
   * Moves a PENDING transaction to a final status exactly once (idempotent):
   * APPROVED assigns the delivery; any other status cancels the delivery and
   * releases the reserved stock. Returns the transaction as it is afterwards.
   */
  settle(
    id: string,
    status: TransactionStatus,
    statusMessage: string | null,
  ): Promise<Transaction>;

  findById(id: string): Promise<Transaction | null>;

  findByIdempotencyKey(key: string): Promise<Transaction | null>;
}

export const TRANSACTION_REPOSITORY = Symbol('TRANSACTION_REPOSITORY');

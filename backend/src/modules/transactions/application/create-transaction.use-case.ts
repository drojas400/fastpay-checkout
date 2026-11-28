import { Inject, Injectable } from '@nestjs/common';
import { bindAsync, err, ok, Result } from '../../../shared/domain/result';
import {
  CHECKOUT_SETTINGS,
  type CheckoutSettings,
} from '../../checkout/domain/checkout-config';
import {
  PAYMENT_GATEWAY,
  type PaymentGateway,
} from '../../payments/domain/payment-gateway.port';
import { hasStockFor, Product } from '../../products/domain/product';
import {
  productNotFound,
  ProductNotFound,
} from '../../products/domain/product.errors';
import {
  PRODUCT_REPOSITORY,
  type ProductRepository,
} from '../../products/domain/product.repository';
import {
  computeAmounts,
  generateReference,
  isFinal,
  Transaction,
} from '../domain/transaction';
import {
  invalidQuantity,
  InvalidQuantity,
  OutOfStock,
  outOfStock,
} from '../domain/transaction.errors';
import {
  TRANSACTION_REPOSITORY,
  type TransactionRepository,
} from '../domain/transaction.repository';

export const MAX_UNITS_PER_ORDER = 10;
export const AWAITING_CONFIRMATION =
  'Awaiting confirmation from the payment gateway';

export interface CreateTransactionCommand {
  idempotencyKey: string;
  productId: string;
  quantity: number;
  customer: { fullName: string; email: string; phone: string };
  delivery: { address: string; city: string; region: string };
  payment: {
    cardToken: string;
    installments: number;
    acceptanceToken: string;
    personalDataToken: string;
  };
  ip: string | null;
}

export type CreateTransactionError =
  InvalidQuantity | ProductNotFound | OutOfStock;

/**
 * Railway: validate quantity -> load product -> check stock -> reserve and
 * create PENDING (atomic) -> charge the card -> record/settle the outcome.
 * Business failures short-circuit on the error track; once the transaction
 * exists, every outcome (approved, declined, gateway down) returns it.
 */
@Injectable()
export class CreateTransactionUseCase {
  constructor(
    @Inject(PRODUCT_REPOSITORY) private readonly products: ProductRepository,
    @Inject(TRANSACTION_REPOSITORY)
    private readonly transactions: TransactionRepository,
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway,
    @Inject(CHECKOUT_SETTINGS) private readonly settings: CheckoutSettings,
  ) {}

  async execute(
    command: CreateTransactionCommand,
  ): Promise<Result<Transaction, CreateTransactionError>> {
    // Retried request (e.g. the page was reloaded while paying): return the
    // existing transaction instead of reserving stock or charging again.
    const existing = await this.transactions.findByIdempotencyKey(
      command.idempotencyKey,
    );
    if (existing) return ok(existing);

    const validQuantity = this.validateQuantity(command.quantity);
    const product = await bindAsync(validQuantity, () =>
      this.loadProduct(command.productId),
    );
    const available = await bindAsync(product, (p) =>
      Promise.resolve(this.checkStock(p, command.quantity)),
    );
    const pending = await bindAsync(available, (p) =>
      this.createPending(p, command),
    );
    return bindAsync(pending, (transaction) =>
      this.charge(transaction, command).then(ok),
    );
  }

  private validateQuantity(quantity: number): Result<number, InvalidQuantity> {
    return Number.isInteger(quantity) &&
      quantity >= 1 &&
      quantity <= MAX_UNITS_PER_ORDER
      ? ok(quantity)
      : err(invalidQuantity(MAX_UNITS_PER_ORDER));
  }

  private async loadProduct(
    id: string,
  ): Promise<Result<Product, ProductNotFound>> {
    const product = await this.products.findById(id);
    return product ? ok(product) : err(productNotFound(id));
  }

  private checkStock(
    product: Product,
    quantity: number,
  ): Result<Product, OutOfStock> {
    return hasStockFor(product, quantity)
      ? ok(product)
      : err(outOfStock(product.stock));
  }

  private createPending(product: Product, command: CreateTransactionCommand) {
    return this.transactions.createPending({
      idempotencyKey: command.idempotencyKey,
      reference: generateReference(),
      productId: product.id,
      quantity: command.quantity,
      unitPriceInCents: product.priceInCents,
      amounts: computeAmounts(
        product.priceInCents,
        command.quantity,
        this.settings.fees,
      ),
      currency: this.settings.fees.currency,
      customer: command.customer,
      delivery: command.delivery,
      ip: command.ip,
    });
  }

  private async charge(
    transaction: Transaction,
    command: CreateTransactionCommand,
  ): Promise<Transaction> {
    const result = await this.gateway.chargeCard({
      reference: transaction.reference,
      amountInCents: transaction.amounts.totalInCents,
      currency: transaction.currency,
      customerEmail: command.customer.email,
      customerFullName: command.customer.fullName,
      customerPhone: command.customer.phone,
      cardToken: command.payment.cardToken,
      installments: command.payment.installments,
      acceptanceToken: command.payment.acceptanceToken,
      personalDataToken: command.payment.personalDataToken,
      ip: command.ip,
    });

    if (result.ok) {
      const { id, status, statusMessage } = result.value;
      const recorded = await this.transactions.recordProviderResult(
        transaction.id,
        id,
        statusMessage,
      );
      return isFinal(status)
        ? this.transactions.settle(transaction.id, status, statusMessage)
        : recorded;
    }
    if (result.error.code === 'PAYMENT_REJECTED') {
      // Definitive: nothing was charged, release the stock right away.
      return this.transactions.settle(
        transaction.id,
        'ERROR',
        result.error.message,
      );
    }
    // Gateway unreachable: the charge may or may not exist. Keep it PENDING;
    // the status check expires it if it is never confirmed.
    return transaction;
  }
}

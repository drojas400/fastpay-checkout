import { DomainError } from '../../../shared/domain/domain-error';
import { Result } from '../../../shared/domain/result';

/** Contracts the customer must explicitly accept before paying. */
export interface AcceptanceContract {
  readonly token: string;
  readonly url: string;
}

export interface AcceptanceTokens {
  readonly endUserPolicy: AcceptanceContract;
  readonly personalDataAuthorization: AcceptanceContract;
}

export type PaymentGatewayUnavailable =
  DomainError<'PAYMENT_GATEWAY_UNAVAILABLE'>;

export const paymentGatewayUnavailable = (
  reason: string,
): PaymentGatewayUnavailable => ({
  code: 'PAYMENT_GATEWAY_UNAVAILABLE',
  message: `The payment gateway is not available: ${reason}`,
});

export type PaymentRejected = DomainError<'PAYMENT_REJECTED'>;

export const paymentRejected = (reason: string): PaymentRejected => ({
  code: 'PAYMENT_REJECTED',
  message: `The payment gateway rejected the payment: ${reason}`,
});

export type ProviderStatus =
  'PENDING' | 'APPROVED' | 'DECLINED' | 'VOIDED' | 'ERROR';

export interface ProviderTransaction {
  readonly id: string;
  readonly status: ProviderStatus;
  readonly statusMessage: string | null;
}

export interface CardChargeRequest {
  readonly reference: string;
  readonly amountInCents: number;
  readonly currency: string;
  readonly customerEmail: string;
  readonly customerFullName: string;
  readonly customerPhone: string;
  readonly cardToken: string;
  readonly installments: number;
  readonly acceptanceToken: string;
  readonly personalDataToken: string;
  readonly ip: string | null;
}

/** Port to the external payment provider. Adapters live in infrastructure. */
export interface PaymentGateway {
  getAcceptanceTokens(): Promise<
    Result<AcceptanceTokens, PaymentGatewayUnavailable>
  >;
  /**
   * RSA public key (PEM) the browser uses to encrypt card data (JWE) before
   * tokenizing it. The provider blocks this endpoint for browsers (CORS), so
   * the backend relays it.
   */
  getCardEncryptionKey(): Promise<Result<string, PaymentGatewayUnavailable>>;
  /** Creates the charge. 4xx -> PAYMENT_REJECTED (nothing charged), network/5xx -> UNAVAILABLE (unknown). */
  chargeCard(
    request: CardChargeRequest,
  ): Promise<
    Result<ProviderTransaction, PaymentRejected | PaymentGatewayUnavailable>
  >;
  getTransaction(
    id: string,
  ): Promise<Result<ProviderTransaction, PaymentGatewayUnavailable>>;
}

export const PAYMENT_GATEWAY = Symbol('PAYMENT_GATEWAY');

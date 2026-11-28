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

/** Port to the external payment provider. Adapters live in infrastructure. */
export interface PaymentGateway {
  getAcceptanceTokens(): Promise<
    Result<AcceptanceTokens, PaymentGatewayUnavailable>
  >;
}

export const PAYMENT_GATEWAY = Symbol('PAYMENT_GATEWAY');

import { ConfigService } from '@nestjs/config';
import { createHash } from 'node:crypto';
import { err, ok, Result } from '../../../shared/domain/result';
import {
  AcceptanceTokens,
  CardChargeRequest,
  PaymentGateway,
  paymentGatewayUnavailable,
  PaymentGatewayUnavailable,
  paymentRejected,
  PaymentRejected,
  ProviderStatus,
  ProviderTransaction,
} from '../domain/payment-gateway.port';

interface TransactionResponse {
  data?: { id?: string; status?: string; status_message?: string | null };
  error?: {
    type?: string;
    reason?: string;
    messages?: Record<string, string[]>;
  };
}

const PROVIDER_STATUSES: ProviderStatus[] = [
  'PENDING',
  'APPROVED',
  'DECLINED',
  'VOIDED',
  'ERROR',
];

/**
 * Integrity signature required by the provider: SHA-256 (hex) of
 * reference + amount in cents + currency + integrity secret. Server side only.
 */
export const integritySignature = (
  reference: string,
  amountInCents: number,
  currency: string,
  secret: string,
): string =>
  createHash('sha256')
    .update(`${reference}${amountInCents}${currency}${secret}`)
    .digest('hex');

const toProviderTransaction = (
  body: TransactionResponse,
): ProviderTransaction | null => {
  const { id, status, status_message } = body.data ?? {};
  if (!id || !PROVIDER_STATUSES.includes(status as ProviderStatus)) return null;
  return {
    id,
    status: status as ProviderStatus,
    statusMessage: status_message ?? null,
  };
};

const describeError = (body: TransactionResponse, status: number): string => {
  const messages = Object.entries(body.error?.messages ?? {})
    .map(([field, list]) => `${field}: ${list.join(', ')}`)
    .join('; ');
  return messages || body.error?.reason || body.error?.type || `HTTP ${status}`;
};

interface MerchantInfoResponse {
  data?: {
    presigned_acceptance?: { acceptance_token?: string; permalink?: string };
    presigned_personal_data_auth?: {
      acceptance_token?: string;
      permalink?: string;
    };
  };
}

const REQUEST_TIMEOUT_MS = 8_000;
const ENCRYPTION_KEY_TTL_MS = 6 * 60 * 60 * 1000; // the key rotates rarely

/** Adapter for the payment provider REST API (sandbox or production by config). */
export class HttpPaymentGateway implements PaymentGateway {
  private readonly baseUrl: string;
  private readonly publicKey: string;
  private readonly privateKey: string;
  private readonly integritySecret: string;
  private encryptionKeyCache?: { pem: string; expiresAt: number };

  constructor(
    config: ConfigService,
    private readonly fetchFn: typeof fetch = fetch,
    private readonly now: () => number = Date.now,
  ) {
    this.baseUrl = config.getOrThrow<string>('PAYMENT_API_URL');
    this.publicKey = config.getOrThrow<string>('PAYMENT_PUBLIC_KEY');
    this.privateKey = config.getOrThrow<string>('PAYMENT_PRIVATE_KEY');
    this.integritySecret = config.getOrThrow<string>(
      'PAYMENT_INTEGRITY_SECRET',
    );
  }

  async getAcceptanceTokens(): Promise<
    Result<AcceptanceTokens, PaymentGatewayUnavailable>
  > {
    let response: Response;
    try {
      response = await this.fetchFn(`${this.baseUrl}/merchants/info`, {
        headers: {
          Accept: 'application/json',
          'x-merchant-public-key': this.publicKey,
        },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch {
      return err(paymentGatewayUnavailable('network error'));
    }
    if (!response.ok)
      return err(paymentGatewayUnavailable(`HTTP ${response.status}`));

    const body = (await response
      .json()
      .catch(() => ({}))) as MerchantInfoResponse;
    const policy = body.data?.presigned_acceptance;
    const personal = body.data?.presigned_personal_data_auth;
    if (
      !policy?.acceptance_token ||
      !policy.permalink ||
      !personal?.acceptance_token ||
      !personal.permalink
    ) {
      return err(paymentGatewayUnavailable('incomplete acceptance tokens'));
    }
    return ok({
      endUserPolicy: { token: policy.acceptance_token, url: policy.permalink },
      personalDataAuthorization: {
        token: personal.acceptance_token,
        url: personal.permalink,
      },
    });
  }

  async getCardEncryptionKey(): Promise<
    Result<string, PaymentGatewayUnavailable>
  > {
    if (
      this.encryptionKeyCache &&
      this.encryptionKeyCache.expiresAt > this.now()
    ) {
      return ok(this.encryptionKeyCache.pem);
    }
    let response: Response;
    try {
      response = await this.fetchFn(
        `${this.baseUrl}/tokens/keys/tokenization`,
        {
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${this.publicKey}`,
          },
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        },
      );
    } catch {
      return err(paymentGatewayUnavailable('network error'));
    }
    if (!response.ok)
      return err(paymentGatewayUnavailable(`HTTP ${response.status}`));

    const body = (await response.json().catch(() => ({}))) as {
      data?: { publicKey?: string };
    };
    const pem = body.data?.publicKey;
    if (!pem?.includes('BEGIN PUBLIC KEY')) {
      return err(paymentGatewayUnavailable('invalid card encryption key'));
    }
    this.encryptionKeyCache = {
      pem,
      expiresAt: this.now() + ENCRYPTION_KEY_TTL_MS,
    };
    return ok(pem);
  }

  async chargeCard(
    request: CardChargeRequest,
  ): Promise<
    Result<ProviderTransaction, PaymentRejected | PaymentGatewayUnavailable>
  > {
    const body = {
      acceptance_token: request.acceptanceToken,
      accept_personal_auth: request.personalDataToken,
      amount_in_cents: request.amountInCents,
      currency: request.currency,
      customer_email: request.customerEmail,
      reference: request.reference,
      signature: integritySignature(
        request.reference,
        request.amountInCents,
        request.currency,
        this.integritySecret,
      ),
      payment_method: {
        type: 'CARD',
        token: request.cardToken,
        installments: request.installments,
      },
      customer_data: {
        full_name: request.customerFullName,
        phone_number: request.customerPhone,
      },
      ...(request.ip ? { ip: request.ip } : {}),
    };

    let response: Response;
    try {
      response = await this.fetchFn(`${this.baseUrl}/transactions`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.privateKey}`,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch {
      return err(paymentGatewayUnavailable('network error'));
    }

    const parsed = (await response
      .json()
      .catch(() => ({}))) as TransactionResponse;
    if (response.status >= 400 && response.status < 500) {
      return err(paymentRejected(describeError(parsed, response.status)));
    }
    if (!response.ok)
      return err(paymentGatewayUnavailable(`HTTP ${response.status}`));
    const transaction = toProviderTransaction(parsed);
    return transaction
      ? ok(transaction)
      : err(paymentGatewayUnavailable('unexpected response'));
  }

  async getTransaction(
    id: string,
  ): Promise<Result<ProviderTransaction, PaymentGatewayUnavailable>> {
    let response: Response;
    try {
      response = await this.fetchFn(
        `${this.baseUrl}/transactions/${encodeURIComponent(id)}`,
        {
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${this.privateKey}`,
          },
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        },
      );
    } catch {
      return err(paymentGatewayUnavailable('network error'));
    }
    if (!response.ok)
      return err(paymentGatewayUnavailable(`HTTP ${response.status}`));
    const transaction = toProviderTransaction(
      (await response.json().catch(() => ({}))) as TransactionResponse,
    );
    return transaction
      ? ok(transaction)
      : err(paymentGatewayUnavailable('unexpected response'));
  }
}

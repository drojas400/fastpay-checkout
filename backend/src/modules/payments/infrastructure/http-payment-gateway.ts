import { ConfigService } from '@nestjs/config';
import { err, ok, Result } from '../../../shared/domain/result';
import {
  AcceptanceTokens,
  PaymentGateway,
  paymentGatewayUnavailable,
  PaymentGatewayUnavailable,
} from '../domain/payment-gateway.port';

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

/** Adapter for the payment provider REST API (sandbox or production by config). */
export class HttpPaymentGateway implements PaymentGateway {
  private readonly baseUrl: string;
  private readonly publicKey: string;

  constructor(
    config: ConfigService,
    private readonly fetchFn: typeof fetch = fetch,
  ) {
    this.baseUrl = config.getOrThrow<string>('PAYMENT_API_URL');
    this.publicKey = config.getOrThrow<string>('PAYMENT_PUBLIC_KEY');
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
}

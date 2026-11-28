import { type ApiResult, request } from '../../shared/api/httpClient';
import { parseExpiry, onlyDigits, type CardInput } from '../../shared/payment/card';
import { encryptCardAsJwe } from '../../shared/payment/cardEncryption';
import type { CheckoutConfig, CreateTransactionBody, TokenizedCard, Transaction } from './types';

interface TokenizationResponse {
  data?: { id?: string; brand?: string; last_four?: string };
  error?: { type?: string };
}

export const checkoutApi = {
  getConfig: () => request<CheckoutConfig>('/checkout/config'),

  /** The Idempotency-Key makes retries safe: the backend never charges twice for the same key. */
  createTransaction: (body: CreateTransactionBody, idempotencyKey: string) =>
    request<Transaction>('/transactions', {
      method: 'POST',
      body: JSON.stringify(body),
      headers: { 'Idempotency-Key': idempotencyKey },
    }),

  findTransactionByKey: (idempotencyKey: string) =>
    request<Transaction>(`/transactions?idempotencyKey=${encodeURIComponent(idempotencyKey)}`),

  getTransaction: (id: string) => request<Transaction>(`/transactions/${encodeURIComponent(id)}`),

  /**
   * Tokenizes the card directly with the payment provider: the card is
   * encrypted in the browser (JWE) and only the resulting token is kept.
   */
  async tokenizeCard(
    payment: CheckoutConfig['payment'],
    card: CardInput,
    encrypt: typeof encryptCardAsJwe = encryptCardAsJwe,
  ): Promise<ApiResult<TokenizedCard>> {
    const expiry = parseExpiry(card.expiry);
    if (!expiry) return { ok: false, error: { code: 'CARD_INVALID', status: 0 } };

    let payload: string;
    try {
      payload = await encrypt(
        {
          number: onlyDigits(card.number),
          cvc: card.cvc,
          exp_month: expiry.month,
          exp_year: expiry.year,
          card_holder: card.holder.trim(),
        },
        payment.cardEncryptionKey,
      );
    } catch {
      return { ok: false, error: { code: 'CARD_ENCRYPTION_FAILED', status: 0 } };
    }

    const result = await request<TokenizationResponse>(
      '/tokens/cards',
      { method: 'POST', body: JSON.stringify({ payload }), headers: { Authorization: `Bearer ${payment.publicKey}` } },
      payment.apiUrl,
    );
    if (!result.ok) {
      // The provider answers 422 for cards it rejects (wrong data, unsupported...).
      const code = result.error.status === 422 ? 'CARD_REJECTED' : 'PAYMENT_GATEWAY_UNAVAILABLE';
      return { ok: false, error: { code, status: result.error.status } };
    }
    const data = result.data.data;
    if (!data?.id || !data.last_four) {
      return { ok: false, error: { code: 'PAYMENT_GATEWAY_UNAVAILABLE', status: 200 } };
    }
    return {
      ok: true,
      data: { token: data.id, brand: data.brand ?? '', lastFour: data.last_four, holder: card.holder.trim() },
    };
  },
};

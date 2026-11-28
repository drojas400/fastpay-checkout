export interface ApiError {
  /** Stable code from the API (e.g. PRODUCT_NOT_FOUND) or a client-side one. */
  code: string;
  status: number;
  message?: string;
}

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: ApiError };

const isApiErrorBody = (body: unknown): body is { code: string; message?: string } =>
  typeof body === 'object' && body !== null && typeof (body as { code?: unknown }).code === 'string';

/**
 * Minimal fetch wrapper. Never throws: network failures and HTTP errors come
 * back as `{ ok: false, error }` so callers handle both tracks explicitly.
 */
export async function request<T>(
  path: string,
  init: RequestInit = {},
  baseUrl: string = __API_URL__,
): Promise<ApiResult<T>> {
  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...init.headers },
    });
  } catch {
    return { ok: false, error: { code: 'NETWORK_ERROR', status: 0 } };
  }

  const body: unknown = await response.json().catch(() => undefined);
  if (response.ok) return { ok: true, data: body as T };

  return {
    ok: false,
    error: isApiErrorBody(body)
      ? { code: body.code, status: response.status, message: body.message }
      : { code: 'UNKNOWN_ERROR', status: response.status },
  };
}

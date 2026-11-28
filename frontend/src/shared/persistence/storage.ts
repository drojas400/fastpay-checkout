/**
 * Safe wrapper around localStorage. Storage can be unavailable (private mode,
 * quota exceeded, SSR), so every access is guarded and never throws.
 *
 * Security rule: only non-sensitive checkout progress is persisted here.
 * Card data is NEVER stored; it lives only inside the payment form component.
 */
export const STORAGE_KEY = 'fastpay:state:v1';

export function loadState<T>(key: string = STORAGE_KEY): T | undefined {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : undefined;
  } catch {
    return undefined;
  }
}

export function saveState<T>(state: T, key: string = STORAGE_KEY): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(state));
  } catch {
    // Ignore write errors: persistence is a convenience, not a requirement.
  }
}

export function clearState(key: string = STORAGE_KEY): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Same as above.
  }
}

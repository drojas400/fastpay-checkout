import type { Language } from '../../features/ui/uiSlice';

const LOCALES: Record<Language, string> = { es: 'es-CO', en: 'en-US' };

/** Formats an amount in cents as COP for the active language. */
export function formatMoney(
  amountInCents: number,
  language: Language,
  currency = 'COP',
): string {
  return new Intl.NumberFormat(LOCALES[language], {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amountInCents / 100);
}

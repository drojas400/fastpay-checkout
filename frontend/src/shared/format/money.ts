import type { Language } from '../../features/ui/uiSlice';

const LOCALES: Record<Language, string> = { es: 'es-CO', en: 'en-US' };

/**
 * Formats an amount in cents for the active language, always in the original
 * currency (no conversion: the charge is made in COP).
 *
 * The "$" sign is shared by the Colombian peso and the US dollar, so the ISO
 * code is appended to remove any ambiguity: "$ 389.900 COP" / "$389,900 COP".
 */
export function formatMoney(amountInCents: number, language: Language, currency = 'COP'): string {
  const amount = new Intl.NumberFormat(LOCALES[language], {
    style: 'currency',
    currency,
    currencyDisplay: 'narrowSymbol',
    maximumFractionDigits: 0,
  }).format(amountInCents / 100);
  return `${amount} ${currency}`;
}

/** USD reference amount, e.g. "US$111.45". */
export function formatUsd(amount: number, language: Language): string {
  return `US${new Intl.NumberFormat(LOCALES[language], {
    style: 'currency',
    currency: 'USD',
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)}`;
}

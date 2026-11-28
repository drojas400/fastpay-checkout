export type CardBrand = 'VISA' | 'MASTERCARD';

export interface CardInput {
  number: string;
  holder: string;
  /** MM/YY */
  expiry: string;
  cvc: string;
}

export type CardField = keyof CardInput;
export type CardErrors = Partial<Record<CardField, 'required' | 'invalid' | 'expired'>>;

export const onlyDigits = (value: string) => value.replace(/\D/g, '');

/** Detects the brand from the first digits (IIN ranges). */
export function detectBrand(number: string): CardBrand | null {
  const digits = onlyDigits(number);
  if (/^4/.test(digits)) return 'VISA';
  const first2 = Number(digits.slice(0, 2));
  const first4 = Number(digits.slice(0, 4));
  if ((first2 >= 51 && first2 <= 55) || (digits.length >= 4 && first4 >= 2221 && first4 <= 2720)) {
    return 'MASTERCARD';
  }
  return null;
}

/** Luhn checksum: catches typos in card numbers. */
export function isValidLuhn(number: string): boolean {
  const digits = onlyDigits(number);
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let digit = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  return sum % 10 === 0;
}

/** "4242424242424242" -> "4242 4242 4242 4242" (max 19 digits). */
export const formatCardNumber = (value: string) =>
  onlyDigits(value).slice(0, 19).replace(/(\d{4})(?=\d)/g, '$1 ');

/** "1229" -> "12/29" while typing. */
export function formatExpiry(value: string): string {
  const digits = onlyDigits(value).slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
}

export function parseExpiry(expiry: string): { month: string; year: string } | null {
  const match = /^(\d{2})\/(\d{2})$/.exec(expiry);
  if (!match) return null;
  const month = Number(match[1]);
  return month >= 1 && month <= 12 ? { month: match[1], year: match[2] } : null;
}

export function validateCard(card: CardInput, now: Date = new Date()): CardErrors {
  const errors: CardErrors = {};

  if (!onlyDigits(card.number)) errors.number = 'required';
  else if (!isValidLuhn(card.number)) errors.number = 'invalid';

  const holder = card.holder.trim();
  if (!holder) errors.holder = 'required';
  else if (holder.length < 5 || !/^[\p{L} '.-]+$/u.test(holder)) errors.holder = 'invalid';

  if (!card.expiry) errors.expiry = 'required';
  else {
    const parsed = parseExpiry(card.expiry);
    if (!parsed) errors.expiry = 'invalid';
    else {
      // A card is valid until the last day of its expiry month.
      const endOfMonth = new Date(2000 + Number(parsed.year), Number(parsed.month), 1);
      if (endOfMonth <= now) errors.expiry = 'expired';
    }
  }

  if (!card.cvc) errors.cvc = 'required';
  else if (!/^\d{3,4}$/.test(card.cvc)) errors.cvc = 'invalid';

  return errors;
}

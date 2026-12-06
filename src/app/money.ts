import { formatPaise as formatPaiseLocale } from './format';

/** Parse a user-entered rupee amount into integer paise. Null when invalid. No floats. */
export function rupeesToPaise(input: string): number | null {
  const text = input.trim().replace(/^[₹Rs.\s]+/i, '').replace(/,/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const [whole, frac = ''] = text.split('.');
  const paise = Number(whole) * 100 + Number((frac + '00').slice(0, 2));
  if (!Number.isSafeInteger(paise) || paise < 0 || paise > 9999999999) return null;
  return paise;
}

export function formatPaise(paise: number | null | undefined): string {
  return formatPaiseLocale(paise);
}

export function paiseToRupeesText(paise: number | null | undefined): string {
  if (paise === null || paise === undefined) return '';
  const sign = paise < 0 ? '-' : '';
  const abs = Math.abs(Math.trunc(paise));
  const whole = Math.floor(abs / 100);
  const frac = abs % 100;
  return frac === 0 ? `${sign}${whole}` : `${sign}${whole}.${String(frac).padStart(2, '0')}`;
}

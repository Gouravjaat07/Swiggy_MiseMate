import { useTranslation } from '../i18n/useTranslation';

// App-wide active locale for non-component formatting (money/dates/numbers).
// The I18nProvider sets this atomically on every language switch; components
// re-render through the translation context, so renders always read the
// current locale. Defaults to en-IN (also the unit-test locale).
let appLocale = 'en-IN';

export function setAppLocale(locale: string): void {
  appLocale = locale;
}

export function getAppLocale(): string {
  return appLocale;
}

export function useLocale(): string {
  return useTranslation().language.locale;
}

/** Locale-aware INR formatting for integer paise. */
export function formatPaise(paise: number | null | undefined, showSign = false, locale = getAppLocale()): string {
  if (paise === null || paise === undefined || !Number.isFinite(paise)) return '—';
  const sign = paise < 0 ? '-' : showSign && paise > 0 ? '+' : '';
  const abs = Math.abs(paise);
  const rupees = abs / 100;
  const body = Number.isInteger(rupees)
    ? Math.round(rupees).toLocaleString(locale)
    : rupees.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return `${sign}₹${body}`;
}

/**
 * Locale-aware alias matching the domain INR formatter's signature, for
 * components that previously imported formatInr from domain/planner.
 * domain/planner.formatInr stays pure en-IN for domain logic and tests.
 */
export function formatInr(paise: number, showSign = false): string {
  return formatPaise(paise, showSign);
}

export function formatCount(value: number, locale = getAppLocale()): string {
  return Number(value).toLocaleString(locale);
}

export function formatDateTime(value: string | number | Date, locale = getAppLocale()): string {
  return new Date(value).toLocaleString(locale);
}

/** Locale-aware medium date for ISO service dates (YYYY-MM-DD). Falls back to the raw value. */
export function formatDate(isoDate: string, locale = getAppLocale()): string {
  try {
    return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
      .format(new Date(`${isoDate}T12:00:00Z`));
  } catch {
    return isoDate;
  }
}

export type LocaleStatus = 'ready' | 'partial';

export interface LocaleDefinition {
  id: string;
  name: string;
  nativeName: string;
  locale: string;
  dir: 'ltr' | 'rtl';
  /**
   * ready: full en.json coverage, enforced by scripts/check-locales.mjs.
   * partial: usable with English fallback; badged as Partial in the UI until
   * its dictionary is completed and this flips to ready.
   */
  status: LocaleStatus;
  aliases: readonly string[];
}

export type LanguageMetadata = {
  id: string;
  name: string;
  nativeName: string;
  locale: string;
  dir: 'ltr' | 'rtl';
  custom?: boolean;
  status?: LocaleStatus;
};

/**
 * Single source of truth for supported languages. To add a language:
 * 1. Add src/i18n/locales/<id>.json (full en.json coverage for ready).
 * 2. Add one entry here.
 * 3. Import its pack in I18nProvider's builtInPacks.
 * The dropdown, validation, and tests pick it up automatically. A test fails
 * if a locale file exists without a registry entry or vice versa.
 */
export const LOCALES: readonly LocaleDefinition[] = [
  { id: 'en', name: 'English', nativeName: 'English', locale: 'en-IN', dir: 'ltr', status: 'ready', aliases: ['english', 'en'] },
  { id: 'hi', name: 'Hindi', nativeName: 'हिन्दी', locale: 'hi-IN', dir: 'ltr', status: 'ready', aliases: ['hindi', 'हिन्दी', 'हिंदी', 'hi'] },
  { id: 'mr', name: 'Marathi', nativeName: 'मराठी', locale: 'mr-IN', dir: 'ltr', status: 'ready', aliases: ['marathi', 'मराठी', 'mr'] },
  { id: 'hinglish', name: 'Hinglish', nativeName: 'Hinglish', locale: 'hi-Latn-IN', dir: 'ltr', status: 'ready', aliases: ['hinglish', 'hi-latn'] },
  { id: 'pa', name: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', locale: 'pa-IN', dir: 'ltr', status: 'ready', aliases: ['punjabi', 'ਪੰਜਾਬੀ', 'pa'] },
  { id: 'bn', name: 'Bengali', nativeName: 'বাংলা', locale: 'bn-IN', dir: 'ltr', status: 'ready', aliases: ['bengali', 'bangla', 'বাংলা', 'bn'] },
  { id: 'ta', name: 'Tamil', nativeName: 'தமிழ்', locale: 'ta-IN', dir: 'ltr', status: 'ready', aliases: ['tamil', 'தமிழ்', 'ta'] },
];

/** Back-compat projections; LOCALES remains the single source of truth. */
export const BUILT_IN_LANGUAGES: LanguageMetadata[] = LOCALES.map(
  ({ id, name, nativeName, locale, dir, status }) => ({ id, name, nativeName, locale, dir, status }),
);

export const BUILT_IN_LANGUAGE_ALIASES: Record<string, readonly string[]> = Object.fromEntries(
  LOCALES.map((entry) => [entry.id, entry.aliases]),
);

export type BuiltInLanguageId = (typeof LOCALES)[number]['id'];

export function normalizeLanguageName(name: string): string {
  return name.trim().normalize('NFKC').replace(/\s+/gu, ' ').toLocaleLowerCase();
}

export function customLanguageId(name: string): string {
  return `custom-${normalizeLanguageName(name).replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 40)}`;
}

export function guessDirection(languageCode: string): 'ltr' | 'rtl' {
  return /^(ar|fa|he|ur|ps|sd|yi)(-|$)/i.test(languageCode) ? 'rtl' : 'ltr';
}

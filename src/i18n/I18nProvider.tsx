import React, { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import en from './locales/en.json';
import hi from './locales/hi.json';
import mr from './locales/mr.json';
import hinglish from './locales/hinglish.json';
import pa from './locales/pa.json';
import bn from './locales/bn.json';
import ta from './locales/ta.json';
import { BUILT_IN_LANGUAGES, BUILT_IN_LANGUAGE_ALIASES, customLanguageId, guessDirection, normalizeLanguageName, type LanguageMetadata } from './localeConfig';
import type { InterpolationValues, TranslationKey, TranslationPack } from './types';
import { setAppLocale } from '../app/format';

const CATALOG_VERSION = 3;
const PREFERENCE_KEY = 'misemate.language.preference';
const CUSTOM_KEY = 'misemate.language.custom';
const CACHE_PREFIX = 'misemate.i18n.cache.';
// One pack per registry entry in localeConfig.ts. Ready locales carry full
// coverage; partial locales fall back to English per missing key.
const builtInPacks: Record<string, TranslationPack> = {
  en: en as TranslationPack,
  hi: { ...en, ...hi } as TranslationPack,
  mr: { ...en, ...mr } as TranslationPack,
  hinglish: { ...en, ...hinglish } as TranslationPack,
  pa: { ...en, ...pa } as TranslationPack,
  bn: { ...en, ...bn } as TranslationPack,
  ta: { ...en, ...ta } as TranslationPack,
};

type SavedCustom = { language: LanguageMetadata; pack: TranslationPack; version: number };
type I18nContextValue = {
  language: LanguageMetadata;
  languages: LanguageMetadata[];
  t: (key: TranslationKey, values?: InterpolationValues) => string;
  switchLanguage: (id: string) => void;
  addLanguage: (name: string) => Promise<{ usage?: ApiUsage; estimatedInputTokens?: number; estimatedOutputTokens?: number }>;
  loading: boolean;
  error: string | null;
  clearError: () => void;
  usageInfo?: ApiUsage;
};
type ApiUsage = { inputTokens: number; outputTokens: number; totalTokens: number };
type TranslateResponse = { id: string; nativeName: string; locale: string; dir: 'ltr' | 'rtl'; translations: TranslationPack; usage?: ApiUsage; estimatedInputTokens?: number; estimatedOutputTokens?: number };

export const I18nContext = createContext<I18nContextValue | null>(null);

function safeRead<T>(key: string, validate: (value: unknown) => value is T): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    return validate(value) ? value : null;
  } catch {
    return null;
  }
}

function isPack(value: unknown): value is TranslationPack {
  if (!value || typeof value !== 'object') return false;
  const obj = value as Record<string, unknown>;
  const expected = Object.keys(en);
  return Object.keys(obj).length === expected.length && expected.every((key) => typeof obj[key] === 'string' && obj[key].trim().length > 0);
}

function isSavedCustom(value: unknown): value is SavedCustom {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<SavedCustom>;
  return !!item.language && typeof item.language.id === 'string' && typeof item.language.name === 'string' &&
    typeof item.version === 'number' && item.version === CATALOG_VERSION && isPack(item.pack);
}

function readCustomLanguages(): SavedCustom[] {
  const data = safeRead<unknown[]>(CUSTOM_KEY, (value): value is unknown[] => Array.isArray(value));
  return (data ?? []).filter(isSavedCustom);
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [custom, setCustom] = useState<SavedCustom[]>(readCustomLanguages);
  const [selectedId, setSelectedId] = useState(() => {
    try { return window.localStorage.getItem(PREFERENCE_KEY) ?? 'en'; } catch { return 'en'; }
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [usageInfo, setUsageInfo] = useState<ApiUsage | undefined>();
  const language = useMemo<LanguageMetadata>(() =>
    BUILT_IN_LANGUAGES.find((item) => item.id === selectedId) ??
    custom.find((item) => item.language.id === selectedId)?.language ?? BUILT_IN_LANGUAGES[0], [custom, selectedId]);
  const languages = useMemo(() => [...BUILT_IN_LANGUAGES, ...custom.map((item) => item.language)], [custom]);
  const customPack = custom.find((item) => item.language.id === language.id)?.pack;
  const activePack = customPack ?? builtInPacks[language.id] ?? builtInPacks.en;

  useEffect(() => {
    document.documentElement.lang = language.locale;
    document.documentElement.dir = language.dir;
    setAppLocale(language.locale);
  }, [language]);

  const t = useCallback((key: TranslationKey, values?: InterpolationValues) => {
    let message = activePack[key] ?? en[key];
    if (values) message = message.replace(/\{([\w]+)\}/g, (token, name: string) =>
      Object.prototype.hasOwnProperty.call(values, name) ? String(values[name]) : token);
    return message;
  }, [activePack]);

  const switchLanguage = useCallback((id: string) => {
    if (!languages.some((item) => item.id === id)) return;
    setError(null);
    setSelectedId(id);
    try { window.localStorage.setItem(PREFERENCE_KEY, id); } catch { /* in-memory selection remains available */ }
  }, [languages]);

  const addLanguage = useCallback(async (rawName: string) => {
    const name = rawName.trim().normalize('NFKC').replace(/\s+/gu, ' ');
    if (!name) {
      const message = t('dialog.emptyName'); setError(message); throw new Error(message);
    }
    if (name.length > 40 || !/^[\p{L}\p{M}]+(?:[ '\u2019-][\p{L}\p{M}]+)*$/u.test(name)) {
      const message = t('dialog.invalidName'); setError(message); throw new Error(message);
    }
    const normalized = normalizeLanguageName(name);
    const existingBuiltIn = BUILT_IN_LANGUAGES.find((item) =>
      [item.name, item.nativeName, item.id, ...(BUILT_IN_LANGUAGE_ALIASES[item.id] ?? [])]
        .some((value) => normalizeLanguageName(value) === normalized));
    if (existingBuiltIn) {
      switchLanguage(existingBuiltIn.id);
      return {};
    }
    const existingCustom = custom.find((item) => normalizeLanguageName(item.language.name) === normalized);
    if (existingCustom) {
      switchLanguage(existingCustom.language.id);
      return {};
    }
    const id = customLanguageId(name);
    const cached = safeRead<SavedCustom>(`${CACHE_PREFIX}${id}`, isSavedCustom);
    if (cached && cached.language.name.toLocaleLowerCase() === normalized) {
      const next = [...custom.filter((item) => item.language.id !== id), cached];
      setCustom(next);
      try { window.localStorage.setItem(CUSTOM_KEY, JSON.stringify(next)); } catch { /* keep in memory */ }
      switchLanguage(id);
      return {};
    }

    setLoading(true);
    setError(null);
    setUsageInfo(undefined);
    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 40_000);
      let response: Response;
      try {
        response = await fetch('/api/i18n/translate', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ languageName: name }), signal: controller.signal,
        });
      } finally { window.clearTimeout(timeout); }
      const body = await response.json().catch(() => null) as (TranslateResponse & { error?: string }) | null;
      if (!response.ok || !body || !isPack(body.translations)) {
        const message = body?.error === 'unsupported_language' ? t('dialog.unknownLanguage') : t('dialog.translationFailed');
        throw new Error(message);
      }
      const metadata: LanguageMetadata = {
        id: body.id || id, name, nativeName: body.nativeName || name,
        locale: body.locale || 'en-IN', dir: body.dir || guessDirection(body.locale || ''), custom: true,
      };
      const saved: SavedCustom = { language: metadata, pack: body.translations, version: CATALOG_VERSION };
      const next = [...custom.filter((item) => item.language.id !== metadata.id), saved];
      setCustom(next);
      setUsageInfo(body.usage);
      try {
        window.localStorage.setItem(`${CACHE_PREFIX}${metadata.id}`, JSON.stringify(saved));
        window.localStorage.setItem(CUSTOM_KEY, JSON.stringify(next));
      } catch { /* in-memory copy still works when storage is disabled/full */ }
      switchLanguage(metadata.id);
      return { usage: body.usage, estimatedInputTokens: body.estimatedInputTokens, estimatedOutputTokens: body.estimatedOutputTokens };
    } catch (cause) {
      const message = cause instanceof Error && cause.name !== 'TypeError' && cause.name !== 'AbortError'
        ? cause.message : t('dialog.translationFailed');
      setError(message);
      throw new Error(message);
    } finally { setLoading(false); }
  }, [custom, switchLanguage, t]);

  const value = useMemo(() => ({
    language, languages, t, switchLanguage, addLanguage, loading, error, clearError: () => setError(null),
    usageInfo,
  }), [language, languages, t, switchLanguage, addLanguage, loading, error, usageInfo]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

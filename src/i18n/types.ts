import type english from './locales/en.json';

export type TranslationKey = keyof typeof english;
export type TranslationPack = Record<TranslationKey, string>;
export type InterpolationValues = Record<string, string | number>;

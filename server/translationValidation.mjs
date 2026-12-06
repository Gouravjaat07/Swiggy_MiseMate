export const CATALOG_VERSION = 1;
export const MAX_LANGUAGE_NAME_LENGTH = 40;

export function normalizeLanguageName(value) {
  return value.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLocaleLowerCase();
}

export function validateLanguageName(value) {
  if (typeof value !== 'string') return { ok: false, reason: 'invalid_language_name' };
  const name = value.normalize('NFKC').trim().replace(/\s+/gu, ' ');
  if (!name || name.length > MAX_LANGUAGE_NAME_LENGTH ||
      !/^[\p{L}\p{M}]+(?:[ '\u2019-][\p{L}\p{M}]+)*$/u.test(name)) {
    return { ok: false, reason: 'invalid_language_name' };
  }
  return { ok: true, name, normalized: normalizeLanguageName(name) };
}

export function translationSchema(catalog) {
  const properties = {
    language_valid: { type: 'boolean' },
    language_code: { type: 'string' },
    native_name: { type: 'string' },
    translations: {
      type: 'object',
      properties: Object.fromEntries(Object.keys(catalog).map((key) => [key, { type: 'string' }])),
      required: Object.keys(catalog),
      additionalProperties: false,
    },
  };
  return {
    type: 'object', properties, required: Object.keys(properties), additionalProperties: false,
  };
}

function placeholders(value) {
  return [...value.matchAll(/\{([\w]+)\}/g)].map((match) => match[1]).sort();
}

export function validateTranslationPack(result, catalog) {
  if (!result || typeof result !== 'object' || result.language_valid !== true ||
      typeof result.language_code !== 'string' || !/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/u.test(result.language_code) ||
      typeof result.native_name !== 'string' || result.native_name.length > 60 ||
      !result.translations || typeof result.translations !== 'object' || Array.isArray(result.translations)) {
    throw new Error('invalid_translation');
  }
  const expected = Object.keys(catalog).sort();
  const actual = Object.keys(result.translations).sort();
  if (expected.length !== actual.length || expected.some((key, index) => key !== actual[index])) {
    throw new Error('invalid_translation');
  }
  const cleaned = {};
  for (const key of expected) {
    const value = result.translations[key];
    if (typeof value !== 'string' || !value.trim() || value.length > 500 || /<\/?[a-z][^>]*>/iu.test(value)) {
      throw new Error('invalid_translation');
    }
    if (JSON.stringify(placeholders(value)) !== JSON.stringify(placeholders(catalog[key]))) {
      throw new Error('invalid_translation');
    }
    cleaned[key] = value.trim();
  }
  return { languageCode: result.language_code, nativeName: result.native_name.trim(), translations: cleaned };
}

export function idForLanguage(name) {
  return `custom-${normalizeLanguageName(name).replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 40)}`;
}

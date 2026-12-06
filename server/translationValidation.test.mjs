import test from 'node:test';
import assert from 'node:assert/strict';
import { validateLanguageName, translationSchema, validateTranslationPack, idForLanguage } from './translationValidation.mjs';
import { translateLanguage } from './translationService.mjs';

test('language names allow Unicode names and normalize whitespace', () => {
  assert.deepEqual(validateLanguageName('  मराठी  '), { ok: true, name: 'मराठी', normalized: 'मराठी' });
  assert.equal(validateLanguageName('Tamil<script>').ok, false);
  assert.equal(validateLanguageName('a'.repeat(41)).ok, false);
});

test('translation schema requires every catalogue key and forbids extras', () => {
  const schema = translationSchema({ 'home.title': 'Home' });
  assert.deepEqual(schema.properties.translations.required, ['home.title']);
  assert.equal(schema.properties.translations.additionalProperties, false);
});

test('translation packs preserve the full key set and interpolation placeholders', () => {
  const catalog = { hello: 'Hello {name}', plain: 'Ready' };
  const result = validateTranslationPack({
    language_valid: true, language_code: 'mr-IN', native_name: 'मराठी',
    translations: { hello: 'नमस्कार {name}', plain: 'तयार' },
  }, catalog);
  assert.equal(result.translations.hello, 'नमस्कार {name}');
  assert.throws(() => validateTranslationPack({
    language_valid: true, language_code: 'mr', native_name: 'मराठी',
    translations: { hello: 'नमस्कार', plain: 'तयार' },
  }, catalog), /invalid_translation/);
});

test('language cache identifiers are stable for Unicode names', () => {
  assert.equal(idForLanguage('मराठी'), idForLanguage(' मराठी '));
});

test('built-in language requests are rejected before OpenAI is configured', async () => {
  const original = process.env.OPENAI_API_KEY;
  delete process.env.OPENAI_API_KEY;
  try {
    await assert.rejects(translateLanguage('Hindi'), /built_in_language/);
    await assert.rejects(translateLanguage('தமிழ்'), /built_in_language/);
    await assert.rejects(translateLanguage('Marathi'), /built_in_language/);
    await assert.rejects(translateLanguage('मराठी'), /built_in_language/);
  } finally {
    if (original === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = original;
  }
});

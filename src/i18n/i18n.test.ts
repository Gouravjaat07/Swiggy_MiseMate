import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import en from './locales/en.json';
import hi from './locales/hi.json';
import mr from './locales/mr.json';
import hinglish from './locales/hinglish.json';
import pa from './locales/pa.json';
import bn from './locales/bn.json';
import ta from './locales/ta.json';
import { LOCALES, customLanguageId, normalizeLanguageName } from './localeConfig';
import { checkLocales, READY } from '../../scripts/check-locales.mjs';
import { scanHardcoded } from '../../scripts/scan-hardcoded.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));

interface LocaleReport {
  locales: Record<string, {
    missing: string[];
    extra: string[];
    empty: string[];
    badPlaceholders: string[];
    englishCopies: string[];
  }>;
  unknownKeys: string[];
}

test('locale registry lists every supported language exactly once', () => {
  const ids = LOCALES.map(({ id }) => id);
  assert.deepEqual(ids, ['en', 'hi', 'mr', 'hinglish', 'pa', 'bn', 'ta']);
  assert.equal(new Set(ids).size, ids.length);
  for (const entry of LOCALES) {
    assert.ok(entry.name.trim().length > 0);
    assert.ok(entry.nativeName.trim().length > 0);
    assert.ok(entry.locale.trim().length > 0);
    assert.ok(entry.dir === 'ltr' || entry.dir === 'rtl');
    assert.ok(entry.status === 'ready' || entry.status === 'partial');
  }
});

test('every locale file is registered and every registered locale has a file', () => {
  const files = fs.readdirSync(path.join(HERE, 'locales')).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
  const registered = LOCALES.map(({ id }) => id);
  assert.deepEqual(files.sort(), registered.sort());
});

test('validator ready set matches the registry ready set', () => {
  const registryReady = LOCALES.filter((l) => l.status === 'ready').map((l) => l.id).sort();
  assert.deepEqual([...READY].sort(), registryReady);
});

test('all required built-in languages have local JSON dictionaries', () => {
  for (const dictionary of [en, hi, mr, hinglish, pa, bn, ta]) {
    assert.ok(Object.keys(dictionary).length > 0);
    assert.equal(typeof (dictionary as Record<string, unknown>)['nav.home'], 'string');
  }
});

test('ready locales cover the full English catalog with valid placeholders', () => {
  const report = checkLocales() as unknown as LocaleReport;
  for (const id of READY) {
    const locale = report.locales[id];
    assert.deepEqual(locale.missing, [], `${id} missing keys`);
    assert.deepEqual(locale.extra, [], `${id} extra keys`);
    assert.deepEqual(locale.empty, [], `${id} empty values`);
    assert.deepEqual(locale.badPlaceholders, [], `${id} placeholder mismatches`);
    assert.deepEqual(locale.englishCopies, [], `${id} English copies`);
  }
  assert.deepEqual(report.unknownKeys, []);
});

test('partial locales keep valid placeholders on the keys they ship', () => {
  const report = checkLocales() as unknown as LocaleReport;
  for (const entry of LOCALES.filter((l) => l.status === 'partial')) {
    const locale = report.locales[entry.id];
    assert.deepEqual(locale.badPlaceholders, [], `${entry.id} placeholder mismatches`);
    assert.deepEqual(locale.empty, [], `${entry.id} empty values`);
  }
});

test('no hardcoded user-visible strings in TSX UI code', () => {
  const violations = scanHardcoded();
  assert.deepEqual(
    violations.map((v) => `${v.file}:${v.line} [${v.kind}] ${v.text}`),
    [],
  );
});

test('custom language naming is normalized without API use', () => {
  assert.equal(normalizeLanguageName('  Marathi  '), 'marathi');
  assert.equal(customLanguageId(' मराठी '), customLanguageId('मराठी'));
});

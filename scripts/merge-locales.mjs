// Merge scripts/i18n-chunks/<locale>-*.json over the existing locale file,
// validating keys, placeholders and English copies. Writes the locale file
// in en.json key order. Run: node scripts/merge-locales.mjs [hi|mr]
import fs from 'node:fs';
import path from 'node:path';
import { EXEMPT_COPIES, EXEMPT_COPIES_BY_LOCALE } from './check-locales.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const LOCALES_DIR = path.join(ROOT, 'src', 'i18n', 'locales');
const CHUNKS_DIR = path.join(ROOT, 'scripts', 'i18n-chunks');

function placeholders(value) {
  return [...String(value).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
}

function mergeLocale(id) {
  const en = JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, 'en.json'), 'utf8'));
  const existing = JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, `${id}.json`), 'utf8'));
  const merged = { ...existing };
  const chunkFiles = fs.existsSync(CHUNKS_DIR)
    ? fs.readdirSync(CHUNKS_DIR).filter((f) => f.startsWith(`${id}-`) && f.endsWith('.json')).sort()
    : [];
  for (const file of chunkFiles) {
    const chunk = JSON.parse(fs.readFileSync(path.join(CHUNKS_DIR, file), 'utf8'));
    for (const [key, value] of Object.entries(chunk)) {
      if (!(key in en)) {
        console.error(`${id}: chunk ${file} has unknown key ${key}`);
        process.exit(1);
      }
      if (typeof value !== 'string' || value.trim().length === 0) {
        console.error(`${id}: chunk ${file} has empty value for ${key}`);
        process.exit(1);
      }
      if (JSON.stringify(placeholders(value)) !== JSON.stringify(placeholders(en[key]))) {
        console.error(`${id}: chunk ${file} placeholder mismatch for ${key}: got [${placeholders(value)}] want [${placeholders(en[key])}]`);
        process.exit(1);
      }
      if (id !== 'en' && value === en[key] && !EXEMPT_COPIES.has(key) && !EXEMPT_COPIES_BY_LOCALE[id]?.has(key)) {
        console.error(`${id}: chunk ${file} copies English for ${key}`);
        process.exit(1);
      }
      merged[key] = value;
    }
    console.log(`${id}: applied ${file} (${Object.keys(chunk).length} keys)`);
  }
  const ordered = {};
  for (const key of Object.keys(en)) {
    if (key in merged) ordered[key] = merged[key];
  }
  fs.writeFileSync(path.join(LOCALES_DIR, `${id}.json`), `${JSON.stringify(ordered, null, 4)}\n`, 'utf8');
  const missing = Object.keys(en).filter((k) => !(k in merged));
  console.log(`${id}: now ${Object.keys(ordered).length}/${Object.keys(en).length} keys, missing ${missing.length}`);
  if (missing.length > 0 && missing.length < 30) console.log(`  missing: ${missing.join(', ')}`);
}

const only = process.argv[2];
for (const id of only ? [only] : ['hi', 'mr']) mergeLocale(id);

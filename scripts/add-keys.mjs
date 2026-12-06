// Append a keys file to en.json (fails on duplicates).
// Run: node scripts/add-keys.mjs [keys-file, default scripts/new-keys.json]
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const enPath = path.join(ROOT, 'src', 'i18n', 'locales', 'en.json');
const en = JSON.parse(fs.readFileSync(enPath, 'utf8'));
const keysFile = process.argv[2] ? path.resolve(process.argv[2]) : path.join(ROOT, 'scripts', 'new-keys.json');
const additions = JSON.parse(fs.readFileSync(keysFile, 'utf8'));
for (const key of Object.keys(additions)) {
  if (key in en) {
    console.error(`duplicate key: ${key}`);
    process.exit(1);
  }
}
Object.assign(en, additions);
fs.writeFileSync(enPath, `${JSON.stringify(en, null, 4)}\n`, 'utf8');
console.log(`added ${Object.keys(additions).length} keys; en now ${Object.keys(en).length}`);

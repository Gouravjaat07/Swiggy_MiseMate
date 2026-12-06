// One-off: remove dead keys (scripts/unused-keys.txt) from every locale file.
// Run: node scripts/trim-locales.mjs
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const LOCALES_DIR = path.join(ROOT, 'src', 'i18n', 'locales');
const dead = new Set(
  fs.readFileSync(path.join(ROOT, 'scripts', 'unused-keys.txt'), 'utf8').split('\n').map((s) => s.trim()).filter(Boolean),
);

for (const file of fs.readdirSync(LOCALES_DIR).filter((f) => f.endsWith('.json'))) {
  const full = path.join(LOCALES_DIR, file);
  const pack = JSON.parse(fs.readFileSync(full, 'utf8'));
  let removed = 0;
  for (const key of dead) {
    if (key in pack) {
      delete pack[key];
      removed += 1;
    }
  }
  fs.writeFileSync(full, `${JSON.stringify(pack, null, 4)}\n`, 'utf8');
  console.log(`${file}: removed ${removed}, now ${Object.keys(pack).length} keys`);
}

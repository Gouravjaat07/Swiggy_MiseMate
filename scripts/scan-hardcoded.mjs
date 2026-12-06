// Heuristic scan for user-visible hardcoded strings in TSX UI code.
// Run: node scripts/scan-hardcoded.mjs
// Exit 0 when no violations remain (outside ALLOWLIST).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '..');

// Exact strings that are legitimately hardcoded: symbols, brand/entity names,
// machine values, and strings already covered by tests as intentional.
const ALLOWLIST = new Set([
  '—', '–', '-', '·', '•', '/', '|', '+', '×', '✓', '●', '○', '!', '?', ':', '%',
  'MiseMate', 'Swiggy', 'Swiggy MiseMate', 'SIMULATED',
  // Example values that must stay machine-readable, not translated.
  'student@campus.edu', 'STREAK7',
  // Legally required tile attribution; must stay verbatim, not translated.
  'OpenStreetMap',
]);

const UI_DIRS = ['src/components', 'src/pages', 'src/features', 'src/app', 'src/i18n'];
const SKIP_FILES = new Set(['check-locales.mjs']);
const SKIP_ATTRS = new Set(['className', 'class', 'id', 'htmlFor', 'key', 'type', 'name', 'autoComplete',
  'inputMode', 'viewBox', 'fill', 'stroke', 'd', 'width', 'height', 'aria-hidden', 'role', 'method',
  'referrerPolicy', 'loading', 'target', 'rel', 'src', 'href', 'value', 'maxLength', 'rows', 'cols']);

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (full.endsWith('.tsx') && !SKIP_FILES.has(entry.name)) out.push(full);
  }
  return out;
}

function isTechnical(text) {
  const t = text.trim();
  if (!t || ALLOWLIST.has(t)) return true;
  if (!/[A-Za-z\u0900-\u097F]/.test(t)) return true; // no letters
  if (/^[0-9\s.,:+\-×·/()%₹$€£]+$/.test(t)) return true; // pure numbers/symbols
  if (/^[{}\s]*$/.test(t)) return true;
  if (/^[A-Za-z]$/.test(t)) return true; // single-letter code identifier
  if (/^[A-Z][A-Z0-9_]+$/.test(t) && !/\s/.test(t)) return false; // enum literal: flag it (caller allowlists machine values)
  return false;
}

// True when a `>...<` match is code rather than a JSX text node:
// `=> Type<...>` generics, `=> (a < b` comparisons, `{x > 0 && y < ...}`
// expressions, or single-letter identifiers.
function isCodeMatch(text, matchIndex, raw) {
  if (text[matchIndex - 1] === '=') return true;
  const t = raw.trim();
  if (t.startsWith('(')) return true;
  if (/^[A-Za-z]$/.test(t)) return true;
  if (/&&|\|\|/.test(t)) return true;
  return false;
}

export function scanHardcoded() {
  const violations = [];
  for (const dir of UI_DIRS) {
    for (const file of walk(path.join(ROOT, dir))) {
      const text = fs.readFileSync(file, 'utf8');
      const lines = text.split('\n');
      // JSX text nodes: >text< (single-line subset; catches most literals)
      for (const m of text.matchAll(/>([^<>{}\n][^<>{}\n]*)</g)) {
        const raw = m[1];
        if (isTechnical(raw) || isCodeMatch(text, m.index, raw)) continue;
        const line = text.slice(0, m.index).split('\n').length;
        violations.push({ file: path.relative(ROOT, file), line, kind: 'jsx-text', text: raw.trim().slice(0, 120) });
      }
      // Hardcoded JSX string attributes that render text (aria-describedby is
      // an element-ID reference, never visible text).
      for (const m of text.matchAll(/\b(placeholder|aria-label|title|alt)\s*=\s*"([^"]+)"/g)) {
        if (SKIP_ATTRS.has(m[1]) || isTechnical(m[2])) continue;
        const line = text.slice(0, m.index).split('\n').length;
        violations.push({ file: path.relative(ROOT, file), line, kind: `attr:${m[1]}`, text: m[2].slice(0, 120) });
      }
      // String literals fed to UI-state setters: setError('...'),
      // showToast('...'). Sentence-like values (letters + space) are user
      // visible; single words are status codes or keys.
      for (const m of text.matchAll(/\b(setError|showToast|set[A-Z][A-Za-z]*Error)\(\s*(['"`])((?:(?!\2)[^\\\n])+)\2/g)) {
        const raw = m[3];
        if (!/[A-Za-z]/.test(raw) || !/\s/.test(raw)) continue;
        if (raw.length > 150 || isTechnical(raw)) continue;
        const line = text.slice(0, m.index).split('\n').length;
        violations.push({ file: path.relative(ROOT, file), line, kind: 'literal', text: raw.trim().slice(0, 120) });
      }
      void lines;
    }
  }
  return violations;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const violations = scanHardcoded();
  const byFile = new Map();
  for (const v of violations) {
    if (!byFile.has(v.file)) byFile.set(v.file, []);
    byFile.get(v.file).push(v);
  }
  for (const [file, list] of [...byFile.entries()].sort()) {
    console.log(`\n${file} (${list.length})`);
    for (const v of list) console.log(`  L${v.line} [${v.kind}] ${v.text}`);
  }
  console.log(`\nTOTAL: ${violations.length} in ${byFile.size} files`);
  process.exit(violations.length ? 1 : 0);
}

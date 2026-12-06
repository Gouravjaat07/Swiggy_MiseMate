// Locale coverage + usage validator. Run: node scripts/check-locales.mjs [--json]
// Exit 0 when all ready locales are complete; exit 1 otherwise.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '..');
const LOCALES_DIR = path.join(ROOT, 'src', 'i18n', 'locales');
const SRC_DIR = path.join(ROOT, 'src');

// Ready locales must match en.json key-for-key with no English copies.
// Must equal the registry's ready ids (asserted in src/i18n/i18n.test.ts).
export const READY = new Set(['en', 'hi', 'mr', 'hinglish', 'pa', 'bn', 'ta']);

// Keys whose values are unit/format patterns or machine-readable examples,
// identical in every language by design; exempt from the English-copy check.
export const EXEMPT_COPIES = new Set(['admin.slotJsonPh', 'home.deliveryPrice', 'nutrition.proteinEnergy']);

// Per-locale exemptions: Hinglish legitimately keeps recognizable English
// tech terms (Checkout, Cart, Account...). Every other key must differ.
export const EXEMPT_COPIES_BY_LOCALE = {
  hinglish: new Set([
    'nav.orders', 'nav.nutrition', 'nav.language', 'common.cancel', 'common.close',
    'common.active', 'common.off', 'common.skip', 'home.nextAutoOrder', 'home.nextPlannedMeal',
    'home.autoPay', 'home.monthlyBudget', 'home.weeklyBudget', 'home.mealStreak', 'home.foodVariety',
    'home.slot930', 'home.sharedDelivery', 'home.smartTip', 'home.standardDelivery', 'plan.saved',
    'plan.draft', 'plan.autoOrder', 'plan.autoOrderOn', 'plan.messOff', 'nutrition.cuisineMix',
    'streak.title', 'streak.done', 'rewards.title', 'dialog.languageExample', 'plan.hostelMess',
    'plan.campusSlot', 'plan.standardDelivery', 'orders.timeline', 'auth.email', 'auth.password',
    'common.account', 'settings.program', 'settings.timezone', 'settings.diet', 'settings.email',
    'orders.delivery', 'slots.cutoff', 'support.title', 'admin.title', 'admin.overview', 'admin.orders',
    'admin.payments', 'admin.batches', 'admin.slots', 'admin.coupons', 'admin.tickets', 'admin.jobs',
    'admin.users', 'nav.autoOrder', 'nav.admin', 'shell.groupAccount', 'shell.breadcrumb',
    'planState.DRAFT', 'planState.APPROVED', 'planState.SUPERSEDED', 'planState.PAUSED',
    'planState.ARCHIVED', 'plan.modeAi', 'home.cardStreak', 'auto.pageTitle',
    'nav.restaurant', 'nav.checkout', 'dish.demoRating', 'dish.nutrition',
    'restaurant.demoPartner', 'checkout.title', 'checkout.stepPay',
    'checkout.demoWalletName', 'orders.demoWalletName', 'dish.ingredients',
    'checkout.hostel', 'track.timeline', 'discover.minRating', 'admin.colId',
    'admin.couponCode', 'cat.thali', 'cat.chinese', 'cat.snacks', 'cat.southIndian',
    'cat.northIndian', 'diet.veg', 'diet.vegan', 'diet.eggetarian', 'diet.nonVeg',
    'diet.jain', 'spice.medium', 'status.ADMIN', 'status.SYSTEM', 'supcat.ORDER',
    'supcat.STREAK', 'supcat.ACCOUNT', 'pay.methodDemoWallet', 'pay.methodDemoUpi',
    'pay.perOrderSuffix', 'catalog.diet',
  ]),
};

function readLocale(id) {
  return JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, `${id}.json`), 'utf8'));
}

function placeholders(value) {
  return [...value.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
}

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(tsx?|mjs|mts)$/.test(entry.name)) out.push(full);
  }
  return out;
}

// Keys built dynamically via template literals / lookup maps. Each entry is
// verified against the source site named in the comment.
const DYNAMIC_KEEP = [
  // OrdersAndSlotsView: t(`pay.${k}`) over ['perOrder','daily','weekly','monthly']
  'pay.perOrder', 'pay.daily', 'pay.weekly', 'pay.monthly',
  // AdminView: t(`admin.${s}`) over the section list
  'admin.overview', 'admin.orders', 'admin.payments', 'admin.batches', 'admin.slots',
  'admin.coupons', 'admin.tickets', 'admin.audit', 'admin.jobs',
  // CheckoutPage: t(`checkout.step${Cap(s)}`) over ['cart','fulfillment','contact','pay']
  'checkout.stepCart', 'checkout.stepFulfillment', 'checkout.stepContact', 'checkout.stepPay',
];

export function collectUsedKeys(enKeys) {
  const enSet = new Set(enKeys);
  const used = new Set();
  const dynamic = [];
  const roots = [SRC_DIR, path.join(ROOT, 'server'), path.join(ROOT, 'tests'), path.join(ROOT, 'scripts'), path.join(ROOT, 'api')];
  for (const root of roots) {
    if (!fs.existsSync(root)) continue;
    for (const file of walk(root)) {
      if (file.includes(`${path.sep}i18n${path.sep}locales${path.sep}`)) continue;
      if (path.basename(file) === 'check-locales.mjs') continue;
      const text = fs.readFileSync(file, 'utf8');
      for (const m of text.matchAll(/\bt\(\s*['"`]([\w.]+)['"`]/g)) used.add(m[1]);
      // Key literals flowing into t() via typed maps/configs (CODE_KEYS,
      // ROUTES labelKey, MEAL_KEYS, CartToast keys, `as 'x.y'` casts, ...).
      for (const m of text.matchAll(/['"`]([A-Za-z][\w]*\.[\w.]+)['"`]/g)) {
        if (enSet.has(m[1])) used.add(m[1]);
      }
      for (const m of text.matchAll(/\bt\(\s*`[^`]*\$\{/g)) dynamic.push(path.relative(ROOT, file));
      for (const m of text.matchAll(/\bt\(\s*[A-Z][\w.[\]]*\)/g)) dynamic.push(`${path.relative(ROOT, file)}: ${m[0].slice(0, 60)}`);
    }
  }
  for (const key of DYNAMIC_KEEP) {
    if (enSet.has(key)) used.add(key);
  }
  return { used, dynamic: [...new Set(dynamic)] };
}

export function checkLocales() {
  const en = readLocale('en');
  const enKeys = Object.keys(en);
  const files = fs.readdirSync(LOCALES_DIR).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
  const report = { enKeys: enKeys.length, locales: {}, files };
  let ok = true;
  for (const id of files) {
    const pack = readLocale(id);
    const keys = Object.keys(pack);
    const missing = enKeys.filter((k) => !(k in pack));
    const extra = keys.filter((k) => !(k in en));
    const empty = keys.filter((k) => typeof pack[k] !== 'string' || pack[k].trim().length === 0);
    const badPlaceholders = keys.filter((k) =>
      k in en && JSON.stringify(placeholders(pack[k] ?? '')) !== JSON.stringify(placeholders(en[k] ?? '')));
    const englishCopies = id === 'en' ? [] : keys.filter((k) =>
      k in en && pack[k] === en[k] && !EXEMPT_COPIES.has(k) && !EXEMPT_COPIES_BY_LOCALE[id]?.has(k));
    const complete = missing.length === 0 && extra.length === 0 && empty.length === 0 && badPlaceholders.length === 0;
    if (READY.has(id) && (!complete || englishCopies.length > 0)) ok = false;
    report.locales[id] = {
      keys: keys.length, missing, extra, empty, badPlaceholders, englishCopies,
      complete, ready: READY.has(id),
    };
  }
  const { used, dynamic } = collectUsedKeys(enKeys);
  const unknown = [...used].filter((k) => !(k in en)).sort();
  // planState.* keys are indexed by backend plan states (HomePage:
  // t(`planState.${dash.plan.state}`)); the backend enum can produce any of
  // them, so the whole family is always live.
  const unused = enKeys.filter((k) => !used.has(k) && !k.startsWith('planState.')).sort();
  if (unknown.length > 0) ok = false;
  report.usedKeys = used.size;
  report.unknownKeys = unknown;
  report.unusedKeys = unused;
  report.dynamicT = dynamic;
  report.ok = ok;
  return report;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const report = checkLocales();
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`en master keys: ${report.enKeys} | used in src: ${report.usedKeys}`);
    for (const [id, r] of Object.entries(report.locales)) {
      console.log(`${id}: keys=${r.keys} missing=${r.missing.length} extra=${r.extra.length} empty=${r.empty.length} badPlaceholders=${r.badPlaceholders.length} englishCopies=${r.englishCopies.length} complete=${r.complete} ready=${r.ready}`);
    }
    console.log(`unknown keys used in code: ${report.unknownKeys.length}`, report.unknownKeys.slice(0, 20));
    console.log(`unused en keys: ${report.unusedKeys.length}`);
    console.log(`dynamic t() calls: ${report.dynamicT.length}`, report.dynamicT.slice(0, 20));
  }
  process.exit(report.ok ? 0 : 1);
}

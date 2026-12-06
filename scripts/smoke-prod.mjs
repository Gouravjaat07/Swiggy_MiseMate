// Production smoke test: static bundle checks + live HTTP/API checks against
// an already-running production-mode server backed by a DISPOSABLE database.
// Does not start servers or seed data; see docs/PRODUCTION_DEPLOYMENT.md.
//   SMOKE_BASE_URL=http://127.0.0.1:3001 node scripts/smoke-prod.mjs
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');

export function containsDevUrl(text) {
  return /(localhost|127\.0\.0\.1)/.test(String(text || ''));
}

export function scanDistForLocalhost(distDir = path.join(ROOT, 'dist')) {
  const hits = [];
  const files = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(js|html)$/.test(entry.name)) files.push(full);
    }
  };
  if (!fs.existsSync(distDir)) throw new Error(`dist not found at ${distDir}; run npm run build first.`);
  walk(distDir);
  for (const file of files) {
    if (containsDevUrl(fs.readFileSync(file, 'utf8'))) hits.push(path.relative(ROOT, file));
  }
  return hits;
}

const BASE = (process.env.SMOKE_BASE_URL || 'http://127.0.0.1:3001').replace(/\/$/, '');
let failures = 0;
function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail && !ok ? ` — ${detail}` : ''}`);
  if (!ok) failures += 1;
}

async function main() {
  // ---- Static bundle checks (no server needed) ----
  let hits = [];
  try {
    hits = scanDistForLocalhost();
  } catch (err) {
    check('dist bundle exists', false, err.message);
    throw new Error('bundle checks failed');
  }
  check('dist bundle has no localhost/127.0.0.1 references', hits.length === 0, hits.slice(0, 5).join(', '));
  const indexHtml = path.join(ROOT, 'dist', 'index.html');
  check('dist/index.html exists', fs.existsSync(indexHtml));
  const locales = fs.readdirSync(path.join(ROOT, 'src/i18n/locales')).filter((f) => f.endsWith('.json'));
  check('seven locale dictionaries present', locales.length === 7, `found ${locales.length}`);

  // ---- Live server checks ----
  const get = async (p, cookie = '') => {
    const res = await fetch(`${BASE}${p}`, { headers: cookie ? { cookie } : {} });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* html */ }
    const setCookie = res.headers.get('set-cookie') || '';
    return { status: res.status, json, text, setCookie };
  };
  const post = async (p, body, cookie = '', csrf = '') => {
    const headers = { 'content-type': 'application/json' };
    if (cookie) headers.cookie = cookie;
    if (csrf) headers['x-csrf-token'] = csrf;
    const res = await fetch(`${BASE}${p}`, { method: 'POST', headers, body: JSON.stringify(body) });
    const json = await res.json().catch(() => null);
    return { status: res.status, json, setCookie: res.headers.get('set-cookie') || '' };
  };

  let alive = false;
  try {
    const h = await get('/healthz');
    check('GET /healthz', h.status === 200 && h.json?.status === 'ok', `status ${h.status}`);
    alive = h.status === 200;
  } catch (err) {
    check('GET /healthz', false, err.message);
  }
  if (!alive) throw new Error(`server not reachable at ${BASE}`);
  const ready = await get('/readyz');
  check('GET /readyz reports db ready', ready.status === 200 && ready.json?.db === true, JSON.stringify(ready.json));
  const root = await get('/');
  check('GET / serves the app shell', root.status === 200 && /<div id="root"/.test(root.text), `status ${root.status}`);
  const unknown = await get('/api/v1/does-not-exist');
  check('unknown API route is JSON 404', unknown.status === 404 && !!unknown.json?.error, `status ${unknown.status}`);

  const stamp = Date.now().toString(36);
  const reg = await post('/api/v1/auth/register', {
    email: `smoke-${stamp}@example.com`, password: 'SmokeTest!Pass-42',
    displayName: 'Smoke', adultConfirmed: true,
  });
  check('register new user', reg.status === 201, `status ${reg.status} ${JSON.stringify(reg.json)?.slice(0, 120)}`);
  const cookie = [reg.setCookie.split(';')[0]].filter(Boolean).join('; ');
  const csrf = reg.json?.data?.csrfToken || '';
  const cart = await get('/api/v1/cart', cookie);
  check('authenticated GET /api/v1/cart', cart.status === 200 && Array.isArray(cart.json?.data?.lines), `status ${cart.status}`);
  const put = await (async () => {
    const headers = { 'content-type': 'application/json', cookie };
    if (csrf) headers['x-csrf-token'] = csrf;
    const res = await fetch(`${BASE}/api/v1/cart`, { method: 'PUT', headers, body: JSON.stringify({ lines: [], expectedVersion: cart.json?.data?.version || 0 }) });
    return { status: res.status };
  })();
  check('PUT /api/v1/cart with CSRF', put.status === 200, `status ${put.status}`);
  const rests = await get('/api/v1/restaurants', cookie);
  check('catalogue serves restaurants', rests.status === 200 && (rests.json?.data?.items?.length || 0) > 0, `status ${rests.status}`);
  const menu = await get('/api/v1/menu-items?limit=5', cookie);
  check('catalogue serves menu items', menu.status === 200 && (menu.json?.data?.items?.length || 0) > 0, `status ${menu.status}`);

  if (failures > 0) throw new Error(`${failures} smoke check(s) failed`);
  console.log('smoke-prod: all checks passed.');
}

const invoked = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (invoked) {
  main().then(
    () => process.exit(0),
    (err) => { console.error(err?.message || err); process.exit(1); },
  );
}

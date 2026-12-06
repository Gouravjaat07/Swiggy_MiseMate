// Server cart API: persistence, OCC, merge, isolation.
// Requires MONGODB_URI_TEST (or MONGODB_URI). Run: npm run test:integration
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../../server/app.mjs';
import { connectDb, disconnectDb } from '../../server/shared/db/connect.mjs';

const URI = process.env.MONGODB_URI_TEST || process.env.MONGODB_URI;
const app = createApp();
const stamp = Date.now().toString(36);
const PASS = 'Str0ng!Pass-9';

function client() {
  const agent = request.agent(app);
  let csrf = null;
  const wrap = (res) => {
    if (res.body?.data?.csrfToken) csrf = res.body.data.csrfToken;
    return res;
  };
  return {
    get: async (url) => wrap(await agent.get(url)),
    post: async (url, body = {}) => wrap(await agent.post(url).set('X-CSRF-Token', csrf || '').send(body)),
    put: async (url, body = {}) => wrap(await agent.put(url).set('X-CSRF-Token', csrf || '').send(body)),
    del: async (url) => wrap(await agent.delete(url).set('X-CSRF-Token', csrf || '')),
  };
}

const A = client();
const B = client();
const guest = client();
const idA = '0000000000000000000000a1';
const idB = '0000000000000000000000b2';

before(async () => {
  if (!URI) {
    console.warn('SKIP: set MONGODB_URI_TEST to a replica-set URI to run integration tests.');
    return;
  }
  await connectDb(URI, { autoIndex: false });
  const { prepareTestDatabase } = await import('../../server/shared/db/migrateSeedKeyIndexes.mjs');
  await prepareTestDatabase(URI);
  assert.equal((await A.post('/api/v1/auth/register', { email: `ctxa-${stamp}@example.com`, password: PASS, displayName: 'CTX A', adultConfirmed: true })).status, 201);
  assert.equal((await B.post('/api/v1/auth/register', { email: `ctxb-${stamp}@example.com`, password: PASS, displayName: 'CTX B', adultConfirmed: true })).status, 201);
});

after(async () => {
  if (!URI) return;
  await disconnectDb();
});

test('cart starts empty and persists a PUT with versioning', async () => {
  if (!URI) return;
  const empty = await A.get('/api/v1/cart');
  assert.equal(empty.status, 200);
  assert.deepEqual(empty.body.data.lines, []);
  assert.equal(empty.body.data.version, 0);
  const put = await A.put('/api/v1/cart', { lines: [{ menuItemId: idA, quantity: 2 }], expectedVersion: 0 });
  assert.equal(put.status, 200);
  assert.equal(put.body.data.version, 1);
  const again = await A.get('/api/v1/cart');
  assert.deepEqual(again.body.data.lines, [{ menuItemId: idA, quantity: 2 }]);
});

test('stale cart versions conflict without overwriting', async () => {
  if (!URI) return;
  const stale = await A.put('/api/v1/cart', { lines: [{ menuItemId: idB, quantity: 1 }], expectedVersion: 0 });
  assert.equal(stale.status, 409);
  assert.equal(stale.body.error.code, 'CART_VERSION_CONFLICT');
  const kept = await A.get('/api/v1/cart');
  assert.deepEqual(kept.body.data.lines, [{ menuItemId: idA, quantity: 2 }]);
});

test('cart input is strictly validated', async () => {
  if (!URI) return;
  const badId = await A.put('/api/v1/cart', { lines: [{ menuItemId: 'nope', quantity: 1 }], expectedVersion: 1 });
  assert.equal(badId.status, 400);
  const badQty = await A.put('/api/v1/cart', { lines: [{ menuItemId: idA, quantity: 99 }], expectedVersion: 1 });
  assert.equal(badQty.status, 400);
  const extra = await A.put('/api/v1/cart', { lines: [], expectedVersion: 1, pricePaise: 5 });
  assert.equal(extra.status, 400);
});

test('merge unions guest lines and delete clears with a version bump', async () => {
  if (!URI) return;
  const merged = await A.post('/api/v1/cart/merge', { lines: [{ menuItemId: idA, quantity: 5 }, { menuItemId: idB, quantity: 1 }] });
  assert.equal(merged.status, 200);
  assert.deepEqual(merged.body.data.lines, [{ menuItemId: idA, quantity: 5 }, { menuItemId: idB, quantity: 1 }]);
  const cleared = await A.del('/api/v1/cart');
  assert.equal(cleared.status, 200);
  assert.deepEqual(cleared.body.data.lines, []);
  assert.ok(cleared.body.data.version > merged.body.data.version);
});

test('carts are user-isolated and require authentication', async () => {
  if (!URI) return;
  const bEmpty = await B.get('/api/v1/cart');
  assert.equal(bEmpty.status, 200);
  assert.deepEqual(bEmpty.body.data.lines, []);
  const bPut = await B.put('/api/v1/cart', { lines: [{ menuItemId: idB, quantity: 3 }], expectedVersion: 0 });
  assert.equal(bPut.status, 200);
  const aStill = await A.get('/api/v1/cart');
  assert.deepEqual(aStill.body.data.lines, []);
  assert.equal((await guest.get('/api/v1/cart')).status, 401);
  assert.equal((await guest.put('/api/v1/cart', { lines: [], expectedVersion: 0 })).status, 401);
});

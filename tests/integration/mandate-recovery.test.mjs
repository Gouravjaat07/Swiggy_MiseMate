// Mandate lifecycle + 409 recovery against a real MongoDB replica set.
// Requires MONGODB_URI_TEST (or MONGODB_URI). Run: npm run test:integration
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../../server/app.mjs';
import { connectDb, disconnectDb } from '../../server/shared/db/connect.mjs';

const URI = process.env.MONGODB_URI_TEST || process.env.MONGODB_URI;
const app = createApp();
const stamp = Date.now().toString(36);
const emailA = `mda-${stamp}@example.com`;
const emailB = `mdb-${stamp}@example.com`;
const PASS = 'Str0ng!Pass-1';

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
  };
}

const A = client();
const B = client();
let campusId;
let methodA1;
let methodA2;
let mandateId;

const caps = (paymentMethodId) => ({
  paymentMethodId, dailyCapPaise: 200000, weeklyCapPaise: 500000, monthlyCapPaise: 1500000,
  perOrderCapPaise: 60000, consentVersion: 'mandate-demo-v1', consentConfirmed: true,
});

before(async () => {
  if (!URI) {
    console.warn('SKIP: set MONGODB_URI_TEST to a replica-set URI to run integration tests.');
    return;
  }
  await connectDb(URI, { autoIndex: false });
  const { prepareTestDatabase } = await import('../../server/shared/db/migrateSeedKeyIndexes.mjs');
  await prepareTestDatabase(URI);
  const { Campus } = await import('../../server/modules/catalog/campus.model.mjs');
  const campus = await Campus.create({ name: `MD-${stamp}`, slug: `md-${stamp}`, timeZone: 'Asia/Kolkata', status: 'ACTIVE', isDemo: true });
  campusId = String(campus._id);
  assert.equal((await A.post('/api/v1/auth/register', { email: emailA, password: PASS, displayName: 'MD A', campusId, adultConfirmed: true })).status, 201);
  assert.equal((await B.post('/api/v1/auth/register', { email: emailB, password: PASS, displayName: 'MD B', campusId, adultConfirmed: true })).status, 201);
  const m1 = await A.post('/api/v1/payments/methods', { methodType: 'DEMO_WALLET', nickname: 'Wallet A' });
  const m2 = await A.post('/api/v1/payments/methods', { methodType: 'DEMO_UPI', nickname: 'UPI A' });
  assert.equal(m1.status, 201);
  assert.equal(m2.status, 201);
  methodA1 = m1.body.data.item._id;
  methodA2 = m2.body.data.item._id;
});

after(async () => {
  if (!URI) return;
  const { User } = await import('../../server/modules/auth/user.model.mjs');
  const users = await User.find({ emailNormalized: { $in: [emailA, emailB] } }).select('_id').lean();
  const ids = users.map((u) => u._id);
  for (const m of [
    '../../server/modules/auth/user.model.mjs', '../../server/modules/auth/session.model.mjs',
    '../../server/modules/users/profile.model.mjs', '../../server/modules/users/preferences.model.mjs',
    '../../server/modules/users/consent.model.mjs',
    '../../server/modules/payments/paymentMethod.model.mjs', '../../server/modules/payments/mockMandate.model.mjs',
  ]) {
    const mod = await import(m);
    const Model = Object.values(mod).find((v) => v && v.deleteMany);
    if (Model && ids.length > 0) {
      // eslint-disable-next-line no-await-in-loop
      await Model.deleteMany({ $or: [{ userId: { $in: ids } }, { _id: { $in: ids } }] }).exec();
    }
  }
  const { Campus } = await import('../../server/modules/catalog/campus.model.mjs');
  await Campus.deleteMany({ slug: `md-${stamp}` });
  await disconnectDb();
});

test('mandate create, current retrieval and duplicate 409', async () => {
  if (!URI) return;
  const none = await A.get('/api/v1/payments/mandates/current');
  assert.equal(none.status, 200);
  assert.equal(none.body.data.item, null);
  const created = await A.post('/api/v1/payments/mandates', caps(methodA1));
  assert.equal(created.status, 201);
  assert.equal(created.body.data.item.status, 'ACTIVE');
  mandateId = created.body.data.item._id;
  const cur = await A.get('/api/v1/payments/mandates/current');
  assert.equal(cur.body.data.item._id, mandateId);
  // Same method and other method both conflict: uniqueness is per user.
  assert.equal((await A.post('/api/v1/payments/mandates', caps(methodA1))).status, 409);
  const other = await A.post('/api/v1/payments/mandates', caps(methodA2));
  assert.equal(other.status, 409);
  assert.match(other.body.error.message, /already exists/);
  const still = await A.get('/api/v1/payments/mandates/current');
  assert.equal(still.body.data.item._id, mandateId);
});

test('suspend blocks checkout use; activate restores it', async () => {
  if (!URI) return;
  const susp = await A.post(`/api/v1/payments/mandates/${mandateId}/suspend`, {});
  assert.equal(susp.status, 200);
  assert.equal(susp.body.data.item.status, 'SUSPENDED');
  // Suspended still blocks creation (contract B).
  assert.equal((await A.post('/api/v1/payments/mandates', caps(methodA2))).status, 409);
  const act = await A.post(`/api/v1/payments/mandates/${mandateId}/activate`, {});
  assert.equal(act.status, 200);
  assert.equal(act.body.data.item.status, 'ACTIVE');
});

test('explicit revoke retires history and unblocks replacement', async () => {
  if (!URI) return;
  const rev = await A.post(`/api/v1/payments/mandates/${mandateId}/revoke`, { reason: 'SWITCH_METHOD' });
  assert.equal(rev.status, 200);
  assert.equal(rev.body.data.item.status, 'REVOKED');
  const replacement = await A.post('/api/v1/payments/mandates', caps(methodA2));
  assert.equal(replacement.status, 201);
  mandateId = replacement.body.data.item._id;
  const { MockMandate } = await import('../../server/modules/payments/mockMandate.model.mjs');
  const { User } = await import('../../server/modules/auth/user.model.mjs');
  const user = await User.findOne({ emailNormalized: emailA }).lean().exec();
  const all = await MockMandate.find({ userId: user._id }).sort({ createdAt: 1 }).lean().exec();
  assert.equal(all.length, 2);
  assert.deepEqual(all.map((m) => m.status), ['REVOKED', 'ACTIVE']);
});

test('cross-user mandate access is denied', async () => {
  if (!URI) return;
  assert.equal((await B.post(`/api/v1/payments/mandates/${mandateId}/revoke`, {})).status, 404);
  assert.equal((await B.post(`/api/v1/payments/mandates/${mandateId}/suspend`, {})).status, 404);
  const bCur = await B.get('/api/v1/payments/mandates/current');
  assert.equal(bCur.body.data.item, null);
});

test('concurrent creation yields exactly one mandate', async () => {
  if (!URI) return;
  const mB = await B.post('/api/v1/payments/methods', { methodType: 'DEMO_WALLET', nickname: 'Wallet B' });
  const [r1, r2] = await Promise.all([
    B.post('/api/v1/payments/mandates', caps(mB.body.data.item._id)),
    B.post('/api/v1/payments/mandates', caps(mB.body.data.item._id)),
  ]);
  const statuses = [r1.status, r2.status].sort();
  assert.deepEqual(statuses, [201, 409]);
});

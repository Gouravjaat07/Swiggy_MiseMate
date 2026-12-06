// Regression coverage for optional-unique seedKey indexes and the legacy
// sparse-index migration. Runs against MONGODB_URI_TEST only.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { connectDb, disconnectDb } from '../../server/shared/db/connect.mjs';
import { migrateSeedKeyIndexes, prepareTestDatabase, findMandateConflicts, reconcileMandateDuplicates } from '../../server/shared/db/migrateSeedKeyIndexes.mjs';
import { Campus } from '../../server/modules/catalog/campus.model.mjs';
import { MockMandate } from '../../server/modules/payments/mockMandate.model.mjs';

const URI = process.env.MONGODB_URI_TEST || process.env.MONGODB_URI;
const stamp = Date.now().toString(36);
const slugs = [];

async function makeCampus(slugSuffix, seedKeyField) {
  const slug = `rg-${stamp}-${slugSuffix}`;
  slugs.push(slug);
  return Campus.create({
    name: `RG ${slug}`, slug, timeZone: 'Asia/Kolkata', status: 'ACTIVE', isDemo: true,
    ...seedKeyField,
  });
}

before(async () => {
  if (!URI) {
    console.warn('SKIP: set MONGODB_URI_TEST to a replica-set URI to run integration tests.');
    return;
  }
  await connectDb(URI, { autoIndex: false });
  await prepareTestDatabase(URI);
});

after(async () => {
  if (!URI) return;
  await Campus.deleteMany({ slug: { $in: slugs } }).exec();
  await MockMandate.deleteMany({ consentVersion: `rg-${stamp}` }).exec();
  await disconnectDb();
});

const needDb = () => { if (!URI) test.skip('requires MONGODB_URI_TEST'); };

test('multiple campuses with missing seedKey can be created', async () => {
  needDb(); if (!URI) return;
  const a = await makeCampus('a');
  const b = await makeCampus('b');
  assert.notEqual(String(a._id), String(b._id));
  assert.equal(a.seedKey, undefined);
});

test('multiple campuses with null seedKey can be created', async () => {
  needDb(); if (!URI) return;
  const a = await makeCampus('c', { seedKey: null });
  const b = await makeCampus('d', { seedKey: null });
  assert.notEqual(String(a._id), String(b._id));
});

test('duplicate non-empty seedKey values are rejected', async () => {
  needDb(); if (!URI) return;
  await makeCampus('e', { seedKey: `rgdup-${stamp}` });
  await assert.rejects(
    makeCampus('f', { seedKey: `rgdup-${stamp}` }),
    (err) => err?.code === 11000,
  );
});

test('different non-empty seedKey values are accepted', async () => {
  needDb(); if (!URI) return;
  const a = await makeCampus('g', { seedKey: `rgx-${stamp}` });
  const b = await makeCampus('h', { seedKey: `rgy-${stamp}` });
  assert.notEqual(String(a._id), String(b._id));
});

test('migration is idempotent and enforces the partial-unique contract', async () => {
  needDb(); if (!URI) return;
  const first = await migrateSeedKeyIndexes(URI);
  const second = await migrateSeedKeyIndexes(URI);
  assert.ok(first.length > 0 && second.length > 0);
  assert.ok(second.every((r) => r.action === 'already-ok'));
  const indexes = await Campus.collection.listIndexes().toArray();
  const seedKey = indexes.find((ix) => ix.name === 'seedKey_1');
  assert.ok(seedKey);
  assert.equal(seedKey.unique, true);
  assert.deepEqual(seedKey.partialFilterExpression, { seedKey: { $type: 'string' } });
  // Mandate index keeps the one-current-mandate constraint (contract B).
  const mIdx = await MockMandate.collection.listIndexes().toArray();
  assert.equal(mIdx.filter((ix) => ix.name === 'userId_1_status_1').length, 0);
  const single = mIdx.filter((ix) => ix.name === 'userId_1');
  assert.equal(single.length, 1);
  assert.equal(single[0].unique, true);
  assert.deepEqual(single[0].partialFilterExpression, { status: { $in: ['ACTIVE', 'SUSPENDED'] } });
  const userId = new mongoose.Types.ObjectId();
  const methodId = new mongoose.Types.ObjectId();
  const base = {
    userId, paymentMethodId: methodId, status: 'ACTIVE',
    dailyCapPaise: 100, weeklyCapPaise: 100, monthlyCapPaise: 100, perOrderCapPaise: 100,
    consentVersion: `rg-${stamp}`, consentedAt: new Date(),
  };
  await MockMandate.create(base);
  await assert.rejects(MockMandate.create({ ...base }), (err) => err?.code === 11000);
});

function mandateDoc(userId, status) {
  return {
    userId, paymentMethodId: new mongoose.Types.ObjectId(), status,
    dailyCapPaise: 100, weeklyCapPaise: 100, monthlyCapPaise: 100, perOrderCapPaise: 100,
    consentVersion: `rg-${stamp}`, consentedAt: new Date(),
  };
}

test('multiple historical mandates per user are retained', async () => {
  needDb(); if (!URI) return;
  const userId = new mongoose.Types.ObjectId();
  await MockMandate.create(mandateDoc(userId, 'REVOKED'));
  await MockMandate.create(mandateDoc(userId, 'REVOKED'));
  await MockMandate.create(mandateDoc(userId, 'EXPIRED'));
  await MockMandate.create(mandateDoc(userId, 'ACTIVE'));
  const count = await MockMandate.countDocuments({ userId }).exec();
  assert.equal(count, 4);
});

test('suspended counts as held: ACTIVE+SUSPENDED cannot coexist', async () => {
  needDb(); if (!URI) return;
  const userId = new mongoose.Types.ObjectId();
  await MockMandate.create(mandateDoc(userId, 'ACTIVE'));
  await assert.rejects(
    MockMandate.create(mandateDoc(userId, 'SUSPENDED')),
    (err) => err?.code === 11000,
  );
  const userId2 = new mongoose.Types.ObjectId();
  await MockMandate.create(mandateDoc(userId2, 'SUSPENDED'));
  await assert.rejects(
    MockMandate.create(mandateDoc(userId2, 'ACTIVE')),
    (err) => err?.code === 11000,
  );
});

test('revocation frees the slot for a replacement mandate', async () => {
  needDb(); if (!URI) return;
  const userId = new mongoose.Types.ObjectId();
  const first = await MockMandate.create(mandateDoc(userId, 'ACTIVE'));
  await MockMandate.updateOne({ _id: first._id }, { $set: { status: 'REVOKED', revokedAt: new Date() } }).exec();
  const second = await MockMandate.create(mandateDoc(userId, 'ACTIVE'));
  assert.notEqual(String(first._id), String(second._id));
});

test('duplicate detection matches the exact partial-filter semantics', async () => {
  needDb(); if (!URI) return;
  const userId = new mongoose.Types.ObjectId();
  await MockMandate.create(mandateDoc(userId, 'REVOKED'));
  await MockMandate.create(mandateDoc(userId, 'EXPIRED'));
  await MockMandate.create(mandateDoc(userId, 'ACTIVE'));
  const clean = await findMandateConflicts();
  assert.ok(!clean.some((g) => String(g._id) === String(userId)));
  // Force a genuine conflict by dropping the constraint, then reconcile.
  await MockMandate.collection.dropIndex('userId_1');
  await MockMandate.create(mandateDoc(userId, 'SUSPENDED'));
  const found = await findMandateConflicts();
  const group = found.find((g) => String(g._id) === String(userId));
  assert.ok(group);
  assert.equal(group.n, 2);
  assert.deepEqual([...group.statuses].sort(), ['ACTIVE', 'SUSPENDED']);
  const { conflictsFound, reconciled } = await reconcileMandateDuplicates(URI);
  assert.ok(conflictsFound >= 1);
  assert.ok(reconciled.length >= 1);
  const remaining = await MockMandate.find({ userId, status: { $in: ['ACTIVE', 'SUSPENDED'] } }).exec();
  assert.equal(remaining.length, 1);
  const expired = await MockMandate.find({ userId, status: 'EXPIRED', revokeReason: 'MIGRATION_DEDUP_KEEP_NEWEST' }).exec();
  assert.equal(expired.length, 1);
  // Restore the constraint for the rest of the suite.
  await migrateSeedKeyIndexes(URI);
  const indexes = await MockMandate.collection.listIndexes().toArray();
  assert.ok(indexes.some((ix) => ix.name === 'userId_1' && ix.unique));
});

test('reconciliation refuses non-test database URIs', async () => {
  needDb(); if (!URI) return;
  await assert.rejects(
    reconcileMandateDuplicates('mongodb://127.0.0.1:27017/some-other-db'),
    /Refusing to drop\/replace indexes|MONGODB_URI_TEST/,
  );
});

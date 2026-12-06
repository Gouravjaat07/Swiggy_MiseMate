import mongoose from 'mongoose';
import { Campus } from '../../modules/catalog/campus.model.mjs';
import { Restaurant } from '../../modules/catalog/restaurant.model.mjs';
import { PickupPoint } from '../../modules/catalog/pickupPoint.model.mjs';
import { MenuItem } from '../../modules/catalog/menuItem.model.mjs';
import { DeliverySlot } from '../../modules/delivery/deliverySlot.model.mjs';
import { Coupon } from '../../modules/rewards/coupon.model.mjs';
import { MockMandate } from '../../modules/payments/mockMandate.model.mjs';
import { createAllIndexes } from './models.mjs';

// One-time, idempotent repair for indexes created under older schema options:
//  1. seedKey_1 was { unique, sparse } → explicit nulls collided (E11000).
//     Desired: unique + partial (string seedKeys only).
//  2. mockMandates userId_1_status_1 may exist as a plain index from the old
//     duplicate declaration → normalize to the partial-unique constraint.
// Never drops collections or documents — only replaces the named index.
const SEEDKEY_TARGETS = [Campus, Restaurant, PickupPoint, MenuItem, DeliverySlot, Coupon];
const SEEDKEY_FILTER = { seedKey: { $type: 'string' } };
const MANDATE_FILTER = { status: { $in: ['ACTIVE', 'SUSPENDED'] } };

function sameFilter(a, b) {
  return JSON.stringify(a || null) === JSON.stringify(b || null);
}

export function assertTestDatabase(uri) {
  const testUri = (process.env.MONGODB_URI_TEST || '').trim();
  if (!testUri || (uri || '').trim() !== testUri) {
    throw new Error(
      'Refusing to drop/replace indexes: migration targets MONGODB_URI_TEST only. ' +
      'Set MONGODB_URI_TEST to the test database URI.',
    );
  }
}

async function duplicateStrings(Model, field, match = {}) {
  const rows = await Model.aggregate([
    { $match: { ...match, [field]: { $type: 'string' } } },
    { $group: { _id: `$${field}`, n: { $sum: 1 } } },
    { $match: { n: { $gt: 1 } } },
    { $limit: 5 },
  ]).exec();
  return rows;
}

async function replaceIndex({ Model, indexName, keySpec, desiredOptions, duplicateCheck, uri }) {
  const collection = Model.collection;
  const indexes = await collection.listIndexes().toArray().catch((err) => {
    if (err?.codeName === 'NamespaceNotFound') return [];
    throw err;
  });
  const current = indexes.find((ix) => ix.name === indexName);
  if (current && current.unique && sameFilter(current.partialFilterExpression, desiredOptions.partialFilterExpression)) {
    return { collection: collection.collectionName, action: 'already-ok' };
  }
  if (current) {
    // Destructive step (drop) — test database only.
    assertTestDatabase(uri);
    const dups = await duplicateCheck();
    if (dups.length > 0) {
      throw new Error(
        `Refusing to migrate ${collection.collectionName}.${indexName}: duplicate keys exist: ` +
        JSON.stringify(dups.map((d) => d._id)),
      );
    }
    await collection.dropIndex(indexName).catch((err) => {
      if (err?.codeName === 'IndexNotFound') return;
      throw err;
    });
  }
  try {
    await collection.createIndex(keySpec, { name: indexName, ...desiredOptions });
  } catch (err) {
    if (err?.codeName === 'IndexOptionsConflict' || err?.code === 85) {
      // Lost a race with another creator; re-verify below.
    } else if (err?.codeName !== 'IndexAlreadyExists') {
      throw err;
    }
  }
  const after = await collection.listIndexes().toArray();
  const created = after.find((ix) => ix.name === indexName);
  if (!created || !created.unique || !sameFilter(created.partialFilterExpression, desiredOptions.partialFilterExpression)) {
    throw new Error(`Migration verification failed for ${collection.collectionName}.${indexName}`);
  }
  return { collection: collection.collectionName, action: current ? 'replaced' : 'created' };
}

export async function migrateSeedKeyIndexes(uri) {
  const report = [];
  for (const Model of SEEDKEY_TARGETS) {
    // eslint-disable-next-line no-await-in-loop
    const r = await replaceIndex({
      Model,
      indexName: 'seedKey_1',
      keySpec: { seedKey: 1 },
      desiredOptions: { unique: true, partialFilterExpression: SEEDKEY_FILTER },
      duplicateCheck: () => duplicateStrings(Model, 'seedKey'),
      uri,
    });
    report.push(r);
  }
  report.push(await migrateMandateIndex(uri));
  return report;
}

// Read-only conflict probe using the EXACT semantics of the mandate index:
// unique on {userId}, partial filter {status: {$in: [ACTIVE, SUSPENDED]}}.
// A userId group violates the constraint iff it holds 2+ qualifying docs.
export async function findMandateConflicts() {
  return MockMandate.aggregate([
    { $match: { status: { $in: ['ACTIVE', 'SUSPENDED'] } } },
    {
      $group: {
        _id: '$userId',
        n: { $sum: 1 },
        statuses: { $push: '$status' },
        oldestCreatedAt: { $min: '$createdAt' },
        newestUpdatedAt: { $max: '$updatedAt' },
      },
    },
    { $match: { n: { $gt: 1 } } },
    { $sort: { _id: 1 } },
  ]).exec();
}

export function maskId(id) {
  const s = String(id || '');
  return s.length <= 8 ? `${s.slice(0, 2)}…` : `${s.slice(0, 4)}…${s.slice(-2)}`;
}

// Deterministic, history-preserving reconciliation for the TEST database only:
// per conflicting user, keep the most recently updated current mandate and
// transition the rest to EXPIRED (terminal, outside the partial filter).
// Nothing is ever deleted. Refuses non-test URIs before touching data.
export async function reconcileMandateDuplicates(uri) {
  assertTestDatabase(uri);
  const conflicts = await findMandateConflicts();
  const reconciled = [];
  for (const group of conflicts) {
    // eslint-disable-next-line no-await-in-loop
    const docs = await MockMandate.find({
      userId: group._id, status: { $in: ['ACTIVE', 'SUSPENDED'] },
    }).sort({ updatedAt: -1, _id: -1 }).select('_id status updatedAt').exec();
    const [keeper, ...extras] = docs;
    if (!keeper || extras.length === 0) continue;
    // eslint-disable-next-line no-await-in-loop
    await MockMandate.updateMany(
      { _id: { $in: extras.map((d) => d._id) } },
      { $set: { status: 'EXPIRED', revokeReason: 'MIGRATION_DEDUP_KEEP_NEWEST' } },
    ).exec();
    reconciled.push({
      user: maskId(group._id),
      kept: String(keeper._id),
      keptStatus: keeper.status,
      expired: extras.length,
      hadStatuses: group.statuses,
    });
  }
  return { conflictsFound: conflicts.length, reconciled };
}

async function migrateMandateIndex(uri) {
  const collection = MockMandate.collection;
  const name = 'userId_1';
  const legacy = 'userId_1_status_1';
  const desiredOptions = { unique: true, partialFilterExpression: MANDATE_FILTER };
  const indexes = await collection.listIndexes().toArray().catch((err) => {
    if (err?.codeName === 'NamespaceNotFound') return [];
    throw err;
  });
  const current = indexes.find((ix) => ix.name === name);
  const legacyIx = indexes.find((ix) => ix.name === legacy);
  if (current && current.unique && sameFilter(current.partialFilterExpression, MANDATE_FILTER) && !legacyIx) {
    return { collection: collection.collectionName, action: 'already-ok' };
  }
  // Destructive steps below — test database only.
  assertTestDatabase(uri);
  if (legacyIx) {
    await collection.dropIndex(legacy).catch((err) => {
      if (err?.codeName === 'IndexNotFound') return;
      throw err;
    });
  }
  const { reconciled } = await reconcileMandateDuplicates(uri);
  try {
    await collection.createIndex({ userId: 1 }, { name, ...desiredOptions });
  } catch (err) {
    if (err?.codeName === 'IndexOptionsConflict' || err?.code === 85) {
      // Lost a race with another creator; re-verify below.
    } else if (err?.codeName !== 'IndexAlreadyExists') {
      throw err;
    }
  }
  const after = await collection.listIndexes().toArray();
  const created = after.find((ix) => ix.name === name);
  if (!created || !created.unique || !sameFilter(created.partialFilterExpression, MANDATE_FILTER)) {
    throw new Error(`Migration verification failed for ${collection.collectionName}.${name}`);
  }
  return { collection: collection.collectionName, action: legacyIx ? 'replaced' : 'created', reconciled };
}

// Test setup helper: migrate legacy indexes, then build every schema index
// explicitly (callers connect with autoIndex:false for deterministic order).
export async function prepareTestDatabase(uri) {
  const report = await migrateSeedKeyIndexes(uri);
  await createAllIndexes();
  return report;
}

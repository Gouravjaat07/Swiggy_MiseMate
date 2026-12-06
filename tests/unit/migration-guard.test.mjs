// Guard + helper coverage for the index migration (no database needed).
import test from 'node:test';
import assert from 'node:assert/strict';
import { assertTestDatabase, maskId } from '../../server/shared/db/migrateSeedKeyIndexes.mjs';

test('migration guard accepts only the exact test-database URI', () => {
  const saved = process.env.MONGODB_URI_TEST;
  try {
    process.env.MONGODB_URI_TEST = 'mongodb://127.0.0.1:27017/testdb';
    assert.doesNotThrow(() => assertTestDatabase('mongodb://127.0.0.1:27017/testdb'));
    assert.doesNotThrow(() => assertTestDatabase('  mongodb://127.0.0.1:27017/testdb  '));
    assert.throws(() => assertTestDatabase('mongodb://127.0.0.1:27017/otherdb'), /MONGODB_URI_TEST/);
    assert.throws(() => assertTestDatabase(''), /MONGODB_URI_TEST/);
    assert.throws(() => assertTestDatabase(undefined), /MONGODB_URI_TEST/);
    delete process.env.MONGODB_URI_TEST;
    assert.throws(() => assertTestDatabase('mongodb://127.0.0.1:27017/testdb'), /MONGODB_URI_TEST/);
  } finally {
    if (saved === undefined) delete process.env.MONGODB_URI_TEST;
    else process.env.MONGODB_URI_TEST = saved;
  }
});

test('maskId never exposes full identifiers', () => {
  assert.equal(maskId('6b1454d2df37e9703e2aa61d').includes('6b1454d2df37e9703e2aa61d'), false);
  assert.equal(maskId('6b1454d2df37e9703e2aa61d'), '6b14…1d');
  assert.equal(maskId(''), '…');
  assert.equal(maskId(null), '…');
});

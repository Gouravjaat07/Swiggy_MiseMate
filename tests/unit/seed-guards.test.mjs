// Seed-guard unit tests: the demo seed must only touch an explicitly resolved
// development/demo database. No database connection required.
import test from 'node:test';
import assert from 'node:assert/strict';
import { assertSeedAllowed, resolveDbName } from '../../scripts/seed-guards.mjs';

const DEV_URI = 'mongodb://127.0.0.1:27017/swiggy_misemate';
const DEV_SRV = 'mongodb+srv://user:pass@cluster.example.net/swiggy_misemate?retryWrites=true&w=majority';
const TEST_URI = 'mongodb://127.0.0.1:27017/swiggy_misemate_test';

test('seed guard resolves mongodb:// URI with database path', () => {
  assert.equal(assertSeedAllowed({ nodeEnv: 'development', mongodbUri: DEV_URI }), 'swiggy_misemate');
});

test('seed guard resolves mongodb+srv:// URI with database path and query', () => {
  assert.equal(assertSeedAllowed({ nodeEnv: 'development', mongodbUri: DEV_SRV }), 'swiggy_misemate');
});

test('seed guard tolerates percent-encoded credentials', () => {
  const uri = 'mongodb://user:p%40ss%2Fword@127.0.0.1:27017/swiggy_misemate?authSource=admin';
  assert.equal(assertSeedAllowed({ nodeEnv: 'development', mongodbUri: uri }), 'swiggy_misemate');
});

test('seed guard requires explicit MONGODB_DB_NAME when the URI has no path', () => {
  const noPath = 'mongodb+srv://user:pass@cluster.example.net/?retryWrites=true&w=majority';
  assert.equal(
    assertSeedAllowed({ nodeEnv: 'development', mongodbUri: noPath, dbName: 'swiggy_misemate' }),
    'swiggy_misemate',
  );
  assert.equal(
    assertSeedAllowed({ nodeEnv: 'development', mongodbUri: 'mongodb://127.0.0.1:27017/', dbName: 'devdb' }),
    'devdb',
  );
});

test('seed guard refuses a missing database name without defaulting to test', () => {
  const noPath = 'mongodb+srv://user:pass@cluster.example.net/?retryWrites=true&w=majority';
  assert.throws(
    () => assertSeedAllowed({ nodeEnv: 'development', mongodbUri: noPath }),
    /no database name could be resolved/,
  );
  assert.throws(
    () => assertSeedAllowed({ nodeEnv: 'development', mongodbUri: '' }),
    /MONGODB_URI is empty/,
  );
  assert.throws(
    () => assertSeedAllowed({ nodeEnv: 'development' }),
    /MONGODB_URI is empty/,
  );
});

test('seed guard refuses explicit/URI database mismatch', () => {
  assert.throws(
    () => assertSeedAllowed({ nodeEnv: 'development', mongodbUri: DEV_URI, dbName: 'other_db' }),
    /no database name could be resolved/,
  );
});

test('seed guard refuses production and test environments', () => {
  assert.throws(
    () => assertSeedAllowed({ nodeEnv: 'production', mongodbUri: DEV_URI }),
    /production/,
  );
  assert.throws(
    () => assertSeedAllowed({ nodeEnv: 'test', mongodbUri: DEV_URI }),
    /NODE_ENV=test/,
  );
});

test('seed guard refuses test databases by name and by URI equality', () => {
  assert.throws(
    () => assertSeedAllowed({ nodeEnv: 'development', mongodbUri: TEST_URI }),
    /test database "swiggy_misemate_test"/,
  );
  assert.throws(
    () => assertSeedAllowed({ nodeEnv: 'development', mongodbUri: DEV_URI, mongodbUriTest: DEV_URI }),
    /equals MONGODB_URI_TEST/,
  );
  assert.throws(
    () => assertSeedAllowed({ nodeEnv: 'development', mongodbUri: 'mongodb://h/mytestdb' }),
    /test database/,
  );
});

test('seed guard provisions the exact name the API connector resolves', () => {
  // Same inputs through the shared resolver: identical outcome by construction.
  const viaGuard = assertSeedAllowed({ nodeEnv: 'development', mongodbUri: DEV_SRV });
  const viaShared = resolveDbName({ mongodbUri: DEV_SRV, explicitDbName: '' });
  assert.equal(viaGuard, viaShared);
});

// Guards for the demo-catalog seed. Built on the shared database resolver so
// the seed provably targets the EXACT SAME database the API would connect to.
// The seed must only ever touch a development or demo database: never
// production, never the integration-test database. All messages are
// credential-free (database names only, never URIs).
import { resolveDbName } from '../server/shared/db/dbName.mjs';

export { resolveDbName };

function looksLikeTestDb(name) {
  const n = String(name || '').toLowerCase();
  return n === '' || n === 'test' || n.includes('test') || n.endsWith('_test') || n.endsWith('-test');
}

// Explicit production-bootstrap guard. Unlike assertSeedAllowed, this permits
// seeding a production database ONLY when the operator names the exact target
// database and provides the explicit confirmation phrase. Still always refuses
// the integration-test database. All messages are credential-free.
export function assertDeploySeedAllowed({
  nodeEnv = '', mongodbUri = '', dbName = '', mongodbUriTest = '',
  target = '', confirm = '',
} = {}) {
  const env = String(nodeEnv || '').toLowerCase();
  if (env === 'test') {
    throw new Error('catalog deploy seed refuses to run with NODE_ENV=test.');
  }
  if (!mongodbUri) {
    throw new Error('catalog deploy seed refuses to run: MONGODB_URI is empty or unrecognized.');
  }
  if (mongodbUriTest && mongodbUri === mongodbUriTest) {
    throw new Error('catalog deploy seed refuses to run: MONGODB_URI equals MONGODB_URI_TEST.');
  }
  let resolved;
  try {
    resolved = resolveDbName({ mongodbUri, explicitDbName: dbName });
  } catch {
    throw new Error(
      'catalog deploy seed refuses to run: no database name could be resolved. ' +
      'Set MONGODB_DB_NAME or include a database path in MONGODB_URI.',
    );
  }
  if (looksLikeTestDb(resolved)) {
    throw new Error(`catalog deploy seed refuses to run against the test database "${resolved}".`);
  }
  if (!target || target !== resolved) {
    throw new Error(
      `catalog deploy seed refuses to run: CATALOG_SEED_TARGET must exactly equal the resolved database "${resolved}".`,
    );
  }
  if (confirm !== 'I-UNDERSTAND') {
    throw new Error('catalog deploy seed refuses to run: set CATALOG_SEED_CONFIRM=I-UNDERSTAND to confirm.');
  }
  return resolved;
}

// Throws with a safe (credential-free) message when seeding is not allowed.
// Returns the resolved target database name (name only, never the URI).
export function assertSeedAllowed({ nodeEnv = '', mongodbUri = '', dbName = '', mongodbUriTest = '' } = {}) {
  const env = String(nodeEnv || '').toLowerCase();
  if (env === 'production') {
    throw new Error('seed:demo refuses to run in production.');
  }
  if (env === 'test') {
    throw new Error('seed:demo refuses to run with NODE_ENV=test; integration tests use their own fixtures.');
  }
  if (!mongodbUri) {
    throw new Error('seed:demo refuses to run: MONGODB_URI is empty or unrecognized.');
  }
  if (mongodbUriTest && mongodbUri === mongodbUriTest) {
    throw new Error('seed:demo refuses to run: MONGODB_URI equals MONGODB_URI_TEST.');
  }
  let resolved;
  try {
    resolved = resolveDbName({ mongodbUri, explicitDbName: dbName });
  } catch {
    throw new Error(
      'seed:demo refuses to run: no database name could be resolved. ' +
      'Set MONGODB_DB_NAME or include a database path in MONGODB_URI.',
    );
  }
  if (looksLikeTestDb(resolved)) {
    throw new Error(`seed:demo refuses to run against the test database "${resolved}".`);
  }
  return resolved;
}

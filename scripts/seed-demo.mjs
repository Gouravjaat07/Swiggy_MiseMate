// Idempotent demo-catalog seed. Ports the useful mock catalog from
// src/data/seedData.ts into MongoDB. NEVER creates users, mandates or payments.
// Refuses to run in production or against the test database.
import 'dotenv/config';
import { connectDb, disconnectDb } from '../server/shared/db/connect.mjs';
import { assertSeedAllowed } from './seed-guards.mjs';
import { resolveCampusAnchor, runCatalogSeed } from './catalog-seed.mjs';

async function main() {
  const dbName = assertSeedAllowed({
    nodeEnv: process.env.NODE_ENV,
    mongodbUri: process.env.MONGODB_URI,
    dbName: process.env.MONGODB_DB_NAME,
    mongodbUriTest: process.env.MONGODB_URI_TEST,
  });
  console.log(`seed:demo target database: ${dbName}`);
  // Same URI plus the guard-resolved name: identical resolution to the API.
  await connectDb(process.env.MONGODB_URI, { dbName });
  try {
    await runCatalogSeed({ anchor: resolveCampusAnchor() });
    console.log('seed:demo complete (idempotent; no users created).');
  } finally {
    await disconnectDb();
  }
}

main().then(
  () => process.exit(0),
  (err) => { console.error(err?.message || err); process.exit(1); },
);

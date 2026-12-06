// One-time (or periodic slot-refresh) production catalogue bootstrap. Runs the
// SAME idempotent upserts as seed:demo against an explicitly confirmed
// database. Never drops data, never creates users, mandates or orders.
// Required: CATALOG_SEED_TARGET=<exact db name> + CATALOG_SEED_CONFIRM=I-UNDERSTAND
import 'dotenv/config';
import { connectDb, disconnectDb } from '../server/shared/db/connect.mjs';
import { assertDeploySeedAllowed } from './seed-guards.mjs';
import { resolveCampusAnchor, runCatalogSeed } from './catalog-seed.mjs';

async function main() {
  const dbName = assertDeploySeedAllowed({
    nodeEnv: process.env.NODE_ENV,
    mongodbUri: process.env.MONGODB_URI,
    dbName: process.env.MONGODB_DB_NAME,
    mongodbUriTest: process.env.MONGODB_URI_TEST,
    target: process.env.CATALOG_SEED_TARGET,
    confirm: process.env.CATALOG_SEED_CONFIRM,
  });
  console.log(`catalog deploy seed target database: ${dbName}`);
  await connectDb(process.env.MONGODB_URI, { dbName });
  try {
    const report = await runCatalogSeed({ anchor: resolveCampusAnchor() });
    console.log('catalog deploy seed complete:', JSON.stringify(report));
  } finally {
    await disconnectDb();
  }
}

main().then(
  () => process.exit(0),
  (err) => { console.error(err?.message || err); process.exit(1); },
);

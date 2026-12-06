// One-time operator migration for legacy seedKey/mandate indexes.
// Targets MONGODB_URI_TEST ONLY and refuses to run otherwise.
import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDb, disconnectDb } from '../server/shared/db/connect.mjs';
import { migrateSeedKeyIndexes } from '../server/shared/db/migrateSeedKeyIndexes.mjs';

async function main() {
  const uri = (process.env.MONGODB_URI_TEST || '').trim();
  if (!uri) {
    console.error('Refusing to run: set MONGODB_URI_TEST to the test database URI.');
    process.exit(1);
  }
  await connectDb(uri, { autoIndex: false });
  try {
    const report = await migrateSeedKeyIndexes(uri);
    for (const r of report) {
      // eslint-disable-next-line no-console
      console.log(`${r.action}: ${r.collection}`);
      if (r.reconciled && r.reconciled.length > 0) {
        for (const rec of r.reconciled) {
          // eslint-disable-next-line no-console
          console.log(`  reconciled user ${rec.user}: kept ${rec.keptStatus} ${rec.kept}, expired ${rec.expired} (had [${rec.hadStatuses.join(', ')}])`);
        }
      }
    }
  } finally {
    await disconnectDb();
    await mongoose.disconnect().catch(() => {});
  }
}

main().then(
  () => process.exit(0),
  (err) => { console.error(err?.message || err); process.exit(1); },
);

// Controlled index management: creates required indexes without destructive sync.
import 'dotenv/config';
import { connectDb, disconnectDb } from '../server/shared/db/connect.mjs';
import { allModels } from '../server/shared/db/models.mjs';

async function main() {
  await connectDb();
  for (const model of allModels) {
    // eslint-disable-next-line no-await-in-loop
    await model.createIndexes();
    // eslint-disable-next-line no-console
    console.log(`indexes ok: ${model.collection.name}`);
  }
  await disconnectDb();
}

main().then(
  () => process.exit(0),
  (err) => { console.error(err?.message || err); process.exit(1); },
);

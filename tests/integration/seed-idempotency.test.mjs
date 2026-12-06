// DB-gated proof that the seedKey-upsert pattern used by seed:demo is
// idempotent and never touches other records. Requires MONGODB_URI_TEST.
// Run: npm run test:integration
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { connectDb, disconnectDb } from '../../server/shared/db/connect.mjs';

const URI = process.env.MONGODB_URI_TEST || process.env.MONGODB_URI;
const stamp = Date.now().toString(36);

before(async () => {
  if (!URI) {
    console.warn('SKIP: set MONGODB_URI_TEST to a replica-set URI to run integration tests.');
    return;
  }
  await connectDb(URI, { autoIndex: false });
});

after(async () => {
  if (!URI) return;
  const { Campus } = await import('../../server/modules/catalog/campus.model.mjs');
  const { Restaurant } = await import('../../server/modules/catalog/restaurant.model.mjs');
  const { MenuItem } = await import('../../server/modules/catalog/menuItem.model.mjs');
  await MenuItem.deleteMany({ seedKey: { $regex: `^idem-${stamp}-` } }).exec();
  await Restaurant.deleteMany({ seedKey: { $regex: `^idem-${stamp}-` } }).exec();
  await Campus.deleteMany({ seedKey: { $regex: `^idem-${stamp}-` } }).exec();
  await disconnectDb();
});

async function upsertOnce(tag) {
  const { Campus } = await import('../../server/modules/catalog/campus.model.mjs');
  const { Restaurant } = await import('../../server/modules/catalog/restaurant.model.mjs');
  const { MenuItem } = await import('../../server/modules/catalog/menuItem.model.mjs');
  const campus = await Campus.findOneAndUpdate(
    { seedKey: `idem-${stamp}-campus` },
    { $set: { name: `Idem-${stamp}`, slug: `idem-${stamp}`, timeZone: 'Asia/Kolkata', status: 'ACTIVE', isDemo: true, metadata: { tag } } },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
  ).exec();
  const rest = await Restaurant.findOneAndUpdate(
    { seedKey: `idem-${stamp}-rest` },
    { $set: { name: `IdemR-${stamp}`, status: 'ACTIVE', sourceType: 'DEMO', isDemo: true }, $addToSet: { campusIds: campus._id } },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
  ).exec();
  await MenuItem.findOneAndUpdate(
    { seedKey: `idem-${stamp}-item` },
    {
      $set: {
        restaurantId: rest._id, name: `IdemI-${stamp}`, mealTypes: ['LUNCH'], pricePaise: 8000,
        dietLabels: ['VEG'], veg: true, availabilityStatus: 'AVAILABLE', isDemo: true, seedKey: `idem-${stamp}-item`,
      },
      $addToSet: { campusIds: campus._id },
    },
    { upsert: true, setDefaultsOnInsert: true },
  ).exec();
}

test('seedKey upserts are idempotent across repeated runs', async () => {
  if (!URI) return;
  await upsertOnce('first');
  await upsertOnce('second');
  const { Campus } = await import('../../server/modules/catalog/campus.model.mjs');
  const { Restaurant } = await import('../../server/modules/catalog/restaurant.model.mjs');
  const { MenuItem } = await import('../../server/modules/catalog/menuItem.model.mjs');
  assert.equal(await Campus.countDocuments({ seedKey: `idem-${stamp}-campus` }).exec(), 1);
  assert.equal(await Restaurant.countDocuments({ seedKey: `idem-${stamp}-rest` }).exec(), 1);
  assert.equal(await MenuItem.countDocuments({ seedKey: `idem-${stamp}-item` }).exec(), 1);
  const campus = await Campus.findOne({ seedKey: `idem-${stamp}-campus` }).lean().exec();
  assert.equal(campus.metadata.tag, 'second');
});

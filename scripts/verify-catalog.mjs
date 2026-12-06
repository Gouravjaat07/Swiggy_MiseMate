// Read-only catalogue parity check: seed definitions vs a MongoDB database.
// Exit 0 when in parity; exit 1 with a diff report otherwise. Never writes.
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { connectDb, disconnectDb } from '../server/shared/db/connect.mjs';
import { resolveDbName } from '../server/shared/db/dbName.mjs';
import { Campus } from '../server/modules/catalog/campus.model.mjs';
import { PickupPoint } from '../server/modules/catalog/pickupPoint.model.mjs';
import { Restaurant } from '../server/modules/catalog/restaurant.model.mjs';
import { MenuItem } from '../server/modules/catalog/menuItem.model.mjs';
import { DeliverySlot } from '../server/modules/delivery/deliverySlot.model.mjs';
import { Coupon } from '../server/modules/rewards/coupon.model.mjs';
import {
  DEMO_COUPONS, DEMO_RESTAURANTS, MENU_CATALOG, SLOT_MEALS,
  slotSeedDates, DEMO_CAMPUS_SEED_KEY,
} from './catalog-seed.mjs';
import {
  DISH_IMAGE_BY_SEED_KEY, RESTAURANT_IMAGE_BY_SEED_KEY, allManifestFiles,
} from '../src/app/foodImages.ts';

// Pure diff: expected vs actual plain-object arrays keyed by seedKey.
// Returns { missing, extra, changed, ok } — unit-tested, no database needed.
export function diffSeeded(expected, actual, fields) {
  const aMap = new Map(actual.map((r) => [r.seedKey, r]));
  const eKeys = new Set(expected.map((r) => r.seedKey));
  const missing = expected.filter((r) => !aMap.has(r.seedKey)).map((r) => r.seedKey);
  const extra = actual.filter((r) => r.seedKey && !eKeys.has(r.seedKey)).map((r) => r.seedKey);
  const changed = [];
  for (const e of expected) {
    const a = aMap.get(e.seedKey);
    if (!a) continue;
    const diffs = fields.filter((f) => JSON.stringify(a[f]) !== JSON.stringify(e[f]));
    if (diffs.length > 0) changed.push({ seedKey: e.seedKey, fields: diffs });
  }
  return { missing, extra, changed, ok: missing.length === 0 && changed.length === 0 };
}

export function expectedCatalog() {
  const restaurants = [];
  const items = [];
  const seenRest = new Set();
  for (const item of MENU_CATALOG) {
    if (!seenRest.has(item.restaurantId)) {
      seenRest.add(item.restaurantId);
      restaurants.push({ seedKey: `restaurant:${item.restaurantId}`, name: item.restaurantName });
    }
    items.push({
      seedKey: `menu:${item.id}`, name: item.name, pricePaise: item.pricePaise,
      availabilityStatus: item.available ? 'AVAILABLE' : 'UNAVAILABLE',
      restaurantSeedKey: `restaurant:${item.restaurantId}`,
    });
  }
  for (const rest of DEMO_RESTAURANTS) {
    restaurants.push({ seedKey: `restaurant:v2:${rest.key}`, name: rest.name });
    for (const item of rest.items) {
      items.push({
        seedKey: `menu:v2:${item.key}`, name: item.name, pricePaise: Math.round(item.price * 100),
        availabilityStatus: item.available === false ? 'UNAVAILABLE' : 'AVAILABLE',
        restaurantSeedKey: `restaurant:v2:${rest.key}`,
      });
    }
  }
  const slots = [];
  for (const date of slotSeedDates(7)) {
    for (const sm of SLOT_MEALS) slots.push({ seedKey: `slot:demo:${date}:${sm.mealType}`, serviceDate: date, mealType: sm.mealType });
  }
  return {
    campus: DEMO_CAMPUS_SEED_KEY,
    pickups: ['pickup:main-gate-b', 'pickup:north-gate', 'pickup:hostel-a'],
    restaurants,
    items,
    slots,
    coupons: DEMO_COUPONS.map((c) => ({ seedKey: c.seedKey, code: c.code, discountPaise: c.discountPaise })),
  };
}

async function duplicateSeedKeys(model, label, report) {
  const dupes = await model.aggregate([
    { $match: { seedKey: { $type: 'string' } } },
    { $group: { _id: '$seedKey', n: { $sum: 1 } } },
    { $match: { n: { $gt: 1 } } },
  ]).exec();
  if (dupes.length > 0) {
    report.failures.push(`${label}: duplicate seedKeys: ${dupes.map((d) => d._id).join(', ')}`);
  }
}

async function main() {
  const uri = process.env.MONGODB_URI || '';
  if (!uri) throw new Error('verify:catalog needs MONGODB_URI.');
  const dbName = resolveDbName({ mongodbUri: uri, explicitDbName: process.env.MONGODB_DB_NAME || '' });
  console.log(`verify:catalog target database: ${dbName} (read-only)`);
  await connectDb(uri, { dbName });
  const report = { failures: [], info: [] };
  try {
    const exp = expectedCatalog();
    const campus = await Campus.findOne({ seedKey: exp.campus }).lean().exec();
    if (!campus) report.failures.push(`campus: missing ${exp.campus}`);
    else if (!Number.isFinite(campus.location?.lat) || !Number.isFinite(campus.location?.lng)) {
      report.failures.push('campus: location missing or invalid');
    }
    const pickups = await PickupPoint.find({ seedKey: { $in: exp.pickups } }).lean().exec();
    if (pickups.length !== exp.pickups.length) {
      report.failures.push(`pickup points: found ${pickups.length}, want ${exp.pickups.length}`);
    }
    for (const p of pickups) {
      if (!Number.isFinite(p.location?.lat) || !Number.isFinite(p.location?.lng)) {
        report.failures.push(`pickup point ${p.seedKey}: location missing or invalid`);
      }
    }

    const rests = await Restaurant.find({ seedKey: /^restaurant:/ }).lean().exec();
    const restDiff = diffSeeded(exp.restaurants, rests, ['name']);
    if (restDiff.missing.length > 0) report.failures.push(`restaurants missing: ${restDiff.missing.join(', ')}`);
    if (restDiff.extra.length > 0) report.info.push(`restaurants extra (custom?): ${restDiff.extra.join(', ')}`);
    for (const c of restDiff.changed) report.failures.push(`restaurant ${c.seedKey} changed: ${c.fields.join(', ')}`);
    const restIdToSeed = new Map(rests.map((r) => [String(r._id), r.seedKey]));
    const noLoc = rests.filter((r) => !Number.isFinite(r.location?.lat) || !Number.isFinite(r.location?.lng));
    if (noLoc.length > 0) report.failures.push(`restaurants without location: ${noLoc.map((r) => r.seedKey).join(', ')}`);

    const items = await MenuItem.find({ seedKey: /^menu:/ }).lean().exec();
    const itemRows = items.map((i) => ({
      seedKey: i.seedKey, name: i.name, pricePaise: i.pricePaise,
      availabilityStatus: i.availabilityStatus, restaurantSeedKey: restIdToSeed.get(String(i.restaurantId)) || null,
    }));
    const itemDiff = diffSeeded(exp.items, itemRows, ['name', 'pricePaise', 'availabilityStatus', 'restaurantSeedKey']);
    if (itemDiff.missing.length > 0) report.failures.push(`menu items missing (${itemDiff.missing.length}): ${itemDiff.missing.slice(0, 10).join(', ')}${itemDiff.missing.length > 10 ? '…' : ''}`);
    if (itemDiff.extra.length > 0) report.info.push(`menu items extra (custom?): ${itemDiff.extra.length}`);
    for (const c of itemDiff.changed.slice(0, 10)) report.failures.push(`menu item ${c.seedKey} changed: ${c.fields.join(', ')}`);

    const slots = await DeliverySlot.find({ seedKey: /^slot:demo:/ }).lean().exec();
    const slotRows = slots.map((s) => ({ seedKey: s.seedKey, serviceDate: s.serviceDate, mealType: s.mealType }));
    const slotDiff = diffSeeded(exp.slots, slotRows, ['serviceDate', 'mealType']);
    if (slotDiff.missing.length > 0) report.failures.push(`slots missing (${slotDiff.missing.length}); re-run the catalogue seed for rolling dates`);
    const today = new Date().toISOString().slice(0, 10);
    const stale = slots.filter((s) => s.serviceDate < today).length;
    if (stale > 0) report.info.push(`${stale} past-dated slots present (normal; re-seed refreshes the rolling window)`);

    const coupons = await Coupon.find({ seedKey: /^coupon:/ }).lean().exec();
    const couponDiff = diffSeeded(exp.coupons, coupons, ['code', 'discountPaise']);
    if (couponDiff.missing.length > 0) report.failures.push(`coupons missing: ${couponDiff.missing.join(', ')}`);

    await duplicateSeedKeys(Restaurant, 'restaurants', report);
    await duplicateSeedKeys(MenuItem, 'menu items', report);
    await duplicateSeedKeys(Coupon, 'coupons', report);

    // Image manifest coverage: every seeded dish/restaurant resolves a photo.
    const missingDishImg = exp.items.filter((i) => !DISH_IMAGE_BY_SEED_KEY[i.seedKey]).map((i) => i.seedKey);
    if (missingDishImg.length > 0) report.failures.push(`dishes without manifest image (${missingDishImg.length}): ${missingDishImg.slice(0, 10).join(', ')}`);
    const missingRestImg = exp.restaurants.filter((r) => !RESTAURANT_IMAGE_BY_SEED_KEY[r.seedKey]).map((r) => r.seedKey);
    if (missingRestImg.length > 0) report.failures.push(`restaurants without manifest image: ${missingRestImg.join(', ')}`);
    const missingFiles = allManifestFiles().filter((f) => !fs.existsSync(path.resolve('src/assets/images', f)));
    if (missingFiles.length > 0) report.failures.push(`manifest files missing on disk: ${missingFiles.slice(0, 10).join(', ')}`);

    // Meal-type coverage from live data.
    const mealTypes = await MenuItem.distinct('mealTypes').exec();
    for (const mt of ['BREAKFAST', 'LUNCH', 'EVENING', 'DINNER', 'LATE_NIGHT']) {
      if (!mealTypes.includes(mt)) report.info.push(`meal type ${mt} has no live items`);
    }

    console.log(`expected: ${exp.restaurants.length} restaurants, ${exp.items.length} items, ${exp.slots.length} slots, ${exp.coupons.length} coupons`);
    for (const line of report.info) console.log(`info: ${line}`);
    if (report.failures.length > 0) {
      for (const line of report.failures) console.log(`MISMATCH: ${line}`);
      throw new Error(`verify:catalog found ${report.failures.length} problem(s)`);
    }
    console.log('verify:catalog: catalogue matches seed definitions.');
  } finally {
    await disconnectDb();
  }
}

const invoked = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (invoked) {
  main().then(
    () => process.exit(0),
    (err) => { console.error(err?.message || err); process.exit(1); },
  );
}

// Shared catalogue-seed core: upserts the demo campus, pickup points,
// restaurants, menu items, rolling delivery slots and coupons idempotently.
// Used by BOTH scripts/seed-demo.mjs (dev/demo databases, guarded) and
// scripts/seed-catalog-deploy.mjs (explicit production bootstrap, separately
// guarded). Never import secrets here; callers own connection + guards.
import { Campus } from '../server/modules/catalog/campus.model.mjs';
import { PickupPoint } from '../server/modules/catalog/pickupPoint.model.mjs';
import { Restaurant } from '../server/modules/catalog/restaurant.model.mjs';
import { MenuItem } from '../server/modules/catalog/menuItem.model.mjs';
import { MENU_CATALOG } from '../src/data/seedData.ts';
import { DEMO_RESTAURANTS } from './demo-catalog.mjs';

// Real-basemap anchor for the fictional demo campus. Demo restaurants and
// pickups are positioned near it so the tracking map shows real tiles, roads
// and labels; the entities themselves remain clearly demo data. Override with
// DEMO_CAMPUS_LAT / DEMO_CAMPUS_LNG (both required, validated) after the
// operator confirms the intended demo-map region.
export const CAMPUS_ANCHOR_DEFAULT = { lat: 18.5204, lng: 73.8567 };

export function resolveCampusAnchor(env = process.env) {
  const rawLat = env.DEMO_CAMPUS_LAT;
  const rawLng = env.DEMO_CAMPUS_LNG;
  if ((rawLat === undefined || rawLat === '') && (rawLng === undefined || rawLng === '')) {
    return { ...CAMPUS_ANCHOR_DEFAULT };
  }
  const lat = Number(rawLat);
  const lng = Number(rawLng);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    throw new Error('DEMO_CAMPUS_LAT/LNG must both be set to finite numbers (lat -90..90, lng -180..180).');
  }
  return { lat, lng };
}

export function seededOffset(key, salt, anchor = CAMPUS_ANCHOR_DEFAULT) {
  let h = 0;
  const s = `${salt}:${key}`;
  for (let i = 0; i < s.length; i += 1) h = ((h * 31) + s.charCodeAt(i)) >>> 0;
  const dx = (((h % 1000) / 1000) - 0.5) * 0.02;
  const dy = ((((h >>> 10) % 1000) / 1000) - 0.5) * 0.02;
  return { lat: +(anchor.lat + dy).toFixed(6), lng: +(anchor.lng + dx).toFixed(6) };
}

export const DEMO_CAMPUS_SEED_KEY = 'campus:demo-institute';

export function demoCampusDoc(anchor) {
  return {
    name: 'Demo Institute of Technology',
    slug: 'demo-institute',
    timeZone: 'Asia/Kolkata',
    status: 'ACTIVE',
    isDemo: true,
    seedKey: DEMO_CAMPUS_SEED_KEY,
    location: { ...anchor },
  };
}

export function demoPickupDocs(anchor) {
  return [
    { name: 'Main Hostel Gate — Drop Point B', instructions: 'Show your pickup code at the gate desk.', seedKey: 'pickup:main-gate-b', location: { lat: +(anchor.lat + 0.002).toFixed(6), lng: +(anchor.lng + 0.001).toFixed(6) } },
    { name: 'North Gate PG Pickup', instructions: 'Evening window 20:00–22:30.', seedKey: 'pickup:north-gate', location: { lat: +(anchor.lat + 0.006).toFixed(6), lng: +(anchor.lng - 0.002).toFixed(6) } },
    { name: 'Hostel A Security Desk', instructions: 'Collect before 23:00.', seedKey: 'pickup:hostel-a', location: { lat: +(anchor.lat - 0.004).toFixed(6), lng: +(anchor.lng + 0.003).toFixed(6) } },
  ];
}

export const SLOT_MEALS = [
  { mealType: 'LUNCH', startTime: '12:00', endTime: '14:00', cutoffTime: '11:00' },
  { mealType: 'DINNER', startTime: '20:00', endTime: '22:00', cutoffTime: '19:00' },
];

export const DEMO_COUPONS = [
  { code: 'STREAK7', milestoneDays: 7, rewardType: 'COUPON', title: '7-day streak reward', discountPaise: 5000, minOrderPaise: 0, seedKey: 'coupon:streak7' },
  { code: 'STREAK14', milestoneDays: 14, rewardType: 'COUPON', title: '14-day streak reward', discountPaise: 10000, minOrderPaise: 0, seedKey: 'coupon:streak14' },
  { code: 'STREAK30', milestoneDays: 30, rewardType: 'PREMIUM', title: '30-day streak reward', discountPaise: 20000, minOrderPaise: 0, seedKey: 'coupon:streak30' },
];

export function slotSeedDates(days = 7) {
  const out = [];
  for (let d = 0; d < days; d++) out.push(new Date(Date.now() + d * 86400000).toISOString().slice(0, 10));
  return out;
}

export { MENU_CATALOG, DEMO_RESTAURANTS };

// Seed-key inventory derived from the same definitions the seed writes.
// Used by tests and verify:catalog so counts can never drift from reality.
export function expectedCatalogSeedKeys() {
  const restaurants = [];
  const items = [];
  const seen = new Set();
  for (const item of MENU_CATALOG) {
    if (!seen.has(item.restaurantId)) {
      seen.add(item.restaurantId);
      restaurants.push(`restaurant:${item.restaurantId}`);
    }
    items.push(`menu:${item.id}`);
  }
  for (const rest of DEMO_RESTAURANTS) {
    restaurants.push(`restaurant:v2:${rest.key}`);
    for (const item of rest.items) items.push(`menu:v2:${item.key}`);
  }
  const slots = [];
  for (const date of slotSeedDates(7)) {
    for (const sm of SLOT_MEALS) slots.push(`slot:demo:${date}:${sm.mealType}`);
  }
  return {
    campus: DEMO_CAMPUS_SEED_KEY,
    pickups: ['pickup:main-gate-b', 'pickup:north-gate', 'pickup:hostel-a'],
    restaurants,
    items,
    slots,
    coupons: DEMO_COUPONS.map((c) => c.seedKey),
  };
}

// Runs the full catalogue upsert against the ALREADY-CONNECTED database.
// Returns a processed-counts report; verify-catalog.mjs produces diffs.
export async function runCatalogSeed({ anchor } = {}) {
  const useAnchor = anchor || { ...CAMPUS_ANCHOR_DEFAULT };
  const report = {
    anchor: useAnchor, campus: 0, pickups: 0,
    restaurantsV1: 0, itemsV1: 0, restaurantsV2: 0, itemsV2: 0, unavailableV2: 0,
    slots: 0, coupons: 0,
  };
  const campusDoc = demoCampusDoc(useAnchor);
  const campus = await Campus.findOneAndUpdate(
    { seedKey: campusDoc.seedKey },
    { $set: campusDoc },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
  ).exec();
  report.campus = 1;
  console.log(`campus: ${campus.name} (${campus._id})`);

  for (const p of demoPickupDocs(useAnchor)) {
    // eslint-disable-next-line no-await-in-loop
    await PickupPoint.findOneAndUpdate(
      { seedKey: p.seedKey },
      { $set: { ...p, campusId: campus._id, status: 'ACTIVE', isDemo: true } },
      { upsert: true, setDefaultsOnInsert: true },
    ).exec();
    report.pickups += 1;
  }
  console.log(`pickup points: ${report.pickups}`);

  const restSeen = new Map();
  for (const item of MENU_CATALOG) {
    if (!restSeen.has(item.restaurantId)) {
      restSeen.set(item.restaurantId, {
        name: item.restaurantName,
        description: `Demo partner kitchen (${item.cuisine}). Not a real Swiggy partner.`,
        seedKey: `restaurant:${item.restaurantId}`,
        location: seededOffset(item.restaurantId, 'rest', useAnchor),
      });
    }
  }
  const restIdBySeed = new Map();
  for (const [seedId, doc] of restSeen) {
    // eslint-disable-next-line no-await-in-loop
    const rest = await Restaurant.findOneAndUpdate(
      { seedKey: doc.seedKey },
      { $set: { ...doc, status: 'ACTIVE', sourceType: 'DEMO', isDemo: true }, $addToSet: { campusIds: campus._id } },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
    ).exec();
    restIdBySeed.set(seedId, rest._id);
    report.restaurantsV1 += 1;
  }
  console.log(`restaurants: ${report.restaurantsV1}`);

  for (const item of MENU_CATALOG) {
    const restaurantId = restIdBySeed.get(item.restaurantId);
    // eslint-disable-next-line no-await-in-loop
    await MenuItem.findOneAndUpdate(
      { seedKey: `menu:${item.id}` },
      {
        $set: {
          restaurantId,
          name: item.name,
          description: '',
          cuisineLabels: [item.cuisine],
          mealTypes: item.mealTypes,
          pricePaise: item.pricePaise,
          dietLabels: [item.diet],
          veg: item.veg,
          ingredients: [],
          allergensDeclared: item.allergens.declared,
          allergensMayContain: item.allergens.mayContain,
          allergenKnown: item.allergens.known,
          allergenSource: item.allergens.known ? 'RESTAURANT_DECLARED' : 'UNKNOWN',
          availabilityStatus: item.available ? 'AVAILABLE' : 'UNAVAILABLE',
          nutrition: {
            foodKey: item.nutrition.foodKey,
            datasetVersion: item.nutrition.datasetVersion,
            energyKcal: item.nutrition.energyKcal,
            carbG: item.nutrition.carbG,
            proteinG: item.nutrition.proteinG,
            fatG: item.nutrition.fatG,
            fibreG: item.nutrition.fibreG,
            quality: item.nutrition.quality,
            sourceLabel: item.nutrition.sourceLabel,
            foodGroups: item.nutrition.foodGroups,
            fried: item.nutrition.fried,
            grainRole: item.nutrition.grainRole || null,
          },
          prepMin: item.prepMin,
          rating: item.rating,
          dishKind: item.dishKind,
          isDemo: true,
          seedKey: `menu:${item.id}`,
        },
        $addToSet: { campusIds: campus._id },
      },
      { upsert: true, setDefaultsOnInsert: true },
    ).exec();
    report.itemsV1 += 1;
  }
  console.log(`menu items: ${report.itemsV1}`);

  // ---- Commerce demo catalog (v2 restaurants + items) ----
  for (const rest of DEMO_RESTAURANTS) {
    // eslint-disable-next-line no-await-in-loop
    const restDoc = await Restaurant.findOneAndUpdate(
      { seedKey: `restaurant:v2:${rest.key}` },
      {
        $set: {
          name: rest.name, description: `${rest.description} (Demo partner — not a real business.)`,
          cuisineLabels: rest.cuisines, status: 'ACTIVE',
          demoRating: rest.demoRating, demoEtaMinutes: rest.demoEtaMinutes, priceBand: rest.priceBand,
          sourceType: 'DEMO', isDemo: true, seedKey: `restaurant:v2:${rest.key}`,
          location: seededOffset(rest.key, 'rest-v2', useAnchor),
        },
        $addToSet: { campusIds: campus._id },
      },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
    ).exec();
    report.restaurantsV2 += 1;
    for (const item of rest.items) {
      const allergenKnown = item.unknownAllergens ? false : true;
      // eslint-disable-next-line no-await-in-loop
      await MenuItem.findOneAndUpdate(
        { seedKey: `menu:v2:${item.key}` },
        {
          $set: {
            restaurantId: restDoc._id,
            name: item.name,
            description: item.desc,
            cuisineLabels: rest.cuisines,
            category: item.category,
            mealTypes: item.mealTypes,
            pricePaise: Math.round(item.price * 100),
            dietLabels: [item.diet],
            veg: item.diet !== 'NON_VEG',
            ingredients: item.ingredients,
            allergensDeclared: item.allergens,
            allergensMayContain: item.mayContain || [],
            allergenKnown,
            allergenSource: allergenKnown ? 'RESTAURANT_DECLARED' : 'UNKNOWN',
            availabilityStatus: item.available === false ? 'UNAVAILABLE' : 'AVAILABLE',
            nutrition: {
              foodKey: item.key, datasetVersion: 'demo-v1',
              energyKcal: item.kcal, carbG: item.carb, proteinG: item.protein, fatG: item.fat,
              fibreG: null, quality: 'ESTIMATED', sourceLabel: 'Demo estimate — illustrative values',
              foodGroups: item.foodGroups, fried: item.fried === true, grainRole: null,
            },
            prepMin: item.prepMin, rating: item.rating, dishKind: item.dishKind,
            isDemo: true, seedKey: `menu:v2:${item.key}`,
          },
          $addToSet: { campusIds: campus._id },
        },
        { upsert: true, setDefaultsOnInsert: true },
      ).exec();
      report.itemsV2 += 1;
      if (item.available === false) report.unavailableV2 += 1;
    }
  }
  console.log(`demo v2 restaurants: ${report.restaurantsV2}, items: ${report.itemsV2} (${report.unavailableV2} unavailable)`);

  // ---- Phase 2 demo fixtures (slots, coupons, batch-close jobs) ----
  const { DeliverySlot } = await import('../server/modules/delivery/deliverySlot.model.mjs');
  const { Coupon } = await import('../server/modules/rewards/coupon.model.mjs');
  const { ScheduledJob } = await import('../server/jobs/scheduledJob.model.mjs');
  const pickup = await PickupPoint.findOne({ campusId: campus._id }).exec();
  for (const date of slotSeedDates(7)) {
    for (const sm of SLOT_MEALS) {
      const seedKey = `slot:demo:${date}:${sm.mealType}`;
      // eslint-disable-next-line no-await-in-loop
      const slot = await DeliverySlot.findOneAndUpdate(
        { seedKey },
        {
          $set: {
            campusId: campus._id, pickupPointId: pickup?._id || null, serviceDate: date,
            mealType: sm.mealType, startTime: sm.startTime, endTime: sm.endTime, cutoffTime: sm.cutoffTime,
            timeZone: 'Asia/Kolkata', feePaise: 2000, individualFeePaise: 3000,
            minBatch: 2, maxCapacity: 50, eligibleRestaurantIds: [], status: 'ACTIVE',
            isDemo: true, seedKey,
          },
        },
        { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
      ).exec();
      // eslint-disable-next-line no-await-in-loop
      await ScheduledJob.updateOne(
        { jobType: 'BATCH_CLOSE', aggregateId: String(slot._id), revision: `close:${slot._id}` },
        {
          $setOnInsert: {
            jobType: 'BATCH_CLOSE', aggregateType: 'DeliverySlot', aggregateId: String(slot._id),
            revision: `close:${slot._id}`, dueAt: new Date(`${date}T${sm.cutoffTime}:00Z`),
            businessTimeZone: 'Asia/Kolkata', serviceDate: date, state: 'SCHEDULED',
            payload: { slotId: String(slot._id) }, nextAttemptAt: new Date(`${date}T${sm.cutoffTime}:00Z`),
          },
        },
        { upsert: true },
      ).exec();
      report.slots += 1;
    }
  }
  console.log(`delivery slots: ${report.slots}`);
  for (const c of DEMO_COUPONS) {
    // eslint-disable-next-line no-await-in-loop
    await Coupon.findOneAndUpdate(
      { seedKey: c.seedKey },
      { $set: { ...c, status: 'ACTIVE', usageLimit: 1000000, perUserLimit: 1, isDemo: true } },
      { upsert: true, setDefaultsOnInsert: true },
    ).exec();
    report.coupons += 1;
  }
  console.log(`coupons: ${report.coupons}`);
  return report;
}

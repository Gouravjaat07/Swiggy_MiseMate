// Grouped checkout, per-slot meal times and direct-order slot scoping.
// Requires MONGODB_URI_TEST (or MONGODB_URI). Run: npm run test:integration
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../../server/app.mjs';
import { connectDb, disconnectDb } from '../../server/shared/db/connect.mjs';

const URI = process.env.MONGODB_URI_TEST || process.env.MONGODB_URI;
const app = createApp();
const stamp = Date.now().toString(36);
const emailA = `gxa-${stamp}@example.com`;
const emailB = `gxb-${stamp}@example.com`;
const emailC = `gxc-${stamp}@example.com`;
const PASS = 'Str0ng!Pass-1';

function client() {
  const agent = request.agent(app);
  let csrf = null;
  const wrap = (res) => {
    if (res.body?.data?.csrfToken) csrf = res.body.data.csrfToken;
    return res;
  };
  const idem = () => `gx-${stamp}-${Math.random().toString(36).slice(2, 12)}`;
  return {
    agent, idem,
    get: async (url) => wrap(await agent.get(url)),
    post: async (url, body = {}, key = null) => {
      const r = agent.post(url).set('X-CSRF-Token', csrf || '');
      if (key) r.set('Idempotency-Key', key);
      return wrap(await r.send(body));
    },
    patch: async (url, body = {}) => wrap(await agent.patch(url).set('X-CSRF-Token', csrf || '').send(body)),
    put: async (url, body = {}) => wrap(await agent.put(url).set('X-CSRF-Token', csrf || '').send(body)),
  };
}

const A = client();
const B = client();
const C = client();

let campusId;
let lunchA; let dinnerA; let lunchB; let coffeeId;
let methodIdA;

const contact = { name: 'GX Student', phone: '9876543210' };
const address = {
  label: 'HOSTEL', house: 'H-4', street: 'Campus Road', locality: 'North Campus',
  city: 'Pune', state: 'MH', postalCode: '411001',
};

const todayIST = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

before(async () => {
  if (!URI) {
    console.warn('SKIP: set MONGODB_URI_TEST to a replica-set URI to run integration tests.');
    return;
  }
  await connectDb(URI, { autoIndex: false });
  const { prepareTestDatabase } = await import('../../server/shared/db/migrateSeedKeyIndexes.mjs');
  await prepareTestDatabase(URI);
  const { Campus } = await import('../../server/modules/catalog/campus.model.mjs');
  const { Restaurant } = await import('../../server/modules/catalog/restaurant.model.mjs');
  const { MenuItem } = await import('../../server/modules/catalog/menuItem.model.mjs');
  const { User } = await import('../../server/modules/auth/user.model.mjs');
  const campus = await Campus.create({ name: `GX-${stamp}`, slug: `gx-${stamp}`, timeZone: 'Asia/Kolkata', status: 'ACTIVE', isDemo: true, location: { lat: 18.5204, lng: 73.8567 } });
  campusId = String(campus._id);
  const r1 = await Restaurant.create({ name: `GXRK-${stamp}`, campusIds: [campus._id], cuisineLabels: ['North Indian'], status: 'ACTIVE', sourceType: 'DEMO', isDemo: true, location: { lat: 18.5214, lng: 73.8577 } });
  const r2 = await Restaurant.create({ name: `GXRK2-${stamp}`, campusIds: [campus._id], cuisineLabels: ['South Indian'], status: 'ACTIVE', sourceType: 'DEMO', isDemo: true, location: { lat: 18.5194, lng: 73.8557 } });
  const mk = (restaurantId, name, mealTypes, price, category) => ({
    restaurantId, campusIds: [campus._id], name, mealTypes, pricePaise: price, category,
    dietLabels: ['VEG'], veg: true, allergenKnown: true, allergenSource: 'VERIFIED',
    availabilityStatus: 'AVAILABLE', cuisineLabels: ['North Indian'],
    nutrition: { energyKcal: 500, proteinG: 18, carbG: 60, fatG: 12, quality: 'ESTIMATED', foodGroups: ['cereals'], fried: false },
  });
  const created = await MenuItem.insertMany([
    mk(r1._id, `GXLunchA-${stamp}`, ['LUNCH'], 8000, 'Home-Style'),
    mk(r1._id, `GXDinnerA-${stamp}`, ['DINNER'], 9000, 'North Indian'),
    mk(r1._id, `GXFilterCoffee-${stamp}`, ['BREAKFAST', 'EVENING'], 3000, 'Beverages'),
    mk(r2._id, `GXOther-${stamp}`, ['LUNCH'], 7000, 'South Indian'),
  ]);
  const byName = new Map(created.map((d) => [d.name, String(d._id)]));
  lunchA = byName.get(`GXLunchA-${stamp}`);
  dinnerA = byName.get(`GXDinnerA-${stamp}`);
  coffeeId = byName.get(`GXFilterCoffee-${stamp}`);
  lunchB = byName.get(`GXOther-${stamp}`);
  assert.equal((await A.post('/api/v1/auth/register', { email: emailA, password: PASS, displayName: 'GX A', campusId, adultConfirmed: true })).status, 201);
  assert.equal((await A.put('/api/v1/users/me/preferences', { dietType: 'VEG', allergens: [] })).status, 200);
  assert.equal((await A.put('/api/v1/budget', { weeklyPaise: 500000, perMealPaise: 50000, monthlyPaise: 2000000, dailyPaise: 300000 })).status, 200);
  const m = await A.post('/api/v1/payments/methods', { methodType: 'DEMO_WALLET', nickname: 'GX wallet' });
  assert.equal(m.status, 201);
  methodIdA = m.body.data.item._id;
  const md = await A.post('/api/v1/payments/mandates', {
    paymentMethodId: methodIdA, dailyCapPaise: 200000, weeklyCapPaise: 500000, monthlyCapPaise: 1500000,
    perOrderCapPaise: 60000, consentVersion: 'mandate-demo-v1', consentConfirmed: true,
  });
  assert.equal(md.status, 201);
  assert.equal((await B.post('/api/v1/auth/register', { email: emailB, password: PASS, displayName: 'GX B', campusId, adultConfirmed: true })).status, 201);
  assert.equal((await C.post('/api/v1/auth/register', { email: emailC, password: PASS, displayName: 'GX C', campusId, adultConfirmed: true })).status, 201);
  await User.updateOne({ emailNormalized: emailC }, { $set: { role: 'ADMIN' } }).exec();
});

after(async () => {
  if (!URI) return;
  await disconnectDb();
});

test('plan drafts carry default times and persist per-slot changes', async () => {
  if (!URI) return;
  const future = new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10);
  const gen = await A.post('/api/v1/meal-plans/generate', { periodType: 'WEEK', date: future });
  assert.equal(gen.status, 201);
  const planId = gen.body.data.plan._id;
  const version = gen.body.data.plan.currentDraftVersion;
  const lunch = gen.body.data.draft.meals.find((m) => m.mealType === 'LUNCH');
  assert.ok(lunch);
  assert.equal(lunch.plannedTime, '13:00');
  const other = gen.body.data.draft.meals.find((m) => m.mealSlotId !== lunch.mealSlotId && m.mealType === 'LUNCH');
  const patched = await A.patch(`/api/v1/meal-plans/${planId}/draft`, {
    expectedVersion: version,
    meals: [{ mealSlotId: lunch.mealSlotId, plannedTime: '12:30' }],
  });
  assert.equal(patched.status, 200);
  const changed = patched.body.data.draft.meals.find((m) => m.mealSlotId === lunch.mealSlotId);
  assert.equal(changed.plannedTime, '12:30');
  if (other) {
    const untouched = patched.body.data.draft.meals.find((m) => m.mealSlotId === other.mealSlotId);
    assert.equal(untouched.plannedTime, '13:00');
  }
  // Multi-slot patch (explicit apply-to-all): several slots update atomically.
  const dinner = patched.body.data.draft.meals.find((m) => m.mealType === 'DINNER');
  const multi = await A.patch(`/api/v1/meal-plans/${planId}/draft`, {
    expectedVersion: patched.body.data.plan.currentDraftVersion,
    meals: [
      { mealSlotId: lunch.mealSlotId, plannedTime: '12:45' },
      { mealSlotId: dinner.mealSlotId, plannedTime: '20:00' },
    ],
  });
  assert.equal(multi.status, 200);
  const lunchAgain = multi.body.data.draft.meals.find((m) => m.mealSlotId === lunch.mealSlotId);
  const dinnerAgain = multi.body.data.draft.meals.find((m) => m.mealSlotId === dinner.mealSlotId);
  assert.equal(lunchAgain.plannedTime, '12:45');
  assert.equal(dinnerAgain.plannedTime, '20:00');
  const bad = await A.patch(`/api/v1/meal-plans/${planId}/draft`, {
    expectedVersion: multi.body.data.plan.currentDraftVersion,
    meals: [{ mealSlotId: lunch.mealSlotId, plannedTime: '25:99' }],
  });
  assert.equal(bad.status, 400);
});

test('approved versions keep custom times; revisions inherit them', async () => {
  if (!URI) return;
  const future = new Date(Date.now() + 17 * 86400000).toISOString().slice(0, 10);
  const gen = await A.post('/api/v1/meal-plans/generate', { periodType: 'WEEK', date: future });
  assert.equal(gen.status, 201);
  const planId = gen.body.data.plan._id;
  const dinner = gen.body.data.draft.meals.find((m) => m.mealType === 'DINNER');
  const patched = await A.patch(`/api/v1/meal-plans/${planId}/draft`, {
    expectedVersion: gen.body.data.plan.currentDraftVersion,
    meals: [{ mealSlotId: dinner.mealSlotId, plannedTime: '21:00' }],
  });
  assert.equal(patched.status, 200);
  const approved = await A.post(`/api/v1/meal-plans/${planId}/approve`, {
    expectedVersion: patched.body.data.plan.currentDraftVersion,
  });
  assert.equal(approved.status, 200);
  const kept = approved.body.data.approved.meals.find((m) => m.mealSlotId === dinner.mealSlotId);
  assert.equal(kept.plannedTime, '21:00');
  const revision = await A.post(`/api/v1/meal-plans/${planId}/blank`, {});
  assert.equal(revision.status, 200);
  const back = revision.body.data.draft.meals.find((m) => m.mealSlotId === dinner.mealSlotId);
  assert.equal(back.plannedTime, '21:00');
});

test('grouped checkout creates one child order per restaurant atomically', async () => {
  if (!URI) return;
  const { Order } = await import('../../server/modules/orders/order.model.mjs');
  const { User } = await import('../../server/modules/auth/user.model.mjs');
  const user = await User.findOne({ emailNormalized: emailA }).lean().exec();
  const before = await Order.countDocuments({ userId: user._id }).exec();
  const key = A.idem();
  const r = await A.post('/api/v1/orders/group', {
    orderKind: 'DIRECT',
    lines: [
      { menuItemId: lunchA, quantity: 1 },
      { menuItemId: lunchB, quantity: 2 },
    ],
    contact, address, deliveryMode: 'STANDARD', paymentMethodId: methodIdA,
  }, key);
  assert.equal(r.status, 201);
  const group = r.body.data.group;
  assert.equal(group.restaurantCount, 2);
  assert.equal(group.orders.length, 2);
  assert.match(group.orderGroupId, /^MOCK-GRP-/);
  assert.equal(group.orders[0].orderGroupId, group.orderGroupId);
  assert.equal(group.orders[1].orderGroupId, group.orderGroupId);
  assert.notEqual(String(group.orders[0].restaurantId), String(group.orders[1].restaurantId));
  assert.equal(group.subtotalPaise, 8000 + 2 * 7000);
  assert.equal(group.totalPaise, 8000 + 2 * 7000);
  assert.equal(await Order.countDocuments({ userId: user._id }).exec(), before + 2);
  // Idempotent retry returns the same group without duplicates.
  const replay = await A.post('/api/v1/orders/group', {
    orderKind: 'DIRECT',
    lines: [
      { menuItemId: lunchA, quantity: 1 },
      { menuItemId: lunchB, quantity: 2 },
    ],
    contact, address, deliveryMode: 'STANDARD', paymentMethodId: methodIdA,
  }, key);
  assert.equal(replay.status, 201);
  assert.equal(replay.body.data.group.orderGroupId, group.orderGroupId);
  assert.equal(await Order.countDocuments({ userId: user._id }).exec(), before + 2);
  // Group listing returns exactly the children; other users see nothing.
  const listed = await A.get(`/api/v1/orders?groupId=${group.orderGroupId}`);
  assert.equal(listed.status, 200);
  assert.equal(listed.body.data.items.length, 2);
  const foreign = await B.get(`/api/v1/orders?groupId=${group.orderGroupId}`);
  assert.equal(foreign.status, 200);
  assert.equal(foreign.body.data.items.length, 0);
});

test('failed group checkout leaves no partial child orders', async () => {
  if (!URI) return;
  const { Order } = await import('../../server/modules/orders/order.model.mjs');
  const { User } = await import('../../server/modules/auth/user.model.mjs');
  const user = await User.findOne({ emailNormalized: emailA }).lean().exec();
  const before = await Order.countDocuments({ userId: user._id }).exec();
  const r = await A.post('/api/v1/orders/group', {
    orderKind: 'DIRECT',
    lines: [
      { menuItemId: lunchA, quantity: 1 },
      { menuItemId: '000000000000000000000000', quantity: 1 },
    ],
    contact, address, deliveryMode: 'STANDARD', paymentMethodId: methodIdA,
  }, A.idem());
  assert.equal(r.status, 422);
  assert.equal(await Order.countDocuments({ userId: user._id }).exec(), before);
});

test('direct STANDARD checkout accepts mixed meal categories incl. coffee', async () => {
  if (!URI) return;
  const r = await A.post('/api/v1/orders', {
    orderKind: 'DIRECT',
    lines: [
      { menuItemId: coffeeId, quantity: 1 },
      { menuItemId: dinnerA, quantity: 1 },
    ],
    contact, address, deliveryMode: 'STANDARD', paymentMethodId: methodIdA,
  }, A.idem());
  assert.equal(r.status, 201);
  assert.equal(r.body.data.order.totalPaise, 3000 + 9000);
});

test('campus slot checkout still rejects incompatible items by name', async () => {
  if (!URI) return;
  const slot = await C.post('/api/v1/admin/delivery-slots', {
    campusId, serviceDate: todayIST(), mealType: 'LUNCH',
    startTime: '12:30', endTime: '14:00', cutoffTime: '23:59', timeZone: 'Asia/Kolkata',
    feePaise: 2000, maxCapacity: 50, status: 'ACTIVE',
  });
  assert.equal(slot.status, 201);
  const slotId = slot.body.data.item._id;
  const ok = await A.post('/api/v1/orders', {
    orderKind: 'DIRECT',
    lines: [{ menuItemId: lunchA, quantity: 1 }],
    contact, deliveryMode: 'CAMPUS_SLOT', deliverySlotId: slotId, paymentMethodId: methodIdA,
  }, A.idem());
  assert.equal(ok.status, 201);
  const wrong = await A.post('/api/v1/orders', {
    orderKind: 'DIRECT',
    lines: [{ menuItemId: coffeeId, quantity: 1 }],
    contact, deliveryMode: 'CAMPUS_SLOT', deliverySlotId: slotId, paymentMethodId: methodIdA,
  }, A.idem());
  assert.equal(wrong.status, 422);
  assert.equal(wrong.body.error.code, 'SLOT_JOIN_NOT_ALLOWED');
  assert.match(wrong.body.error.message, /GXFilterCoffee/);
});

const validPoint = (p) => p && Number.isFinite(p.lat) && Number.isFinite(p.lng)
  && p.lat >= -90 && p.lat <= 90 && p.lng >= -180 && p.lng <= 180;

test('order detail resolves restaurant and campus locations', async () => {
  if (!URI) return;
  const r = await A.post('/api/v1/orders', {
    orderKind: 'DIRECT',
    lines: [{ menuItemId: lunchA, quantity: 1 }],
    contact, address, deliveryMode: 'STANDARD', paymentMethodId: methodIdA,
  }, A.idem());
  assert.equal(r.status, 201);
  const detail = await A.get(`/api/v1/orders/${r.body.data.order._id}`);
  assert.equal(detail.status, 200);
  assert.ok(validPoint(detail.body.data.restaurantLocation));
  assert.equal(detail.body.data.restaurantLocation.lat, 18.5214);
  assert.ok(validPoint(detail.body.data.campusLocation));
  assert.equal(detail.body.data.campusLocation.lat, 18.5204);
  // Another student's order locations are not readable.
  const foreign = await B.get(`/api/v1/orders/${r.body.data.order._id}`);
  assert.ok([403, 404].includes(foreign.status));
});

test('grouped children resolve their own restaurant locations', async () => {
  if (!URI) return;
  const r = await A.post('/api/v1/orders/group', {
    orderKind: 'DIRECT',
    lines: [
      { menuItemId: dinnerA, quantity: 1 },
      { menuItemId: lunchB, quantity: 1 },
    ],
    contact, address, deliveryMode: 'STANDARD', paymentMethodId: methodIdA,
  }, A.idem());
  assert.equal(r.status, 201);
  const [c1, c2] = r.body.data.group.orders;
  const d1 = await A.get(`/api/v1/orders/${c1._id}`);
  const d2 = await A.get(`/api/v1/orders/${c2._id}`);
  assert.equal(d1.status, 200);
  assert.equal(d2.status, 200);
  assert.ok(validPoint(d1.body.data.restaurantLocation));
  assert.ok(validPoint(d2.body.data.restaurantLocation));
  assert.notDeepEqual(d1.body.data.restaurantLocation, d2.body.data.restaurantLocation);
});

test('missing restaurant coordinates surface as explicit nulls and admin can set them', async () => {
  if (!URI) return;
  const { Restaurant } = await import('../../server/modules/catalog/restaurant.model.mjs');
  const { MenuItem } = await import('../../server/modules/catalog/menuItem.model.mjs');
  const { Campus } = await import('../../server/modules/catalog/campus.model.mjs');
  const campus = await Campus.findById(campusId).exec();
  const bare = await Restaurant.create({
    name: `GXBare-${stamp}`, campusIds: [campus._id], cuisineLabels: ['North Indian'],
    status: 'ACTIVE', sourceType: 'DEMO', isDemo: true,
  });
  const item = await MenuItem.create({
    restaurantId: bare._id, campusIds: [campus._id], name: `GXBareMeal-${stamp}`,
    mealTypes: ['LUNCH'], pricePaise: 5000, category: 'Home-Style', dietLabels: ['VEG'],
    veg: true, allergenKnown: true, allergenSource: 'VERIFIED',
    availabilityStatus: 'AVAILABLE', cuisineLabels: ['North Indian'],
    nutrition: { energyKcal: 500, proteinG: 18, carbG: 60, fatG: 12, quality: 'ESTIMATED', foodGroups: ['cereals'], fried: false },
  });
  const r = await A.post('/api/v1/orders', {
    orderKind: 'DIRECT',
    lines: [{ menuItemId: String(item._id), quantity: 1 }],
    contact, address, deliveryMode: 'STANDARD', paymentMethodId: methodIdA,
  }, A.idem());
  assert.equal(r.status, 201);
  const orderId = r.body.data.order._id;
  const before = await A.get(`/api/v1/orders/${orderId}`);
  assert.equal(before.status, 200);
  assert.equal(before.body.data.restaurantLocation, null);
  assert.ok(validPoint(before.body.data.campusLocation));
  // Admin backfill through the strict API schema (location is allowed).
  const patched = await C.patch(`/api/v1/admin/restaurants/${bare._id}`, { location: { lat: 18.5224, lng: 73.8587 } });
  assert.equal(patched.status, 200);
  const after = await A.get(`/api/v1/orders/${orderId}`);
  assert.equal(after.status, 200);
  assert.ok(validPoint(after.body.data.restaurantLocation));
  // Cancellation lifecycle is unaffected by location data.
  const cancelled = await A.post(`/api/v1/orders/${orderId}/cancel`, {}, A.idem());
  assert.equal(cancelled.status, 200);
});

// Commerce integration journey: discovery catalog, cart checkout (DIRECT
// orders), campus-slot pickup, cancel/refund and add-to-plan. Requires
// MONGODB_URI_TEST (or MONGODB_URI). Run: npm run test:integration
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../../server/app.mjs';
import { connectDb, disconnectDb } from '../../server/shared/db/connect.mjs';

const URI = process.env.MONGODB_URI_TEST || process.env.MONGODB_URI;
const app = createApp();
const stamp = Date.now().toString(36);
const emailA = `cxa-${stamp}@example.com`;
const emailB = `cxb-${stamp}@example.com`;
const emailC = `cxc-${stamp}@example.com`;
const PASS = 'Str0ng!Pass-1';

function client() {
  const agent = request.agent(app);
  let csrf = null;
  const wrap = (res) => {
    if (res.body?.data?.csrfToken) csrf = res.body.data.csrfToken;
    return res;
  };
  const idem = () => `cx-${stamp}-${Math.random().toString(36).slice(2, 12)}`;
  return {
    agent, idem,
    get: async (url) => wrap(await agent.get(url)),
    post: async (url, body = {}, key = null) => {
      const r = agent.post(url).set('X-CSRF-Token', csrf || '');
      if (key) r.set('Idempotency-Key', key);
      return wrap(await r.send(body));
    },
    put: async (url, body = {}) => wrap(await agent.put(url).set('X-CSRF-Token', csrf || '').send(body)),
  };
}

const A = client();
const B = client();
const C = client();

let campusId; let restId; let rest2Id;
let lunchIds = []; let dinnerIds = [];
let methodIdA; let slotId;
let directOrderId; let directPaymentId;

const todayIST = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

const contact = { name: 'CX Student', phone: '9876543210' };
const address = {
  label: 'HOSTEL', house: 'H-4', street: 'Campus Road', locality: 'North Campus',
  city: 'Pune', state: 'MH', postalCode: '411001',
};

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
  const campus = await Campus.create({ name: `CX-${stamp}`, slug: `cx-${stamp}`, timeZone: 'Asia/Kolkata', status: 'ACTIVE', isDemo: true });
  campusId = String(campus._id);
  const r1 = await Restaurant.create({ name: `CXRK-${stamp}`, campusIds: [campus._id], cuisineLabels: ['North Indian'], status: 'ACTIVE', sourceType: 'DEMO', isDemo: true, demoRating: 4.2, demoEtaMinutes: 25, priceBand: 'MID' });
  const r2 = await Restaurant.create({ name: `CXRK2-${stamp}`, campusIds: [campus._id], cuisineLabels: ['South Indian'], status: 'ACTIVE', sourceType: 'DEMO', isDemo: true, demoRating: 4.5, demoEtaMinutes: 20, priceBand: 'BUDGET' });
  restId = String(r1._id);
  rest2Id = String(r2._id);
  const mk = (restaurantId, name, mealTypes, price, category, extra = {}) => ({
    restaurantId, campusIds: [campus._id], name, mealTypes, pricePaise: price, category,
    dietLabels: ['VEG'], veg: true, allergenKnown: true, allergenSource: 'VERIFIED',
    availabilityStatus: 'AVAILABLE', cuisineLabels: ['North Indian'],
    nutrition: { energyKcal: 500, proteinG: 18, carbG: 60, fatG: 12, quality: 'ESTIMATED', foodGroups: ['cereals'], fried: false },
    ...extra,
  });
  const docs = [
    mk(r1._id, `CXMasalaDosa-${stamp}`, ['BREAKFAST'], 7900, 'South Indian'),
    mk(r1._id, `CXLunchA-${stamp}`, ['LUNCH'], 8000, 'Home-Style'),
    mk(r1._id, `CXLunchB-${stamp}`, ['LUNCH'], 8200, 'North Indian'),
    mk(r1._id, `CXLunchC-${stamp}`, ['LUNCH'], 8400, 'Rice & Biryani'),
    mk(r1._id, `CXLunchD-${stamp}`, ['LUNCH'], 8600, 'Thali'),
    mk(r1._id, `CXLunchE-${stamp}`, ['LUNCH'], 8800, 'Combos'),
    mk(r1._id, `CXDinnerA-${stamp}`, ['DINNER'], 9000, 'North Indian'),
    mk(r1._id, `CXDinnerB-${stamp}`, ['DINNER'], 9200, 'Chinese'),
    mk(r1._id, `CXDinnerC-${stamp}`, ['DINNER'], 9400, 'Healthy Bowls'),
    mk(r1._id, `CXDinnerD-${stamp}`, ['DINNER'], 9600, 'Rolls & Wraps'),
    mk(r1._id, `CXDinnerE-${stamp}`, ['DINNER'], 9800, 'Home-Style'),
    mk(r1._id, `CXSnackA-${stamp}`, ['EVENING', 'LATE_NIGHT'], 4500, 'Snacks'),
    mk(r2._id, `CXOther-${stamp}`, ['LUNCH'], 7000, 'South Indian'),
    mk(r1._id, `CXHidden-${stamp}`, ['LUNCH'], 7500, 'North Indian', { availabilityStatus: 'UNAVAILABLE' }),
  ];
  const created = await MenuItem.insertMany(docs);
  const byName = new Map(created.map((d) => [d.name, String(d._id)]));
  lunchIds = [byName.get(`CXLunchA-${stamp}`), byName.get(`CXLunchB-${stamp}`)];
  dinnerIds = [byName.get(`CXDinnerA-${stamp}`)];
  // Student A: full checkout prerequisites.
  const reg = await A.post('/api/v1/auth/register', { email: emailA, password: PASS, displayName: 'CX A', campusId, adultConfirmed: true });
  assert.equal(reg.status, 201);
  assert.equal(await A.put('/api/v1/users/me/preferences', { dietType: 'VEG', allergens: [] }).then((r) => r.status), 200);
  assert.equal(await A.put('/api/v1/budget', { weeklyPaise: 500000, perMealPaise: 50000, monthlyPaise: 2000000, dailyPaise: 300000 }).then((r) => r.status), 200);
  const m = await A.post('/api/v1/payments/methods', { methodType: 'DEMO_WALLET', nickname: 'CX wallet' });
  assert.equal(m.status, 201);
  methodIdA = m.body.data.item._id;
  const md = await A.post('/api/v1/payments/mandates', {
    paymentMethodId: methodIdA, dailyCapPaise: 200000, weeklyCapPaise: 500000, monthlyCapPaise: 1500000,
    perOrderCapPaise: 60000, consentVersion: 'mandate-demo-v1', consentConfirmed: true,
  });
  assert.equal(md.status, 201);
  // Student B: isolation probe. Student C: admin for slot creation.
  assert.equal((await B.post('/api/v1/auth/register', { email: emailB, password: PASS, displayName: 'CX B', campusId, adultConfirmed: true })).status, 201);
  assert.equal((await C.post('/api/v1/auth/register', { email: emailC, password: PASS, displayName: 'CX C', campusId, adultConfirmed: true })).status, 201);
  const { User } = await import('../../server/modules/auth/user.model.mjs');
  await User.updateOne({ emailNormalized: emailC }, { $set: { role: 'ADMIN' } }).exec();
});

after(async () => {
  if (!URI) return;
  const mods = [
    '../../server/modules/auth/user.model.mjs', '../../server/modules/auth/session.model.mjs',
    '../../server/modules/users/profile.model.mjs', '../../server/modules/users/preferences.model.mjs',
    '../../server/modules/users/consent.model.mjs', '../../server/modules/budget/budget.model.mjs',
    '../../server/modules/plans/plan.model.mjs', '../../server/modules/plans/version.model.mjs',
    '../../server/modules/plans/plannedMeal.model.mjs',
    '../../server/modules/payments/paymentMethod.model.mjs', '../../server/modules/payments/mockMandate.model.mjs',
    '../../server/modules/payments/mockPayment.model.mjs', '../../server/modules/payments/mockRefund.model.mjs',
    '../../server/modules/orders/order.model.mjs', '../../server/modules/orders/orderEvent.model.mjs',
    '../../server/modules/delivery/batchMembership.model.mjs', '../../server/modules/delivery/pickupVerification.model.mjs',
    '../../server/shared/idempotency/keys.model.mjs',
  ];
  const { User } = await import('../../server/modules/auth/user.model.mjs');
  const users = await User.find({ emailNormalized: { $in: [emailA, emailB, emailC] } }).select('_id').lean();
  const ids = users.map((u) => u._id);
  for (const m of mods) {
    const mod = await import(m);
    const Model = Object.values(mod).find((v) => v && v.deleteMany);
    if (Model && ids.length > 0) {
      // eslint-disable-next-line no-await-in-loop
      await Model.deleteMany({ $or: [{ userId: { $in: ids } }, { _id: { $in: ids } }, { actorId: { $in: ids } }] }).exec();
    }
  }
  const { Campus } = await import('../../server/modules/catalog/campus.model.mjs');
  const { Restaurant } = await import('../../server/modules/catalog/restaurant.model.mjs');
  const { MenuItem } = await import('../../server/modules/catalog/menuItem.model.mjs');
  const { DeliverySlot } = await import('../../server/modules/delivery/deliverySlot.model.mjs');
  const { CampusBatch } = await import('../../server/modules/delivery/campusBatch.model.mjs');
  const { OutboxEvent } = await import('../../server/shared/outbox/outbox.model.mjs');
  const { AuditLog } = await import('../../server/shared/audit/audit.mjs');
  const slots = await DeliverySlot.find({ campusId }).select('_id').lean();
  await CampusBatch.deleteMany({ slotId: { $in: slots.map((s) => s._id) } });
  await DeliverySlot.deleteMany({ campusId });
  await Campus.deleteMany({ slug: `cx-${stamp}` });
  await Restaurant.deleteMany({ name: { $regex: `CXRK.*${stamp}` } });
  await MenuItem.deleteMany({ name: { $regex: stamp } });
  await OutboxEvent.deleteMany({ userId: { $in: ids } });
  await AuditLog.deleteMany({ actorId: { $in: ids } });
  await disconnectDb();
});

test('catalog discovery: unfiltered defaults, search, category and price', async () => {
  if (!URI) return;
  const all = await A.get('/api/v1/menu-items');
  assert.equal(all.status, 200);
  // 13 available campus items (the 14th fixture is UNAVAILABLE).
  assert.equal(all.body.data.total, 13);
  const q = await A.get(`/api/v1/menu-items?q=CXMasalaDosa-${stamp}`);
  assert.equal(q.body.data.total, 1);
  const cat = await A.get('/api/v1/menu-items?category=North%20Indian');
  assert.ok(cat.body.data.total >= 2);
  const cheap = await A.get('/api/v1/menu-items?maxPricePaise=5000');
  assert.ok(cheap.body.data.items.every((i) => i.pricePaise <= 5000));
  const none = await A.get('/api/v1/menu-items?q=zzz-no-such-dish');
  assert.equal(none.body.data.total, 0);
  const menu = await A.get(`/api/v1/restaurants/${restId}/menu?category=South%20Indian`);
  assert.equal(menu.status, 200);
  assert.equal(menu.body.data.items.length, 1);
  const rests = await A.get('/api/v1/restaurants');
  assert.ok(rests.body.data.items.some((r) => r._id === restId && r.demoRating === 4.2));
});

test('direct order: standard delivery journey with snapshots', async () => {
  if (!URI) return;
  const body = {
    orderKind: 'DIRECT',
    lines: [{ menuItemId: lunchIds[0], quantity: 2 }, { menuItemId: lunchIds[1], quantity: 1 }],
    contact, address,
    deliveryMode: 'STANDARD', paymentMethodId: methodIdA,
  };
  const r = await A.post('/api/v1/orders', body, A.idem());
  assert.equal(r.status, 201);
  const order = r.body.data.order;
  assert.equal(order.orderKind, 'DIRECT');
  assert.equal(order.simulated, true);
  assert.equal(order.provider, 'MOCK');
  assert.equal(order.lines.length, 2);
  assert.equal(order.lines[0].lineTotalPaise, 16000);
  assert.equal(order.totalPaise, 24200);
  assert.equal(order.contactSnapshot.phone, '9876543210');
  assert.equal(order.addressSnapshot.postalCode, '411001');
  assert.equal(order.serviceDate, todayIST());
  directOrderId = order._id;
  directPaymentId = r.body.data.payment._id;
  const detail = await A.get(`/api/v1/orders/${directOrderId}`);
  assert.equal(detail.status, 200);
  assert.equal(detail.body.data.lines.length, 2);
  const timeline = await A.get(`/api/v1/orders/${directOrderId}/timeline`);
  assert.equal(timeline.status, 200);
  assert.ok(timeline.body.data.events.length >= 2);
  const isolated = await B.get(`/api/v1/orders/${directOrderId}`);
  assert.equal(isolated.status, 404);
});

test('direct order: idempotent replay and key-reuse conflict', async () => {
  if (!URI) return;
  const body = {
    orderKind: 'DIRECT', lines: [{ menuItemId: dinnerIds[0], quantity: 1 }],
    contact, address, deliveryMode: 'STANDARD', paymentMethodId: methodIdA,
  };
  const key = A.idem();
  const first = await A.post('/api/v1/orders', body, key);
  assert.equal(first.status, 201);
  const replay = await A.post('/api/v1/orders', body, key);
  assert.equal(replay.status, 201);
  assert.equal(replay.body.data.order._id, first.body.data.order._id);
  const changed = await A.post('/api/v1/orders', { ...body, lines: [{ menuItemId: dinnerIds[0], quantity: 2 }] }, key);
  assert.equal(changed.status, 409);
});

test('direct order: validation rejects bad payloads', async () => {
  if (!URI) return;
  const base = {
    orderKind: 'DIRECT', lines: [{ menuItemId: lunchIds[0], quantity: 1 }],
    contact, address, deliveryMode: 'STANDARD', paymentMethodId: methodIdA,
  };
  const mixed = await A.post('/api/v1/orders', {
    ...base, lines: [{ menuItemId: lunchIds[0], quantity: 1 }, { menuItemId: (await (await import('../../server/modules/catalog/menuItem.model.mjs')).MenuItem.findOne({ name: `CXOther-${stamp}` }).lean().exec())._id, quantity: 1 }],
  }, A.idem());
  assert.equal(mixed.status, 422);
  assert.equal(mixed.body.error.code, 'ORDER_NOT_ELIGIBLE');
  const badPhone = await A.post('/api/v1/orders', { ...base, contact: { name: 'x', phone: '123' } }, A.idem());
  assert.equal(badPhone.status, 400);
  const noAddr = await A.post('/api/v1/orders', { ...base, address: undefined }, A.idem());
  assert.equal(noAddr.status, 400);
  const overCap = await A.post('/api/v1/orders', { ...base, lines: [{ menuItemId: lunchIds[0], quantity: 10 }] }, A.idem());
  assert.equal(overCap.status, 422);
  assert.equal(overCap.body.error.code, 'MANDATE_CAP_EXCEEDED');
});

test('direct order: invalid coupon fails 400 with a usable message (checkout regression)', async () => {
  if (!URI) return;
  const base = {
    orderKind: 'DIRECT', lines: [{ menuItemId: lunchIds[0], quantity: 1 }],
    contact, address, deliveryMode: 'STANDARD', paymentMethodId: methodIdA,
  };
  const { Order } = await import('../../server/modules/orders/order.model.mjs');
  const { User } = await import('../../server/modules/auth/user.model.mjs');
  const user = await User.findOne({ emailNormalized: emailA }).lean().exec();
  const before = await Order.countDocuments({ userId: user._id }).exec();
  const badCoupon = await A.post('/api/v1/orders', { ...base, couponCode: 'NOPE-NOT-REAL' }, A.idem());
  assert.equal(badCoupon.status, 400);
  assert.equal(badCoupon.body.error.code, 'VALIDATION_ERROR');
  assert.match(badCoupon.body.error.message, /coupon/i);
  // No order persisted by the rejected request.
  assert.equal(await Order.countDocuments({ userId: user._id }).exec(), before);
});

test('direct order: campus slot join returns a one-time pickup code', async () => {
  if (!URI) return;
  const slot = await C.post('/api/v1/admin/delivery-slots', {
    campusId, serviceDate: todayIST(), mealType: 'LUNCH',
    startTime: '12:00', endTime: '14:00', cutoffTime: '23:59', timeZone: 'Asia/Kolkata',
    feePaise: 2000, maxCapacity: 50, status: 'ACTIVE',
  });
  assert.equal(slot.status, 201);
  slotId = slot.body.data.item._id;
  const r = await A.post('/api/v1/orders', {
    orderKind: 'DIRECT', lines: [{ menuItemId: lunchIds[0], quantity: 1 }],
    contact, deliveryMode: 'CAMPUS_SLOT', deliverySlotId: slotId, paymentMethodId: methodIdA,
  }, A.idem());
  assert.equal(r.status, 201);
  assert.equal(r.body.data.order.totalPaise, 10000);
  assert.equal(typeof r.body.data.pickupCode, 'string');
  assert.equal(r.body.data.pickupCode.length, 8);
  // Dinner item is not served for the LUNCH slot.
  const wrong = await A.post('/api/v1/orders', {
    orderKind: 'DIRECT', lines: [{ menuItemId: dinnerIds[0], quantity: 1 }],
    contact, deliveryMode: 'CAMPUS_SLOT', deliverySlotId: slotId, paymentMethodId: methodIdA,
  }, A.idem());
  assert.equal(wrong.status, 422);
  assert.equal(wrong.body.error.code, 'SLOT_JOIN_NOT_ALLOWED');
});

test('direct order: cancel produces a simulated refund', async () => {
  if (!URI) return;
  const res = await C.post(`/api/v1/admin/payments/${directPaymentId}/resolve`, { scenario: 'SUCCESS' });
  assert.ok(res.status === 200 || res.body?.error?.code === 'PAYMENT_ALREADY_RESOLVED');
  const c = await A.post(`/api/v1/orders/${directOrderId}/cancel`, {}, A.idem());
  assert.equal(c.status, 200);
  assert.equal(c.body.data.order.status, 'CANCELLED');
  assert.ok(c.body.data.refund);
  assert.equal(c.body.data.refund.amountPaise, 24200);
  assert.match(c.body.data.refund.refundReference, /^MOCK-REF-/);
  const again = await A.post(`/api/v1/orders/${directOrderId}/cancel`, {}, A.idem());
  assert.equal(again.status, 422);
  assert.equal(again.body.error.code, 'ORDER_CANCEL_NOT_ALLOWED');
});

test('add to plan: catalog dish lands in the draft slot', async () => {
  if (!URI) return;
  const future = new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10);
  const gen = await A.post('/api/v1/meal-plans/generate', { periodType: 'WEEK', date: future });
  assert.equal(gen.status, 201);
  const planId = gen.body.data.plan._id;
  const version = gen.body.data.plan.currentDraftVersion;
  const slot = gen.body.data.draft.meals.find((m) => m.mealType === 'LUNCH');
  assert.ok(slot);
  const rep = await A.post(`/api/v1/meal-plans/${planId}/draft/replace-meal`, {
    expectedVersion: version, mealSlotId: slot.mealSlotId, menuItemId: lunchIds[0],
  });
  assert.equal(rep.status, 200);
  // Dinner-only dish is rejected for a lunch slot.
  const bad = await A.post(`/api/v1/meal-plans/${planId}/draft/replace-meal`, {
    expectedVersion: rep.body.data.plan.currentDraftVersion, mealSlotId: slot.mealSlotId, menuItemId: dinnerIds[0],
  });
  assert.equal(bad.status, 400);
});

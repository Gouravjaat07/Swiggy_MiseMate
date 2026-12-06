// Phase 2 integration journey against a real MongoDB replica set.
// Requires MONGODB_URI_TEST (or MONGODB_URI). Run: npm run test:integration
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../../server/app.mjs';
import { connectDb, disconnectDb } from '../../server/shared/db/connect.mjs';

const URI = process.env.MONGODB_URI_TEST || process.env.MONGODB_URI;
const app = createApp();
const stamp = Date.now().toString(36);
const emailA = `p2a-${stamp}@example.com`;
const emailB = `p2b-${stamp}@example.com`;
const emailC = `p2c-${stamp}@example.com`;
const PASS = 'Str0ng!Pass-1';

function client() {
  const agent = request.agent(app);
  let csrf = null;
  const wrap = (res) => {
    if (res.body?.data?.csrfToken) csrf = res.body.data.csrfToken;
    return res;
  };
  const idem = () => `t-${stamp}-${Math.random().toString(36).slice(2, 12)}`;
  return {
    agent, idem,
    get: async (url) => wrap(await agent.get(url)),
    post: async (url, body = {}, key = null) => {
      const r = agent.post(url).set('X-CSRF-Token', csrf || '');
      if (key) r.set('Idempotency-Key', key);
      return wrap(await r.send(body));
    },
    put: async (url, body = {}) => wrap(await agent.put(url).set('X-CSRF-Token', csrf || '').send(body)),
    patch: async (url, body = {}) => wrap(await agent.patch(url).set('X-CSRF-Token', csrf || '').send(body)),
  };
}

const A = client();
const B = client();
const C = client();
const needDb = () => { if (!URI) test.skip('requires MONGODB_URI_TEST'); };

let campusId; let userIdA; let planIdA; let draftMealsA = [];
let setupB; let setupC;
let methodIdA; let mandateIdA; let slotIdS1; let couponId;
let orderStd; let orderSlot;

async function setupStudent(cli, email) {
  const reg = await cli.post('/api/v1/auth/register', { email, password: PASS, displayName: 'P2', campusId, adultConfirmed: true });
  assert.equal(reg.status, 201);
  const prefs = await cli.put('/api/v1/users/me/preferences', { dietType: 'VEG', allergens: [] });
  assert.equal(prefs.status, 200);
  const bud = await cli.put('/api/v1/budget', { weeklyPaise: 500000, perMealPaise: 50000, monthlyPaise: 2000000, dailyPaise: 100000 });
  assert.equal(bud.status, 200);
  // Future week: every meal is orderable regardless of the weekday the suite runs on.
  const future = new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10);
  const gen = await cli.post('/api/v1/meal-plans/generate', { periodType: 'WEEK', date: future });
  assert.equal(gen.status, 201);
  const planId = gen.body.data.plan._id;
  const v = gen.body.data.plan.currentDraftVersion;
  const appr = await cli.post(`/api/v1/meal-plans/${planId}/approve`, { expectedVersion: v });
  assert.equal(appr.status, 200);
  return { userId: reg.body.data.user.id, planId, meals: gen.body.data.draft.meals };
}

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
  const campus = await Campus.create({ name: `P2-${stamp}`, slug: `p2-${stamp}`, timeZone: 'Asia/Kolkata', status: 'ACTIVE', isDemo: true });
  campusId = String(campus._id);
  const rest = await Restaurant.create({ name: `P2RK-${stamp}`, campusIds: [campus._id], cuisineLabels: ['North Indian'], status: 'ACTIVE', sourceType: 'DEMO', isDemo: true });
  const mk = (name, mealTypes, price, n) => ({
    restaurantId: rest._id, campusIds: [campus._id], name, mealTypes, pricePaise: price,
    dietLabels: ['VEG'], veg: true, allergenKnown: true, allergenSource: 'VERIFIED',
    availabilityStatus: 'AVAILABLE', cuisineLabels: ['North Indian'],
    nutrition: { energyKcal: 500, proteinG: 18 + n, carbG: 60, fatG: 12, quality: 'MEASURED', foodGroups: ['cereals'], fried: false, grainRole: n % 2 ? 'wheat' : 'rice' },
  });
  const docs = [];
  for (let n = 0; n < 5; n++) {
    docs.push(mk(`P2L${n}-${stamp}`, ['LUNCH'], 8000 + n * 100, n));
    docs.push(mk(`P2D${n}-${stamp}`, ['DINNER'], 9000 + n * 100, n));
  }
  await MenuItem.insertMany(docs);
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
    '../../server/modules/autoOrder/autoOrderSettings.model.mjs',
    '../../server/modules/rewards/mealEvent.model.mjs', '../../server/modules/rewards/streak.model.mjs',
    '../../server/modules/rewards/streakPause.model.mjs', '../../server/modules/rewards/rewardClaim.model.mjs',
    '../../server/modules/notifications/notification.model.mjs', '../../server/modules/support/supportTicket.model.mjs',
    '../../server/shared/idempotency/keys.model.mjs', '../../server/jobs/scheduledJob.model.mjs',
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
  const { Coupon } = await import('../../server/modules/rewards/coupon.model.mjs');
  const { OutboxEvent } = await import('../../server/shared/outbox/outbox.model.mjs');
  const { AuditLog } = await import('../../server/shared/audit/audit.mjs');
  const slots = await DeliverySlot.find({ campusId }).select('_id').lean();
  await CampusBatch.deleteMany({ slotId: { $in: slots.map((s) => s._id) } });
  await DeliverySlot.deleteMany({ campusId });
  await Campus.deleteMany({ slug: `p2-${stamp}` });
  await Restaurant.deleteMany({ name: `P2RK-${stamp}` });
  await MenuItem.deleteMany({ name: { $regex: stamp } });
  await Coupon.deleteMany({ code: { $regex: `P2${stamp.toUpperCase()}` } });
  await OutboxEvent.deleteMany({ userId: { $in: ids } });
  await AuditLog.deleteMany({ actorId: { $in: ids } });
  await disconnectDb();
});

test('phase2 setup: three students with approved plans; C becomes admin', async () => {
  needDb(); if (!URI) return;
  const a = await setupStudent(A, emailA);
  userIdA = a.userId; planIdA = a.planId; draftMealsA = a.meals;
  setupB = await setupStudent(B, emailB);
  setupC = await setupStudent(C, emailC);
  const { User } = await import('../../server/modules/auth/user.model.mjs');
  await User.updateOne({ emailNormalized: emailC }, { $set: { role: 'ADMIN' } }).exec();
  const me = await C.get('/api/v1/auth/me');
  assert.equal(me.body.data.user.role, 'ADMIN');
});

test('payments: strict methods, mandate lifecycle, no real credentials', async () => {
  needDb(); if (!URI) return;
  const leak = await A.post('/api/v1/payments/methods', { methodType: 'DEMO_UPI', nickname: 'x', cardNumber: '4111111111111111' });
  assert.equal(leak.status, 400);
  assert.equal(leak.body.error.code, 'VALIDATION_ERROR');
  const bad = await A.post('/api/v1/payments/methods', { methodType: 'VISA', nickname: 'x' });
  assert.equal(bad.status, 400);
  const mk = await A.post('/api/v1/payments/methods', { methodType: 'DEMO_WALLET', nickname: 'Demo wallet' });
  assert.equal(mk.status, 201);
  assert.equal(mk.body.data.item.simulated, true);
  methodIdA = mk.body.data.item._id;
  const list = await A.get('/api/v1/payments/methods');
  assert.equal(list.body.data.items.length, 1);

  const noConsent = await A.post('/api/v1/payments/mandates', {
    paymentMethodId: methodIdA, dailyCapPaise: 200000, weeklyCapPaise: 200000, monthlyCapPaise: 800000,
    perOrderCapPaise: 30000, consentVersion: 'mandate-demo-v1', consentConfirmed: false,
  });
  assert.equal(noConsent.status, 400);
  // Daily cap covers the suite's accumulated same-day simulated spend (~53k paise).
  const caps = { paymentMethodId: methodIdA, dailyCapPaise: 200000, weeklyCapPaise: 200000, monthlyCapPaise: 800000, perOrderCapPaise: 30000, consentVersion: 'mandate-demo-v1', consentConfirmed: true };
  const created = await A.post('/api/v1/payments/mandates', caps);
  assert.equal(created.status, 201);
  assert.equal(created.body.data.item.simulated, true);
  mandateIdA = created.body.data.item._id;
  const dup = await A.post('/api/v1/payments/mandates', caps);
  assert.equal(dup.status, 409);
  const susp = await A.post(`/api/v1/payments/mandates/${mandateIdA}/suspend`, {});
  assert.equal(susp.status, 200);
  assert.equal(susp.body.data.item.status, 'SUSPENDED');
  const act = await A.post(`/api/v1/payments/mandates/${mandateIdA}/activate`, {});
  assert.equal(act.body.data.item.status, 'ACTIVE');
  const cur = await A.get('/api/v1/payments/mandates/current');
  assert.equal(cur.body.data.item._id, mandateIdA);
});

test('auto-order: consent gating, mandate caps, durable scheduling', async () => {
  needDb(); if (!URI) return;
  const noConsent = await A.post('/api/v1/auto-order/enable', {
    mandateId: mandateIdA, consentVersion: 'auto-order-demo-v1', consentConfirmed: false,
    caps: { perOrderPaise: 10000, dailyPaise: 20000, weeklyPaise: 100000, monthlyPaise: 400000 },
  });
  assert.equal(noConsent.status, 400);
  const overCap = await A.post('/api/v1/auto-order/enable', {
    mandateId: mandateIdA, consentVersion: 'auto-order-demo-v1', consentConfirmed: true,
    caps: { perOrderPaise: 99999999, dailyPaise: 20000, weeklyPaise: 100000, monthlyPaise: 400000 },
  });
  assert.equal(overCap.status, 400);
  const en = await A.post('/api/v1/auto-order/enable', {
    mandateId: mandateIdA, consentVersion: 'auto-order-demo-v1', consentConfirmed: true,
    caps: { perOrderPaise: 20000, dailyPaise: 40000, weeklyPaise: 150000, monthlyPaise: 600000 },
    paymentScenario: 'SUCCESS',
  });
  assert.equal(en.status, 200);
  assert.ok(en.body.data.scheduled > 0);
  assert.equal(en.body.data.simulated, true);
  const settings = await A.get('/api/v1/auto-order/settings');
  assert.equal(settings.body.data.settings.enabled, true);
  assert.ok(settings.body.data.pendingJobs > 0);
  // Re-enable is idempotent: stable job identities, no duplicates.
  const again = await A.post('/api/v1/auto-order/enable', {
    mandateId: mandateIdA, consentVersion: 'auto-order-demo-v1', consentConfirmed: true,
    caps: { perOrderPaise: 20000, dailyPaise: 40000, weeklyPaise: 150000, monthlyPaise: 600000 },
    paymentScenario: 'SUCCESS',
  });
  assert.equal(again.body.data.scheduled, 0);
});

test('orders: manual STANDARD lifecycle to simulated delivery', async () => {
  needDb(); if (!URI) return;
  const slot = draftMealsA.find((m) => m.mealType === 'LUNCH' && m.menuItemId);
  const created = await A.post('/api/v1/orders', {
    planId: planIdA, mealSlotId: slot.mealSlotId, deliveryMode: 'STANDARD', paymentMethodId: methodIdA,
  }, A.idem());
  assert.equal(created.status, 201);
  assert.equal(created.body.data.order.simulated, true);
  assert.equal(created.body.data.order.status, 'PAYMENT_PENDING');
  assert.equal(created.body.data.payment.status, 'PENDING');
  orderStd = created.body.data.order;

  // Duplicate logical meal is rejected even with a fresh key.
  const dup = await A.post('/api/v1/orders', {
    planId: planIdA, mealSlotId: slot.mealSlotId, deliveryMode: 'STANDARD', paymentMethodId: methodIdA,
  }, A.idem());
  assert.equal(dup.status, 409);
  assert.equal(dup.body.error.code, 'ORDER_ALREADY_EXISTS');

  // Simulate payment success, then run the worker outcome handler directly.
  const sim = await A.post(`/api/v1/payments/${created.body.data.payment._id}/simulate`, { scenario: 'SUCCESS' });
  assert.equal(sim.status, 200);
  const { getOutboxHandlers } = await import('../../server/jobs/registry.mjs');
  await import('../../server/jobs/handlers/paymentOutcome.handler.mjs');
  for (const h of getOutboxHandlers('ORDER_PAYMENT_SUCCEEDED')) {
    await h({ eventKey: `pay:${created.body.data.payment._id}:SUCCEEDED`, payload: { orderId: orderStd._id } });
  }
  const confirmed = await A.get(`/api/v1/orders/${orderStd._id}`);
  assert.equal(confirmed.body.data.status, 'CONFIRMED');

  for (const expected of ['PREPARING', 'READY', 'DELIVERED']) {
    const adv = await A.post(`/api/v1/orders/${orderStd._id}/advance`, {});
    assert.equal(adv.status, 200);
    assert.equal(adv.body.data.order.status, expected);
  }
  const timeline = await A.get(`/api/v1/orders/${orderStd._id}/timeline`);
  assert.ok(timeline.body.data.events.length >= 5);

  // Meal event + streak via the delivery outbox handler (idempotent replay safe).
  await import('../../server/jobs/handlers/mealEvents.handler.mjs');
  const evt = { eventKey: `order:${orderStd._id}:delivered`, payload: { orderId: orderStd._id } };
  for (const h of getOutboxHandlers('ORDER_DELIVERED')) {
    await h(evt);
    await h(evt); // replay must not duplicate
  }
  const streak = await A.get('/api/v1/streaks');
  assert.ok(streak.body.data.streak.best >= 1);
});

test('orders: idempotency replay, key reuse, ineligible meals', async () => {
  needDb(); if (!URI) return;
  const lunches = draftMealsA.filter((m) => m.mealType === 'LUNCH' && m.menuItemId);
  const slot = lunches[1];
  const key = A.idem();
  const body = { planId: planIdA, mealSlotId: slot.mealSlotId, deliveryMode: 'STANDARD', paymentMethodId: methodIdA };
  const first = await A.post('/api/v1/orders', body, key);
  assert.equal(first.status, 201);
  const replay = await A.post('/api/v1/orders', body, key);
  assert.equal(replay.status, 201);
  assert.equal(replay.body.meta.replayed, true);
  assert.equal(replay.body.data.order._id, first.body.data.order._id);
  const changed = await A.post('/api/v1/orders', { ...body, quantity: 2 }, key);
  assert.equal(changed.status, 409);
  assert.equal(changed.body.error.code, 'IDEMPOTENCY_KEY_REUSED');

  // Skipped meals cannot be ordered.
  const skipSlot = lunches[2].mealSlotId;
  const plan = await A.get(`/api/v1/meal-plans/${planIdA}`);
  await A.post(`/api/v1/meal-plans/${planIdA}/meals/${encodeURIComponent(skipSlot)}/skip`, { expectedVersion: plan.body.data.plan.currentDraftVersion });
  const appr = await A.get(`/api/v1/meal-plans/${planIdA}`);
  await A.post(`/api/v1/meal-plans/${planIdA}/approve`, { expectedVersion: appr.body.data.plan.currentDraftVersion });
  const bad = await A.post('/api/v1/orders', { planId: planIdA, mealSlotId: skipSlot, deliveryMode: 'STANDARD', paymentMethodId: methodIdA }, A.idem());
  assert.equal(bad.status, 422);
  assert.equal(bad.body.error.code, 'ORDER_NOT_ELIGIBLE');
});

test('orders: cancel refunds, timeout reconciles from evidence', async () => {
  needDb(); if (!URI) return;
  const lunches = draftMealsA.filter((m) => m.mealType === 'LUNCH' && m.menuItemId);
  // Cancel with simulated success settles a full mock refund.
  const o = await A.post('/api/v1/orders', {
    planId: planIdA, mealSlotId: lunches[3].mealSlotId, deliveryMode: 'STANDARD', paymentMethodId: methodIdA,
  }, A.idem());
  assert.equal(o.status, 201);
  await A.post(`/api/v1/payments/${o.body.data.payment._id}/simulate`, { scenario: 'SUCCESS' });
  const cancel = await A.post(`/api/v1/orders/${o.body.data.order._id}/cancel`, {}, A.idem());
  assert.equal(cancel.status, 200);
  assert.equal(cancel.body.data.order.status, 'CANCELLED');
  assert.equal(cancel.body.data.refund.amountPaise, o.body.data.order.totalPaise);
  const again = await A.post(`/api/v1/orders/${o.body.data.order._id}/cancel`, {}, A.idem());
  assert.equal(again.status, 422);
  assert.equal(again.body.error.code, 'ORDER_CANCEL_NOT_ALLOWED');

  // Ambiguous submit stays uncertain on PENDING evidence, resolves on success.
  const u = await A.post('/api/v1/orders', {
    planId: planIdA, mealSlotId: lunches[4].mealSlotId, deliveryMode: 'STANDARD',
    paymentMethodId: methodIdA, submissionMode: 'SIMULATE_TIMEOUT',
  }, A.idem());
  assert.equal(u.body.data.order.status, 'SUBMISSION_UNKNOWN');
  const { getJobHandler } = await import('../../server/jobs/registry.mjs');
  await import('../../server/jobs/handlers/orderReconcile.handler.mjs');
  const reconcile = getJobHandler('ORDER_RECONCILE');
  await reconcile({ payload: { orderId: u.body.data.order._id }, leaseOwner: 'test' });
  const still = await A.get(`/api/v1/orders/${u.body.data.order._id}`);
  assert.equal(still.body.data.status, 'SUBMISSION_UNKNOWN');
  await A.post(`/api/v1/payments/${u.body.data.payment._id}/simulate`, { scenario: 'SUCCESS' });
  await reconcile({ payload: { orderId: u.body.data.order._id }, leaseOwner: 'test' });
  const resolved = await A.get(`/api/v1/orders/${u.body.data.order._id}`);
  assert.equal(resolved.body.data.status, 'CONFIRMED');
});

test('slots: inline join, hashed pickup, verify-once, capacity race', async () => {
  needDb(); if (!URI) return;
  const lunches = draftMealsA.filter((m) => m.mealType === 'LUNCH' && m.menuItemId);
  const target = lunches[5];
  const mkSlot = async (startTime, cap) => {
    const r = await C.post('/api/v1/admin/delivery-slots', {
      campusId, serviceDate: target.dateLabel, mealType: 'LUNCH',
      startTime, endTime: '14:00', cutoffTime: '11:00', timeZone: 'Asia/Kolkata',
      feePaise: 2000, maxCapacity: cap, status: 'ACTIVE',
    });
    assert.equal(r.status, 201);
    return r.body.data.item._id;
  };
  slotIdS1 = await mkSlot('12:00', 50);
  // A CAMPUS_SLOT order joins inline and returns the raw code once.
  const o = await A.post('/api/v1/orders', {
    planId: planIdA, mealSlotId: target.mealSlotId, deliveryMode: 'CAMPUS_SLOT',
    deliverySlotId: slotIdS1, paymentMethodId: methodIdA,
  }, A.idem());
  assert.equal(o.status, 201);
  orderSlot = o.body.data.order;
  const code = o.body.data.pickupCode;
  assert.equal(typeof code, 'string');
  assert.equal(code.length, 8);
  // Hash at rest: the stored doc never contains the raw code.
  const { PickupVerification } = await import('../../server/modules/delivery/pickupVerification.model.mjs');
  const pv = await PickupVerification.findOne({ orderId: orderSlot._id }).lean();
  assert.ok(pv && !JSON.stringify(pv).includes(code));
  assert.equal(pv.codeHash.length, 64);
  // Wrong code and wrong user fail; correct code succeeds exactly once.
  const batchId = orderSlot.batchId;
  const wrong = await A.post(`/api/v1/batches/${batchId}/verify-pickup`, { orderId: orderSlot._id, code: 'ZZZZZZZZ' });
  assert.equal(wrong.status, 422);
  const foreign = await B.post(`/api/v1/batches/${batchId}/verify-pickup`, { orderId: orderSlot._id, code });
  assert.equal(foreign.status, 422);
  const ok = await A.post(`/api/v1/batches/${batchId}/verify-pickup`, { orderId: orderSlot._id, code });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.data.verified, true);
  const reuse = await A.post(`/api/v1/batches/${batchId}/verify-pickup`, { orderId: orderSlot._id, code });
  assert.equal(reuse.status, 409);
  assert.equal(reuse.body.error.code, 'PICKUP_CODE_ALREADY_USED');
  // Regenerated codes rotate: old stays dead, new verifies.
  const regen = await A.post(`/api/v1/batches/${batchId}/regenerate-code`, { orderId: orderSlot._id });
  assert.equal(regen.status, 200);
  assert.notEqual(regen.body.data.rawCode, code);
  const ok2 = await A.post(`/api/v1/batches/${batchId}/verify-pickup`, { orderId: orderSlot._id, code: regen.body.data.rawCode });
  assert.equal(ok2.status, 200);

  // Capacity race: two users, one seat — exactly one join wins.
  const raceSlot = await mkSlot('12:30', 1);
  const bSlot = setupB.meals.find((m) => m.mealType === 'LUNCH' && m.menuItemId && m.dateLabel === target.dateLabel);
  const cSlot = setupC.meals.find((m) => m.mealType === 'LUNCH' && m.menuItemId && m.dateLabel === target.dateLabel);
  assert.ok(bSlot && cSlot, 'expected race-day lunches for B and C');
  const bMethod = await B.post('/api/v1/payments/methods', { methodType: 'DEMO_WALLET', nickname: 'b' });
  const cMethod = await C.post('/api/v1/payments/methods', { methodType: 'DEMO_WALLET', nickname: 'c' });
  for (const [cli, mid] of [[B, bMethod.body.data.item._id], [C, cMethod.body.data.item._id]]) {
    await cli.post('/api/v1/payments/mandates', {
      paymentMethodId: mid, dailyCapPaise: 50000, weeklyCapPaise: 200000, monthlyCapPaise: 800000,
      perOrderCapPaise: 30000, consentVersion: 'mandate-demo-v1', consentConfirmed: true,
    });
  }
  const bOrder = await B.post('/api/v1/orders', {
    planId: setupB.planId, mealSlotId: bSlot.mealSlotId, deliveryMode: 'STANDARD', paymentMethodId: bMethod.body.data.item._id,
  }, B.idem());
  const cOrder = await C.post('/api/v1/orders', {
    planId: setupC.planId, mealSlotId: cSlot.mealSlotId, deliveryMode: 'STANDARD', paymentMethodId: cMethod.body.data.item._id,
  }, C.idem());
  assert.equal(bOrder.status, 201);
  assert.equal(cOrder.status, 201);
  const [r1, r2] = await Promise.all([
    B.post(`/api/v1/campus-slots/${raceSlot}/join`, { orderId: bOrder.body.data.order._id }, B.idem()),
    C.post(`/api/v1/campus-slots/${raceSlot}/join`, { orderId: cOrder.body.data.order._id }, C.idem()),
  ]);
  const codes = [r1.status, r2.status].sort();
  assert.deepEqual(codes, [200, 409]);
  const loser = r1.status === 409 ? r1 : r2;
  assert.equal(loser.body.error.code, 'SLOT_CAPACITY_FULL');
  const { CampusBatch } = await import('../../server/modules/delivery/campusBatch.model.mjs');
  const batches = await CampusBatch.find({ slotId: raceSlot }).lean();
  assert.equal(batches.length, 1);
  assert.equal(batches[0].memberCount, 1);

  // Leaving releases capacity and invalidates the unconsumed code.
  const regen3 = await A.post(`/api/v1/batches/${batchId}/regenerate-code`, { orderId: orderSlot._id });
  assert.equal(regen3.status, 200);
  const left = await A.post(`/api/v1/campus-slots/${slotIdS1}/leave`, { orderId: orderSlot._id }, A.idem());
  assert.equal(left.status, 200);
  assert.equal(left.body.data.status, 'LEFT');
  const afterLeave = await A.post(`/api/v1/batches/${batchId}/verify-pickup`, { orderId: orderSlot._id, code: regen3.body.data.rawCode });
  assert.equal(afterLeave.status, 422);
  assert.equal(afterLeave.body.error.code, 'PICKUP_CODE_INVALID');

  // Batch close locks the race batch once its cutoff passes.
  const { DeliverySlot } = await import('../../server/modules/delivery/deliverySlot.model.mjs');
  await DeliverySlot.updateOne({ _id: raceSlot }, { $set: { serviceDate: '2020-01-01', cutoffTime: '00:01' } });
  await import('../../server/jobs/handlers/batchClose.handler.mjs');
  const { getJobHandler: gjh } = await import('../../server/jobs/registry.mjs');
  await gjh('BATCH_CLOSE')({ payload: { slotId: raceSlot }, leaseOwner: 'test' });
  const locked = await CampusBatch.find({ slotId: raceSlot }).lean();
  assert.equal(locked[0].state, 'LOCKED');

  // Audit attribution: worker actors use actorRef (never a faked ObjectId),
  // while user actors keep their genuine ObjectId.
  const { AuditLog } = await import('../../server/shared/audit/audit.mjs');
  const transitions = await AuditLog.find({ action: 'BATCH_TRANSITION', targetId: String(locked[0]._id) }).lean().exec();
  assert.ok(transitions.length >= 1);
  for (const entry of transitions) {
    assert.equal(entry.actorId, null);
    assert.equal(entry.actorRef, 'worker:test');
    assert.equal(entry.actorRole, 'WORKER');
  }
  const slotAudits = await AuditLog.find({ action: 'SLOT_CREATED' }).lean().exec();
  assert.ok(slotAudits.some((a) => String(a.actorId) === String(setupC.userId)));
  const pickupAudits = await AuditLog.find({
    action: { $in: ['PICKUP_VERIFIED', 'PICKUP_CODE_REGENERATED'] },
    actorId: userIdA,
  }).lean().exec();
  assert.ok(pickupAudits.some((a) => a.action === 'PICKUP_VERIFIED'));
  assert.ok(pickupAudits.some((a) => a.action === 'PICKUP_CODE_REGENERATED'));
});

test('mandate per-order cap is enforced on orders', async () => {
  needDb(); if (!URI) return;
  const methods = await B.get('/api/v1/payments/methods');
  const methodId = methods.body.data.items[0]._id;
  const dinner = setupB.meals.find((m) => m.mealType === 'DINNER' && m.menuItemId);
  // 4 x ~9k paise exceeds B's 30000 per-order mandate cap.
  const over = await B.post('/api/v1/orders', {
    planId: setupB.planId, mealSlotId: dinner.mealSlotId, deliveryMode: 'STANDARD',
    paymentMethodId: methodId, quantity: 4,
  }, B.idem());
  assert.equal(over.status, 422);
  assert.equal(over.body.error.code, 'MANDATE_CAP_EXCEEDED');
});

test('auto-order: due job executes once; disable cancels pending', async () => {
  needDb(); if (!URI) return;
  const { ScheduledJob } = await import('../../server/jobs/scheduledJob.model.mjs');
  const { getJobHandler } = await import('../../server/jobs/registry.mjs');
  await import('../../server/jobs/handlers/autoOrderDue.handler.mjs');
  // The skip/approve cycle bumped the plan to v2: stale v1 jobs must block.
  const stale = await ScheduledJob.findOne({ userId: userIdA, jobType: 'AUTO_ORDER_DUE', state: 'SCHEDULED', revision: /:v1$/ }).exec();
  assert.ok(stale, 'expected a stale v1 job');
  await assert.rejects(
    getJobHandler('AUTO_ORDER_DUE')({ ...stale.toObject(), leaseOwner: 'test' }),
    (e) => e.code === 'AUTO_ORDER_JOB_BLOCKED',
  );
  // Re-enable schedules v2 jobs; execute one for a not-yet-ordered meal.
  await A.post('/api/v1/auto-order/enable', {
    mandateId: mandateIdA, consentVersion: 'auto-order-demo-v1', consentConfirmed: true,
    caps: { perOrderPaise: 20000, dailyPaise: 40000, weeklyPaise: 150000, monthlyPaise: 600000 },
    paymentScenario: 'SUCCESS',
  });
  const orderedSlots = new Set((await A.get('/api/v1/orders?limit=50')).body.data.items.map((o) => `${o.planId}:${o.mealSlotId}`));
  const candidates = await ScheduledJob.find({ userId: userIdA, jobType: 'AUTO_ORDER_DUE', state: 'SCHEDULED', revision: /:v2$/ }).exec();
  const job = candidates.find((j) => !orderedSlots.has(j.aggregateId));
  assert.ok(job, 'expected a scheduled v2 job for an unordered meal');
  const before = (await A.get('/api/v1/orders?limit=50')).body.data.items.length;
  await getJobHandler('AUTO_ORDER_DUE')({ ...job.toObject(), leaseOwner: 'test' });
  const after = (await A.get('/api/v1/orders?limit=50')).body.data.items.length;
  assert.equal(after, before + 1);
  const created = (await A.get('/api/v1/orders?limit=50')).body.data.items[0];
  assert.equal(created.orderSource, 'AUTO_ORDER');
  // Second execution is a no-op (same logical meal already ordered).
  await getJobHandler('AUTO_ORDER_DUE')({ ...job.toObject(), leaseOwner: 'test' });
  const still = (await A.get('/api/v1/orders?limit=50')).body.data.items.length;
  assert.equal(still, after);
  const dis = await A.post('/api/v1/auto-order/disable', {});
  assert.equal(dis.status, 200);
  assert.ok(dis.body.data.cancelledJobs >= 0);
  const pending = await ScheduledJob.countDocuments({ userId: userIdA, jobType: 'AUTO_ORDER_DUE', state: { $in: ['SCHEDULED', 'FAILED_RETRYABLE'] } });
  assert.equal(pending, 0);
});

test('streaks, pauses, rewards and coupons', async () => {
  needDb(); if (!URI) return;
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const pause = await A.post('/api/v1/streaks/pauses', { serviceDate: tomorrow, reason: 'EXAM' });
  assert.equal(pause.status, 201);
  const dupPause = await A.post('/api/v1/streaks/pauses', { serviceDate: tomorrow, reason: 'EXAM' });
  assert.equal(dupPause.status, 409);
  const today = new Date().toISOString().slice(0, 10);
  const self = await A.post('/api/v1/streaks/self-report', { serviceDate: today });
  assert.equal(self.status, 201);
  assert.equal(self.body.data.evidence, 'SELF_REPORTED');

  const code = `P2${stamp.toUpperCase()}A`;
  const coupon = await C.post('/api/v1/admin/coupons', {
    code, milestoneDays: 1, rewardType: 'COUPON', title: 'P2 test coupon',
    discountPaise: 1000, minOrderPaise: 0, status: 'ACTIVE', perUserLimit: 2,
  });
  assert.equal(coupon.status, 201);
  couponId = coupon.body.data.item._id;
  const rewards = await A.get('/api/v1/rewards');
  const entry = rewards.body.data.items.find((r) => r.code === code);
  assert.ok(entry && entry.eligible);
  const claim = await A.post(`/api/v1/rewards/${couponId}/claim`, {}, A.idem());
  assert.equal(claim.status, 200);
  const dupClaim = await A.post(`/api/v1/rewards/${couponId}/claim`, {}, A.idem());
  assert.equal(dupClaim.status, 409);
  assert.equal(dupClaim.body.error.code, 'REWARD_ALREADY_CLAIMED');
  // Same-idempotency-key replay returns the original claim instead of erroring.
  const code2 = `P2${stamp.toUpperCase()}B`;
  const coupon2 = await C.post('/api/v1/admin/coupons', {
    code: code2, milestoneDays: 1, rewardType: 'COUPON', title: 'P2 replay coupon',
    discountPaise: 500, minOrderPaise: 0, status: 'ACTIVE', perUserLimit: 2,
  });
  assert.equal(coupon2.status, 201);
  const replayKey = A.idem();
  const c1 = await A.post(`/api/v1/rewards/${coupon2.body.data.item._id}/claim`, {}, replayKey);
  assert.equal(c1.status, 200);
  const c2 = await A.post(`/api/v1/rewards/${coupon2.body.data.item._id}/claim`, {}, replayKey);
  assert.equal(c2.status, 200);
  assert.equal(c2.body.data.item.replayed, true);
  assert.equal(c2.body.data.item._id, c1.body.data.item._id);
  // Coupon discount applies to a fresh order in integer paise.
  const dinners = draftMealsA.filter((m) => m.mealType === 'DINNER' && m.menuItemId);
  const o = await A.post('/api/v1/orders', {
    planId: planIdA, mealSlotId: dinners[0].mealSlotId, deliveryMode: 'STANDARD',
    paymentMethodId: methodIdA, couponCode: code,
  }, A.idem());
  assert.equal(o.status, 201);
  assert.equal(o.body.data.order.discountPaise, 1000);
});

test('notifications: event-driven, owner-scoped, idempotent', async () => {
  needDb(); if (!URI) return;
  const { getOutboxHandlers } = await import('../../server/jobs/registry.mjs');
  await import('../../server/jobs/handlers/notifications.handler.mjs');
  const evt = { userId: userIdA, eventKey: `test-${stamp}`, payload: { orderId: orderStd._id } };
  for (const h of getOutboxHandlers('ORDER_CREATED')) {
    await h(evt);
    await h(evt); // replay collapses to one notification
  }
  const list = await A.get('/api/v1/notifications');
  const mine = list.body.data.items.filter((n) => n.translationKey === 'notify.orderCreated');
  assert.equal(mine.length, 1);
  const read = await A.patch(`/api/v1/notifications/${mine[0]._id}/read`, {});
  assert.equal(read.status, 200);
  const foreign = await B.patch(`/api/v1/notifications/${mine[0]._id}/read`, {});
  assert.equal(foreign.status, 404);
  const all = await A.patch('/api/v1/notifications/read-all', {});
  assert.equal(all.status, 200);
  const unread = await A.get('/api/v1/notifications?unread=true');
  assert.equal(unread.body.data.unread, 0);
});

test('support tickets: ownership, replies, admin workflow', async () => {
  needDb(); if (!URI) return;
  const created = await A.post('/api/v1/support-tickets', {
    category: 'ORDER', subject: 'Where is my demo order?', message: 'Just testing support.',
  }, A.idem());
  assert.equal(created.status, 201);
  const ticketId = created.body.data.item._id;
  const foreign = await B.get(`/api/v1/support-tickets/${ticketId}`);
  assert.equal(foreign.status, 404);
  const reply = await A.post(`/api/v1/support-tickets/${ticketId}/replies`, { message: 'Any update?' });
  assert.equal(reply.status, 200);
  const queue = await C.get('/api/v1/admin/support-tickets');
  assert.ok(queue.body.data.items.some((t) => t._id === ticketId));
  const upd = await C.patch(`/api/v1/admin/support-tickets/${ticketId}`, { status: 'IN_PROGRESS', message: 'Looking into it.' });
  assert.equal(upd.body.data.item.status, 'IN_PROGRESS');
  const badTransition = await C.patch(`/api/v1/admin/support-tickets/${ticketId}`, { status: 'OPEN' });
  assert.equal(badTransition.status, 409); // IN_PROGRESS -> OPEN is illegal
});

test('admin: overview, roles, resolve, refund, replay, audit', async () => {
  needDb(); if (!URI) return;
  const denied = await A.get('/api/v1/admin/overview');
  assert.equal(denied.status, 403);
  const ov = await C.get('/api/v1/admin/overview');
  assert.equal(ov.status, 200);
  assert.equal(ov.body.data.demo, true);
  assert.ok(ov.body.data.orders > 0);
  // Admin resolves a pending payment and issues a partial refund.
  const pending = (await A.get('/api/v1/payments/history')).body.data.items.find((p) => p.status === 'PENDING');
  assert.ok(pending, 'expected a pending mock payment');
  const resolved = await C.post(`/api/v1/admin/payments/${pending._id}/resolve`, { scenario: 'SUCCESS' });
  assert.equal(resolved.body.data.item.status, 'SUCCEEDED');
  const refund = await C.post('/api/v1/admin/refunds', {
    paymentId: pending._id, amountPaise: 100, reasonCode: 'ADMIN_ADJUSTMENT',
  }, C.idem());
  assert.equal(refund.status, 200);
  const over = await C.post('/api/v1/admin/refunds', {
    paymentId: pending._id, amountPaise: pending.amountPaise, reasonCode: 'ADMIN_ADJUSTMENT',
  }, C.idem());
  assert.equal(over.status, 422);
  assert.equal(over.body.error.code, 'PAYMENT_REFUND_LIMIT_EXCEEDED');
  // Dead-letter replay is audited.
  const { ScheduledJob } = await import('../../server/jobs/scheduledJob.model.mjs');
  const dead = await ScheduledJob.create({
    jobType: 'ORDER_RECONCILE', aggregateType: 'Order', aggregateId: 'dead-test',
    revision: `dead-${stamp}`, dueAt: new Date(), state: 'DEAD', payload: {},
  });
  const replay = await C.post(`/api/v1/admin/jobs/${dead._id}/replay`, {});
  assert.equal(replay.body.data.item.state, 'SCHEDULED');
  await ScheduledJob.deleteOne({ _id: dead._id });
  const audit = await C.get('/api/v1/admin/audit-logs?limit=50');
  assert.ok(audit.body.data.items.length > 0);
  assert.ok(!JSON.stringify(audit.body.data.items).includes('Str0ng'));
});

test('phase2 routing matrix and mandate revoke', async () => {
  needDb(); if (!URI) return;
  for (const path of ['/api/v1/orders/nope/list', '/api/v1/payments/nope', '/api/v1/auto-order/nope', '/api/v1/streaks/nope', '/api/v1/admin/nope']) {
    const res = await A.get(path);
    assert.equal(res.status, 404, path);
  }
  const badId = await A.get('/api/v1/orders/not-an-id');
  assert.equal(badId.status, 400);
  const foreign = await B.get(`/api/v1/orders/${orderStd._id}`);
  assert.equal(foreign.status, 404);
  const revoke = await A.post(`/api/v1/payments/mandates/${mandateIdA}/revoke`, {});
  assert.equal(revoke.body.data.item.status, 'REVOKED');
  const reuse = await A.post(`/api/v1/payments/mandates/${mandateIdA}/activate`, {});
  assert.equal(reuse.status, 409);
  const fresh = await A.post('/api/v1/payments/mandates', {
    paymentMethodId: methodIdA, dailyCapPaise: 50000, weeklyCapPaise: 200000, monthlyCapPaise: 800000,
    perOrderCapPaise: 30000, consentVersion: 'mandate-demo-v1', consentConfirmed: true,
  });
  assert.equal(fresh.status, 201);
});

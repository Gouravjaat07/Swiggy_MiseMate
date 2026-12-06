// Blank-draft (manual from scratch) lifecycle against a real MongoDB replica set.
// Requires MONGODB_URI_TEST (or MONGODB_URI). Run: npm run test:integration
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../../server/app.mjs';
import { connectDb, disconnectDb } from '../../server/shared/db/connect.mjs';

const URI = process.env.MONGODB_URI_TEST || process.env.MONGODB_URI;
const app = createApp();
const stamp = Date.now().toString(36);
const emailA = `pba-${stamp}@example.com`;
const emailB = `pbb-${stamp}@example.com`;
const PASS = 'Str0ng!Pass-1';

function client() {
  const agent = request.agent(app);
  let csrf = null;
  const wrap = (res) => {
    if (res.body?.data?.csrfToken) csrf = res.body.data.csrfToken;
    return res;
  };
  return {
    get: async (url) => wrap(await agent.get(url)),
    post: async (url, body = {}) => wrap(await agent.post(url).set('X-CSRF-Token', csrf || '').send(body)),
    put: async (url, body = {}) => wrap(await agent.put(url).set('X-CSRF-Token', csrf || '').send(body)),
    patch: async (url, body = {}) => wrap(await agent.patch(url).set('X-CSRF-Token', csrf || '').send(body)),
  };
}

const A = client();
const B = client();
let campusId;
let lunchId;
let dinnerId;
let planId;
let draftVersion;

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
  const campus = await Campus.create({ name: `PB-${stamp}`, slug: `pb-${stamp}`, timeZone: 'Asia/Kolkata', status: 'ACTIVE', isDemo: true });
  campusId = String(campus._id);
  const rest = await Restaurant.create({ name: `PBRK-${stamp}`, campusIds: [campus._id], cuisineLabels: ['North Indian'], status: 'ACTIVE', sourceType: 'DEMO', isDemo: true });
  const mk = (name, mealTypes, price) => ({
    restaurantId: rest._id, campusIds: [campus._id], name, mealTypes, pricePaise: price,
    dietLabels: ['VEG'], veg: true, allergenKnown: true, allergenSource: 'VERIFIED',
    availabilityStatus: 'AVAILABLE', cuisineLabels: ['North Indian'],
    nutrition: { energyKcal: 500, proteinG: 18, carbG: 60, fatG: 12, quality: 'MEASURED', foodGroups: ['cereals'], fried: false, grainRole: 'rice' },
  });
  const created = await MenuItem.insertMany([
    mk(`PBLunch-${stamp}`, ['LUNCH'], 8000),
    mk(`PBDinner-${stamp}`, ['DINNER'], 9000),
  ]);
  lunchId = String(created[0]._id);
  dinnerId = String(created[1]._id);
  const regA = await A.post('/api/v1/auth/register', { email: emailA, password: PASS, displayName: 'PB A', campusId, adultConfirmed: true });
  assert.equal(regA.status, 201);
  assert.equal((await A.put('/api/v1/users/me/preferences', { dietType: 'VEG', allergens: [] })).status, 200);
  assert.equal((await A.put('/api/v1/budget', { weeklyPaise: 500000, perMealPaise: 50000, monthlyPaise: 2000000, dailyPaise: 100000 })).status, 200);
  assert.equal((await B.post('/api/v1/auth/register', { email: emailB, password: PASS, displayName: 'PB B', campusId, adultConfirmed: true })).status, 201);
});

after(async () => {
  if (!URI) return;
  const mods = [
    '../../server/modules/auth/user.model.mjs', '../../server/modules/auth/session.model.mjs',
    '../../server/modules/users/profile.model.mjs', '../../server/modules/users/preferences.model.mjs',
    '../../server/modules/users/consent.model.mjs', '../../server/modules/budget/budget.model.mjs',
    '../../server/modules/plans/plan.model.mjs', '../../server/modules/plans/version.model.mjs',
    '../../server/modules/plans/plannedMeal.model.mjs',
  ];
  const { User } = await import('../../server/modules/auth/user.model.mjs');
  const users = await User.find({ emailNormalized: { $in: [emailA, emailB] } }).select('_id').lean();
  const ids = users.map((u) => u._id);
  for (const m of mods) {
    const mod = await import(m);
    const Model = Object.values(mod).find((v) => v && v.deleteMany);
    if (Model && ids.length > 0) {
      // eslint-disable-next-line no-await-in-loop
      await Model.deleteMany({ $or: [{ userId: { $in: ids } }, { _id: { $in: ids } }] }).exec();
    }
  }
  const { Campus } = await import('../../server/modules/catalog/campus.model.mjs');
  const { Restaurant } = await import('../../server/modules/catalog/restaurant.model.mjs');
  const { MenuItem } = await import('../../server/modules/catalog/menuItem.model.mjs');
  await MenuItem.deleteMany({ name: { $regex: stamp } });
  await Restaurant.deleteMany({ name: `PBRK-${stamp}` });
  await Campus.deleteMany({ slug: `pb-${stamp}` });
  await disconnectDb();
});

test('blank draft starts an empty skeleton without AI generation', async () => {
  if (!URI) return;
  const r = await A.post('/api/v1/meal-plans/blank', { periodType: 'WEEK' });
  assert.equal(r.status, 201);
  assert.equal(r.body.data.draft.source, 'USER');
  assert.equal(r.body.data.draft.state, 'DRAFT');
  assert.ok(r.body.data.draft.meals.length === 14);
  assert.ok(r.body.data.draft.meals.every((m) => m.menuItemId === null && m.status === 'PLANNED'));
  assert.equal(r.body.data.validation.ok, false);
  planId = r.body.data.plan._id;
  draftVersion = r.body.data.plan.currentDraftVersion;
  const again = await A.post('/api/v1/meal-plans/blank', { periodType: 'WEEK' });
  assert.equal(again.status, 409);
  assert.equal(again.body.error.code, 'STATE_CONFLICT');
});

test('approval stays blocked while slots are empty', async () => {
  if (!URI) return;
  const m = await A.post('/api/v1/meal-plans/blank', { periodType: 'MONTH' });
  assert.equal(m.status, 201);
  const denied = await A.post(`/api/v1/meal-plans/${m.body.data.plan._id}/approve`, {
    expectedVersion: m.body.data.plan.currentDraftVersion,
  });
  assert.equal(denied.status, 422);
});

test('manual fill, skip, validate and approve persist end to end', async () => {
  if (!URI) return;
  const detail = await A.get(`/api/v1/meal-plans/${planId}`);
  assert.equal(detail.status, 200);
  const slots = detail.body.data.draft.meals;
  const patches = slots.map((s, i) => {
    if (i < 2) return { mealSlotId: s.mealSlotId, menuItemId: s.mealType === 'LUNCH' ? lunchId : dinnerId };
    return { mealSlotId: s.mealSlotId, status: 'SKIPPED' };
  });
  const patched = await A.patch(`/api/v1/meal-plans/${planId}/draft`, { expectedVersion: draftVersion, meals: patches });
  assert.equal(patched.status, 200);
  const validated = await A.post(`/api/v1/meal-plans/${planId}/draft/validate`, {});
  assert.equal(validated.status, 200);
  assert.equal(validated.body.data.validation.ok, true);
  const approved = await A.post(`/api/v1/meal-plans/${planId}/approve`, { expectedVersion: draftVersion });
  assert.equal(approved.status, 200);
  const reread = await A.get(`/api/v1/meal-plans/${planId}`);
  assert.equal(reread.body.data.plan.state, 'APPROVED');
  assert.equal(reread.body.data.approved.meals.filter((x) => x.menuItemId).length, 2);
});

test('current plan resolves on the last day of its period', async () => {
  if (!URI) return;
  // periodEnd is stored as UTC midnight at the START of the last local day;
  // the plan must still resolve for the whole of that day.
  const { MealPlan } = await import('../../server/modules/plans/plan.model.mjs');
  const now = new Date();
  const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const sixAgo = new Date(todayStart.getTime() - 6 * 86400000);
  const { User } = await import('../../server/modules/auth/user.model.mjs');
  const user = await User.findOne({ emailNormalized: emailB }).lean().exec();
  await MealPlan.create({
    userId: user._id, periodType: 'WEEK', periodStart: sixAgo, periodEnd: todayStart,
    timeZone: 'Asia/Kolkata', state: 'APPROVED', currentDraftVersion: 1, currentApprovedVersion: 1,
  });
  const cur = await B.get('/api/v1/meal-plans/current?period=WEEK');
  assert.equal(cur.status, 200);
  assert.ok(cur.body.data.plan);
  assert.equal(String(cur.body.data.plan.periodType), 'WEEK');
});

test('blank on an approved plan forks a new editable revision', async () => {
  if (!URI) return;
  const r = await A.post('/api/v1/meal-plans/blank', { periodType: 'WEEK' });
  assert.equal(r.status, 201);
  assert.equal(r.body.data.draft.source, 'USER');
  assert.equal(r.body.data.draft.state, 'DRAFT');
  const filled = r.body.data.draft.meals.filter((m) => m.menuItemId);
  assert.equal(filled.length, 2);
  assert.ok(r.body.data.draft.version > draftVersion);
  const dup = await A.post('/api/v1/meal-plans/blank', { periodType: 'WEEK' });
  assert.equal(dup.status, 409);
});

test('blank drafts reject invalid items and cross-user access', async () => {
  if (!URI) return;
  const detail = await A.get(`/api/v1/meal-plans/${planId}`);
  const current = detail.body.data.plan.currentDraftVersion;
  const bad = await A.patch(`/api/v1/meal-plans/${planId}/draft`, {
    expectedVersion: current, meals: [{ mealSlotId: '2000-01-01:LUNCH', menuItemId: '507f1f77bcf86cd799439011' }],
  });
  assert.equal(bad.status, 400);
  assert.equal((await B.get(`/api/v1/meal-plans/${planId}`)).status, 404);
  assert.equal((await B.patch(`/api/v1/meal-plans/${planId}/draft`, {
    expectedVersion: current, meals: [{ mealSlotId: '2000-01-01:LUNCH', status: 'SKIPPED' }],
  })).status, 404);
});

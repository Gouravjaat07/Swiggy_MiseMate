// Full Phase 1 integration journey against a real MongoDB replica set.
// Requires MONGODB_URI_TEST (or MONGODB_URI). Run: npm run test:integration
// Uses unique emails per run and cleans up its own data afterwards.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import { createApp } from '../../server/app.mjs';
import { connectDb, disconnectDb } from '../../server/shared/db/connect.mjs';

const URI = process.env.MONGODB_URI_TEST || process.env.MONGODB_URI;
const app = createApp();
const stamp = Date.now().toString(36);
const emailA = `phase1a-${stamp}@example.com`;
const emailB = `phase1b-${stamp}@example.com`;
const emailC = `phase1c-${stamp}@example.com`;
const PASS = 'Str0ng!Pass-1';

function client() {
  const agent = request.agent(app);
  let csrf = null;
  const wrap = (res) => {
    if (res.body?.data?.csrfToken) csrf = res.body.data.csrfToken;
    return res;
  };
  return {
    agent, csrf: () => csrf,
    get: async (url) => wrap(await agent.get(url)),
    post: async (url, body = {}) => wrap(await agent.post(url).set('X-CSRF-Token', csrf || '').send(body)),
    put: async (url, body = {}) => wrap(await agent.put(url).set('X-CSRF-Token', csrf || '').send(body)),
    patch: async (url, body = {}) => wrap(await agent.patch(url).set('X-CSRF-Token', csrf || '').send(body)),
    del: async (url) => wrap(await agent.delete(url).set('X-CSRF-Token', csrf || '')),
  };
}

const A = client();
const B = client();
const C = client();
let campusId;
let menuItemId;
let planId;
let expectedVersion;

before(async () => {
  if (!URI) {
    console.warn('SKIP: set MONGODB_URI_TEST to a replica-set URI to run integration tests.');
    return;
  }
  await connectDb(URI, { autoIndex: false });
  const { prepareTestDatabase } = await import('../../server/shared/db/migrateSeedKeyIndexes.mjs');
  await prepareTestDatabase(URI);
  // Minimal catalog for the journey (standalone-friendly, no transactions needed).
  const { Campus } = await import('../../server/modules/catalog/campus.model.mjs');
  const { Restaurant } = await import('../../server/modules/catalog/restaurant.model.mjs');
  const { MenuItem } = await import('../../server/modules/catalog/menuItem.model.mjs');
  const campus = await Campus.create({ name: `IT-${stamp}`, slug: `it-${stamp}`, timeZone: 'Asia/Kolkata', status: 'ACTIVE', isDemo: true });
  campusId = String(campus._id);
  const rest = await Restaurant.create({ name: `RK-${stamp}`, campusIds: [campus._id], cuisineLabels: ['North Indian'], status: 'ACTIVE', sourceType: 'DEMO', isDemo: true });
  const mk = (name, mealTypes, price, diet, extra = {}) => ({
    restaurantId: rest._id, campusIds: [campus._id], name, mealTypes, pricePaise: price,
    dietLabels: [diet], veg: diet !== 'NON_VEG', allergenKnown: true, allergenSource: 'VERIFIED',
    availabilityStatus: 'AVAILABLE', cuisineLabels: ['North Indian'],
    nutrition: { energyKcal: 500, proteinG: 20, carbG: 60, fatG: 12, quality: 'MEASURED', foodGroups: ['cereals', 'pulses'], fried: false, grainRole: 'rice' },
    ...extra,
  });
  // Five distinct items per meal type: the max-2-repeats-per-week rule needs at
  // least four per type for a 7-day week, and the fifth keeps the replace-meal
  // swap below from ever pushing an item to a third use.
  const grains = ['rice', 'wheat', 'millet', 'rice', 'wheat'];
  const lunch = [0, 1, 2, 3, 4].map((n) => mk(`Lunch-${n}-${stamp}`, ['LUNCH'], 7500 + n * 300, 'VEG', {
    nutrition: { energyKcal: 460 + n * 10, proteinG: 14 + n * 2, carbG: 55 + n, fatG: 12, quality: 'MEASURED', foodGroups: ['cereals', 'pulses'], fried: false, grainRole: grains[n] },
  }));
  const dinner = [0, 1, 2, 3, 4].map((n) => mk(`Dinner-${n}-${stamp}`, ['DINNER'], 8500 + n * 300, 'VEG', {
    nutrition: { energyKcal: 500 + n * 10, proteinG: 16 + n * 2, carbG: 58 + n, fatG: 14, quality: 'MEASURED', foodGroups: ['pulses', 'vegetables'], fried: false, grainRole: grains[(n + 2) % 5] },
  }));
  const items = await MenuItem.insertMany([...lunch, ...dinner]);
  menuItemId = String(items[0]._id);
});

after(async () => {
  if (!URI) return;
  const { User } = await import('../../server/modules/auth/user.model.mjs');
  const { StudentProfile } = await import('../../server/modules/users/profile.model.mjs');
  const { UserPreferences } = await import('../../server/modules/users/preferences.model.mjs');
  const { Consent } = await import('../../server/modules/users/consent.model.mjs');
  const { Session } = await import('../../server/modules/auth/session.model.mjs');
  const { Campus } = await import('../../server/modules/catalog/campus.model.mjs');
  const { Restaurant } = await import('../../server/modules/catalog/restaurant.model.mjs');
  const { MenuItem } = await import('../../server/modules/catalog/menuItem.model.mjs');
  const { MealPlan } = await import('../../server/modules/plans/plan.model.mjs');
  const { MealPlanVersion } = await import('../../server/modules/plans/version.model.mjs');
  const { PlannedMeal } = await import('../../server/modules/plans/plannedMeal.model.mjs');
  const { UserBudget } = await import('../../server/modules/budget/budget.model.mjs');
  const { NutritionRecord } = await import('../../server/modules/nutrition/mealLog.model.mjs');
  const { NutritionRecommendation } = await import('../../server/modules/nutrition/recommendation.model.mjs');
  const users = await User.find({ emailNormalized: { $in: [emailA, emailB, emailC] } }).select('_id').lean();
  const ids = users.map((u) => u._id);
  await Promise.all([
    User.deleteMany({ _id: { $in: ids } }),
    StudentProfile.deleteMany({ userId: { $in: ids } }),
    UserPreferences.deleteMany({ userId: { $in: ids } }),
    Consent.deleteMany({ userId: { $in: ids } }),
    Session.deleteMany({ userId: { $in: ids } }),
    UserBudget.deleteMany({ userId: { $in: ids } }),
    NutritionRecord.deleteMany({ userId: { $in: ids } }),
    NutritionRecommendation.deleteMany({ userId: { $in: ids } }),
    MealPlan.deleteMany({ userId: { $in: ids } }),
    MealPlanVersion.deleteMany({ userId: { $in: ids } }),
    PlannedMeal.deleteMany({ userId: { $in: ids } }),
  ]);
  await Campus.deleteMany({ slug: `it-${stamp}` });
  await Restaurant.deleteMany({ name: `RK-${stamp}` });
  await MenuItem.deleteMany({ name: { $regex: stamp } });
  await disconnectDb();
});

const needDb = () => { if (!URI) test.skip('requires MONGODB_URI_TEST'); };

test('registration validates, hashes and blocks admin self-assignment', async () => {
  needDb(); if (!URI) return;
  const weak = await A.post('/api/v1/auth/register', { email: emailA, password: 'weak', displayName: 'A', adultConfirmed: true });
  assert.equal(weak.status, 400);
  const smuggle = await A.post('/api/v1/auth/register', { email: emailA, password: PASS, displayName: 'A', adultConfirmed: true, role: 'ADMIN' });
  assert.equal(smuggle.status, 400);
  const ok = await A.post('/api/v1/auth/register', { email: emailA, password: PASS, displayName: 'Aarav', campusId, adultConfirmed: true });
  assert.equal(ok.status, 201);
  assert.equal(ok.body.data.user.role, 'STUDENT');
  assert.ok(!JSON.stringify(ok.body).includes('passwordHash'));
  assert.ok(!JSON.stringify(ok.body).includes('tokenHash'));
  const dup = await A.post('/api/v1/auth/register', { email: emailA, password: PASS, displayName: 'A', adultConfirmed: true });
  assert.equal(dup.status, 409);
});

test('registration with personalization consent creates all records atomically', async () => {
  needDb(); if (!URI) return;
  const { User } = await import('../../server/modules/auth/user.model.mjs');
  const { StudentProfile } = await import('../../server/modules/users/profile.model.mjs');
  const { UserPreferences } = await import('../../server/modules/users/preferences.model.mjs');
  const { Consent } = await import('../../server/modules/users/consent.model.mjs');
  // Multi-document consent write inside the registration transaction (repro:
  // create() with a session requires ordered:true for >1 document).
  const ok = await C.post('/api/v1/auth/register', { email: emailC, password: PASS, displayName: 'Chitra', campusId, adultConfirmed: true, personalizationConsent: true });
  assert.equal(ok.status, 201);
  assert.equal(ok.body.data.user.role, 'STUDENT');
  const user = await User.findOne({ emailNormalized: emailC }).select('_id').lean();
  const userId = String(user._id);
  const [profile, prefs, consents, stored] = await Promise.all([
    StudentProfile.findOne({ userId }).lean(),
    UserPreferences.findOne({ userId }).lean(),
    Consent.find({ userId }).lean(),
    User.findById(userId).select('+passwordHash').lean(),
  ]);
  assert.ok(profile);
  assert.equal(profile.displayName, 'Chitra');
  assert.ok(prefs);
  assert.equal(consents.length, 2);
  assert.deepEqual(consents.map((c) => c.purpose).sort(), ['MEAL_PERSONALIZATION', 'TERMS_PRIVACY']);
  assert.ok(stored.passwordHash.startsWith('$argon2id$'));
  assert.ok(!stored.passwordHash.includes(PASS));
  // Duplicate registration rolls back: no partial profile/prefs/consents.
  const dup = await C.post('/api/v1/auth/register', { email: emailC, password: PASS, displayName: 'X', adultConfirmed: true });
  assert.equal(dup.status, 409);
  const [profileCount, prefsCount, consentCount] = await Promise.all([
    StudentProfile.countDocuments({ userId }),
    UserPreferences.countDocuments({ userId }),
    Consent.countDocuments({ userId }),
  ]);
  assert.equal(profileCount, 1);
  assert.equal(prefsCount, 1);
  assert.equal(consentCount, 2);
  // Session creation and login work after registration.
  const login = await C.post('/api/v1/auth/login', { email: emailC, password: PASS });
  assert.equal(login.status, 200);
  assert.ok(login.body.data.csrfToken);
  const me = await C.get('/api/v1/auth/me');
  assert.equal(me.status, 200);
  assert.equal(me.body.data.user.id, userId);
});

test('login rotates sessions and /me restores them', async () => {
  needDb(); if (!URI) return;
  const bad = await A.post('/api/v1/auth/login', { email: emailA, password: 'Wrong!Pass1' });
  assert.equal(bad.status, 401);
  const good = await A.post('/api/v1/auth/login', { email: emailA, password: PASS });
  assert.equal(good.status, 200);
  assert.ok(good.body.data.csrfToken);
  const me = await A.get('/api/v1/auth/me');
  assert.equal(me.status, 200);
  assert.equal(me.body.data.profile.displayName, 'Aarav');
});

test('catalog is readable and preferences persist', async () => {
  needDb(); if (!URI) return;
  const campuses = await A.get('/api/v1/campuses');
  assert.equal(campuses.status, 200);
  assert.ok(campuses.body.data.items.length > 0);
  const menu = await A.get('/api/v1/menu-items?limit=50');
  assert.equal(menu.status, 200);
  assert.ok(menu.body.data.items.length >= 10);
  const prefs = await A.put('/api/v1/users/me/preferences', { dietType: 'VEG', allergens: ['peanut'], spice: 'MEDIUM' });
  assert.equal(prefs.status, 200);
  assert.deepEqual(prefs.body.data.preferences.allergens, ['peanut']);
  const lang = await A.put('/api/v1/users/me/preferences/language', { localeId: 'hi' });
  assert.equal(lang.status, 200);
  assert.equal(lang.body.data.profile.localeId, 'hi');
});

test('budget uses integer paise and rejects bad money', async () => {
  needDb(); if (!URI) return;
  const bad = await A.put('/api/v1/budget', { weeklyPaise: -100 });
  assert.equal(bad.status, 400);
  const frac = await A.put('/api/v1/budget', { weeklyPaise: 10.5 });
  assert.equal(frac.status, 400);
  const ok = await A.put('/api/v1/budget', { weeklyPaise: 150000, perMealPaise: 15000, monthlyPaise: 600000 });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.data.budget.weeklyPaise, 150000);
});

test('weekly plan: generate, edit, skip/restore, validate, approve, persist', async () => {
  needDb(); if (!URI) return;
  const gen = await A.post('/api/v1/meal-plans/generate', { periodType: 'WEEK' });
  assert.equal(gen.status, 201);
  planId = gen.body.data.plan._id;
  expectedVersion = gen.body.data.plan.currentDraftVersion;
  assert.ok(gen.body.data.draft.meals.length >= 7);

  const slot = gen.body.data.draft.meals.find((m) => m.mealType === 'LUNCH').mealSlotId;
  // Swap to a lunch item used fewer than twice so the repeat rule stays green.
  const lunchCounts = {};
  for (const m of gen.body.data.draft.meals) {
    if (m.mealType === 'LUNCH' && m.menuItemId) lunchCounts[String(m.menuItemId)] = (lunchCounts[String(m.menuItemId)] || 0) + 1;
  }
  const currentId = String(gen.body.data.draft.meals.find((m) => m.mealSlotId === slot).menuItemId);
  const lunchMenu = await A.get('/api/v1/menu-items?mealType=LUNCH&limit=50');
  assert.equal(lunchMenu.status, 200);
  const swapId = lunchMenu.body.data.items.map((i) => String(i._id)).find((id) => id !== currentId && (lunchCounts[id] || 0) < 2);
  assert.ok(swapId, 'expected a swappable lunch item under the repeat cap');
  const rep = await A.post(`/api/v1/meal-plans/${planId}/draft/replace-meal`, { expectedVersion, mealSlotId: slot, menuItemId: swapId });
  assert.equal(rep.status, 200);

  const skip = await A.post(`/api/v1/meal-plans/${planId}/meals/${encodeURIComponent(slot)}/skip`, { expectedVersion });
  assert.equal(skip.status, 200);
  const restore = await A.post(`/api/v1/meal-plans/${planId}/meals/${encodeURIComponent(slot)}/restore`, { expectedVersion });
  assert.equal(restore.status, 200);

  const validated = await A.post(`/api/v1/meal-plans/${planId}/draft/validate`, {});
  assert.equal(validated.status, 200);
  assert.equal(validated.body.data.validation.ok, true);

  const approved = await A.post(`/api/v1/meal-plans/${planId}/approve`, { expectedVersion });
  assert.equal(approved.status, 200);
  assert.equal(approved.body.data.plan.state, 'APPROVED');
  assert.equal(approved.body.data.validation.ok, true);

  // Refresh persistence: re-fetch shows the same approved version.
  const again = await A.get(`/api/v1/meal-plans/${planId}`);
  assert.equal(again.body.data.approved.version, approved.body.data.approved.version);
  assert.equal(again.body.data.plan.currentApprovedVersion, approved.body.data.approved.version);

  // Stale approval is rejected with 409.
  const stale = await A.post(`/api/v1/meal-plans/${planId}/approve`, { expectedVersion: 1 });
  assert.ok([409, 422].includes(stale.status));
});

test('monthly plan generation covers real calendar months', async () => {
  needDb(); if (!URI) return;
  // The service rejects past periods, so target Februaries are computed at
  // runtime: the next non-past February plus the next leap February.
  const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const febEnd = (y) => `02-${String(isLeap(y) ? 29 : 28).padStart(2, '0')}`;
  const horizon = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
  let y = Number(horizon.slice(0, 4));
  while (`${y}-${febEnd(y)}` < horizon) y += 1;
  const gen = await A.post('/api/v1/meal-plans/generate', { periodType: 'MONTH', date: `${y}-02-10` });
  assert.equal(gen.status, 201);
  const days = new Set(gen.body.data.draft.meals.map((m) => m.dateLabel)).size;
  assert.equal(days, isLeap(y) ? 29 : 28);

  let ly = y;
  while (!isLeap(ly) || `${ly}-02-29` < horizon) ly += 1;
  const leap = await A.post('/api/v1/meal-plans/generate', { periodType: 'MONTH', date: `${ly}-02-10` });
  assert.equal(leap.status, 201);
  const leapDays = new Set(leap.body.data.draft.meals.map((m) => m.dateLabel)).size;
  assert.equal(leapDays, 29);
});

test('student B cannot touch student A data (IDOR matrix)', async () => {
  needDb(); if (!URI) return;
  const reg = await B.post('/api/v1/auth/register', { email: emailB, password: PASS, displayName: 'Meera', adultConfirmed: true });
  assert.equal(reg.status, 201);
  const read = await B.get(`/api/v1/meal-plans/${planId}`);
  assert.equal(read.status, 404);
  const mutate = await B.post(`/api/v1/meal-plans/${planId}/approve`, { expectedVersion });
  assert.equal(mutate.status, 404);
  const badId = await B.get('/api/v1/meal-plans/not-an-id');
  assert.equal(badId.status, 400);
  const missing = await B.get(`/api/v1/meal-plans/${new mongoose.Types.ObjectId()}`);
  assert.equal(missing.status, 404);
  const adminProbe = await B.get('/api/v1/users/admin-probe');
  assert.equal(adminProbe.status, 403);
  const adminWrite = await B.post('/api/v1/admin/campuses', { name: 'X', slug: 'x', timeZone: 'Asia/Kolkata' });
  assert.equal(adminWrite.status, 403);
});

test('nutrition: log, summary, recommendations lifecycle', async () => {
  needDb(); if (!URI) return;
  for (let n = 0; n < 5; n++) {
    const logged = await A.post('/api/v1/nutrition/meal-logs', { menuItemId, mealType: 'LUNCH', dateLabel: `2026-11-${20 + n}` });
    assert.equal(logged.status, 201);
    assert.equal(logged.body.data.item.provenance, 'SELF_REPORTED');
  }
  const history = await A.get('/api/v1/nutrition/history?limit=10');
  assert.equal(history.body.data.total, 5);
  const summary = await A.get('/api/v1/nutrition/summary');
  assert.equal(summary.status, 200);
  assert.equal(summary.body.data.summary.totalMeals, 5);
  const gen = await A.post('/api/v1/nutrition/recommendations/generate', {});
  assert.equal(gen.status, 201);
  const mine = await A.get('/api/v1/nutrition/recommendations?status=PENDING');
  const theirs = await B.get('/api/v1/nutrition/history?limit=10');
  assert.equal(theirs.body.data.total, 0); // scoped to owner
  if (mine.body.data.items.length > 0) {
    const dismiss = await A.post(`/api/v1/nutrition/recommendations/${mine.body.data.items[0]._id}/dismiss`, {});
    assert.equal(dismiss.status, 200);
  }
});

test('dashboard reflects the logged-in student only', async () => {
  needDb(); if (!URI) return;
  const dash = await A.get('/api/v1/dashboard');
  assert.equal(dash.status, 200);
  assert.equal(dash.body.data.hasPlan, true);
  assert.equal(dash.body.data.orders.connected, false);
  assert.equal(dash.body.data.streaks.connected, false);
  assert.ok(dash.body.data.nutrition.totalMeals >= 0);
});

test('unknown API paths return 404 with a valid session', async () => {
  needDb(); if (!URI) return;
  for (const path of ['/api/v1/does-not-exist', '/api/v1/users/no-such-route', '/api/v1/admin/nope']) {
    const res = await A.get(path);
    assert.equal(res.status, 404, path);
    assert.equal(res.body.error.code, 'NOT_FOUND', path);
    assert.ok(res.body.meta.requestId, path);
  }
});

test('logout revokes the session', async () => {
  needDb(); if (!URI) return;
  const out = await A.post('/api/v1/auth/logout', {});
  assert.equal(out.status, 200);
  const reuse = await A.get('/api/v1/auth/me');
  assert.equal(reuse.status, 401);
});

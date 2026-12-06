import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isDietCompatible, allergenCheck, ingredientCheck, candidateItems,
  validateDraft, generateMeals, emptyMeals, slotIdFor,
  defaultTimeFor, isValidPlannedTime, DEFAULT_MEAL_TIMES,
} from '../../server/modules/plans/engine.mjs';

const item = (over = {}) => ({
  _id: 'item-1',
  restaurantId: 'rest-1',
  name: 'Test Bowl',
  cuisineLabels: ['North Indian'],
  mealTypes: ['LUNCH', 'DINNER'],
  pricePaise: 8000,
  dietLabels: ['VEG'],
  veg: true,
  ingredients: ['rice', 'dal'],
  allergensDeclared: [],
  allergensMayContain: [],
  allergenKnown: true,
  availabilityStatus: 'AVAILABLE',
  nutrition: { quality: 'MEASURED', proteinG: 18, fried: false, grainRole: 'rice' },
  ...over,
});

test('diet compatibility follows the policy matrix', () => {
  assert.ok(isDietCompatible('NON_VEG', item({ dietLabels: ['NON_VEG'] })));
  assert.ok(isDietCompatible('VEG', item()));
  assert.ok(!isDietCompatible('VEG', item({ dietLabels: ['NON_VEG'] })));
  assert.ok(isDietCompatible('VEGAN', item({ dietLabels: ['VEGAN'] })));
  assert.ok(!isDietCompatible('VEGAN', item()));
  assert.ok(isDietCompatible('JAIN', item({ dietLabels: ['JAIN'] })));
  assert.ok(!isDietCompatible('JAIN', item()));
  assert.ok(isDietCompatible('EGGETARIAN', item({ dietLabels: ['EGGETARIAN'] })));
});

test('unknown allergen data fails closed for allergic students', () => {
  const prefs = ['peanut'];
  assert.ok(allergenCheck([], item({ allergenKnown: false })).safe);
  assert.deepEqual(allergenCheck(prefs, item({ allergenKnown: false })).reason, 'ALLERGEN_UNKNOWN');
  assert.deepEqual(
    allergenCheck(prefs, item({ allergensDeclared: ['Peanut'] })).reason,
    'ALLERGEN_CONFLICT',
  );
  assert.ok(allergenCheck(prefs, item()).safe);
});

test('ingredient exclusions match case-insensitively', () => {
  assert.ok(!ingredientCheck(['MUSHROOM'], item({ ingredients: ['Mushroom', 'rice'] })).ok);
  assert.ok(ingredientCheck(['mushroom'], item()).ok);
});

test('candidate filtering enforces availability, meal, diet, allergen and price', () => {
  const prefs = { dietType: 'VEG', allergens: ['peanut'], dislikedIngredients: [] };
  const pool = [
    item({ _id: 'a', mealTypes: ['LUNCH'] }),
    item({ _id: 'b', mealTypes: ['DINNER'] }),
    item({ _id: 'c', mealTypes: ['LUNCH'], availabilityStatus: 'UNAVAILABLE' }),
    item({ _id: 'd', mealTypes: ['LUNCH'], dietLabels: ['NON_VEG'] }),
    item({ _id: 'e', mealTypes: ['LUNCH'], pricePaise: 99999 }),
  ];
  const out = candidateItems(pool, prefs, 'LUNCH', 10000).map((i) => i._id);
  assert.deepEqual(out, ['a']);
});

test('draft validation separates hard violations from warnings', () => {
  const items = [item({ _id: 'a' }), item({ _id: 'b', nutrition: { quality: 'UNKNOWN' } })];
  const byId = new Map(items.map((i) => [i._id, i]));
  const prefs = { dietType: 'VEG', allergens: [], dislikedIngredients: [] };
  const budget = { perMealPaise: 9000, dailyPaise: 20000, weeklyPaise: 100000 };
  const meals = [
    { mealSlotId: '2026-12-07:LUNCH', dateLabel: '2026-12-07', mealType: 'LUNCH', menuItemId: 'a', status: 'PLANNED' },
    { mealSlotId: '2026-12-07:DINNER', dateLabel: '2026-12-07', mealType: 'DINNER', menuItemId: 'b', status: 'PLANNED' },
  ];
  const v = validateDraft(meals, byId, prefs, budget, 'WEEK');
  assert.ok(v.ok);
  assert.equal(v.totalPaise, 16000);
  assert.equal(v.warnings.length, 1);
  assert.equal(v.warnings[0].code, 'UNKNOWN_NUTRITION');

  const bad = validateDraft(
    [{ mealSlotId: 'x', dateLabel: '2026-12-07', mealType: 'LUNCH', menuItemId: 'missing', status: 'PLANNED' }],
    byId, prefs, budget, 'WEEK',
  );
  assert.ok(!bad.ok);
  assert.equal(bad.violations[0].code, 'ITEM_UNAVAILABLE');
});

test('budget caps produce distinct violation codes', () => {
  const items = [item({ _id: 'a', pricePaise: 12000 })];
  const byId = new Map(items.map((i) => [i._id, i]));
  const prefs = { dietType: 'VEG', allergens: [], dislikedIngredients: [] };
  const mk = (slot, day) => ({ mealSlotId: slot, dateLabel: day, mealType: 'LUNCH', menuItemId: 'a', status: 'PLANNED' });
  const v = validateDraft(
    [mk('d1:LUNCH', '2026-12-07'), mk('d1:DINNER', '2026-12-07')],
    byId, prefs, { perMealPaise: 10000, dailyPaise: 20000, weeklyPaise: 20000 }, 'WEEK',
  );
  const codes = v.violations.map((x) => x.code);
  assert.ok(codes.includes('MEAL_BUDGET_EXCEEDED'));
  assert.ok(codes.includes('DAILY_BUDGET_EXCEEDED'));
  assert.ok(codes.includes('WEEKLY_BUDGET_EXCEEDED'));
});

test('repeat limit and duplicate slots are caught', () => {
  const items = [item({ _id: 'a' })];
  const byId = new Map(items.map((i) => [i._id, i]));
  const prefs = { dietType: 'VEG', allergens: [], dislikedIngredients: [] };
  const meals = [0, 1, 2].map((n) => ({
    mealSlotId: `2026-12-0${7 + n}:LUNCH`, dateLabel: `2026-12-0${7 + n}`,
    mealType: 'LUNCH', menuItemId: 'a', status: 'PLANNED',
  }));
  const v = validateDraft(meals, byId, prefs, null, 'WEEK');
  assert.ok(v.violations.some((x) => x.code === 'REPEAT_LIMIT_EXCEEDED'));
  const dup = validateDraft([meals[0], meals[0]], byId, prefs, null, 'WEEK');
  assert.ok(dup.violations.some((x) => x.code === 'DUPLICATE_SLOT'));
});

test('generation is deterministic and preserves skipped slots', () => {
  const days = [
    { date: new Date('2026-12-07T00:00:00Z'), label: '2026-12-07' },
    { date: new Date('2026-12-08T00:00:00Z'), label: '2026-12-08' },
  ];
  const pool = [0, 1, 2, 3].map((n) => item({ _id: `i${n}`, pricePaise: 7000 + n * 500, cuisineLabels: [`C${n}`] }));
  const prefs = { dietType: 'VEG', allergens: [], dislikedIngredients: [] };
  const a = generateMeals({ days, slotMeals: ['LUNCH', 'DINNER'], items: pool, prefs, budget: null, seedOffset: 1 });
  const b = generateMeals({ days, slotMeals: ['LUNCH', 'DINNER'], items: pool, prefs, budget: null, seedOffset: 1 });
  assert.deepEqual(a, b);
  assert.equal(a.length, 4);
  assert.ok(a.every((m) => m.menuItemId));

  const skipped = [{
    mealSlotId: slotIdFor('2026-12-07', 'LUNCH'), status: 'SKIPPED',
    date: days[0].date, dateLabel: '2026-12-07', mealType: 'LUNCH', menuItemId: null,
  }];
  const c = generateMeals({ days, slotMeals: ['LUNCH', 'DINNER'], items: pool, prefs, budget: null, carryMeals: skipped });
  assert.equal(c.find((m) => m.mealSlotId === slotIdFor('2026-12-07', 'LUNCH')).status, 'SKIPPED');
});

test('generation reports empty slots when nothing is eligible', () => {
  const days = [{ date: new Date('2026-12-07T00:00:00Z'), label: '2026-12-07' }];
  const pool = [item({ _id: 'x', dietLabels: ['NON_VEG'] })];
  const out = generateMeals({ days, slotMeals: ['LUNCH'], items: pool, prefs: { dietType: 'VEGAN', allergens: [], dislikedIngredients: [] }, budget: null });
  assert.equal(out[0].menuItemId, null);
});

test('emptyMeals builds a complete blank skeleton with stable slot ids', () => {
  const days = [
    { date: new Date('2026-12-07T00:00:00Z'), label: '2026-12-07' },
    { date: new Date('2026-12-08T00:00:00Z'), label: '2026-12-08' },
  ];
  const out = emptyMeals(days, ['LUNCH', 'DINNER']);
  assert.equal(out.length, 4);
  assert.deepEqual(out.map((m) => m.mealSlotId), [
    '2026-12-07:LUNCH', '2026-12-07:DINNER', '2026-12-08:LUNCH', '2026-12-08:DINNER',
  ]);
  assert.ok(out.every((m) => m.menuItemId === null && m.status === 'PLANNED' && typeof m.dateLabel === 'string'));
});

test('blank skeletons validate as incomplete so approval stays blocked', () => {
  const days = [{ date: new Date('2026-12-07T00:00:00Z'), label: '2026-12-07' }];
  const meals = emptyMeals(days, ['LUNCH']);
  const v = validateDraft(meals, new Map(), { dietType: 'VEG', allergens: [], dislikedIngredients: [] }, null, 'WEEK');
  assert.equal(v.ok, false);
  assert.equal(v.violations[0].code, 'ITEM_UNAVAILABLE');
  // A skipped blank slot is not a violation.
  const skipped = validateDraft(
    [{ ...meals[0], status: 'SKIPPED' }], new Map(),
    { dietType: 'VEG', allergens: [], dislikedIngredients: [] }, null, 'WEEK',
  );
  assert.equal(skipped.ok, true);
});

test('planned-time validation accepts HH:MM wall-clock only', () => {
  assert.ok(isValidPlannedTime('08:30'));
  assert.ok(isValidPlannedTime('00:00'));
  assert.ok(isValidPlannedTime('23:59'));
  assert.ok(!isValidPlannedTime('24:00'));
  assert.ok(!isValidPlannedTime('8:30'));
  assert.ok(!isValidPlannedTime('08:60'));
  assert.ok(!isValidPlannedTime(''));
  assert.ok(!isValidPlannedTime(null));
  assert.ok(!isValidPlannedTime(undefined));
  assert.ok(!isValidPlannedTime('13:00:00'));
  assert.ok(Object.values(DEFAULT_MEAL_TIMES).every(isValidPlannedTime));
});

test('default times cover every meal slot with a safe fallback', () => {
  assert.equal(defaultTimeFor('BREAKFAST'), '08:30');
  assert.equal(defaultTimeFor('LUNCH'), '13:00');
  assert.equal(defaultTimeFor('EVENING'), '17:30');
  assert.equal(defaultTimeFor('DINNER'), '20:30');
  assert.equal(defaultTimeFor('LATE_NIGHT'), '23:00');
  assert.equal(defaultTimeFor('BRUNCH'), '12:00');
});

test('generated and blank meals carry default planned times', () => {
  const days = [{ date: new Date('2026-12-07T00:00:00Z'), label: '2026-12-07' }];
  const prefs = { dietType: 'VEG', allergens: [], dislikedIngredients: [] };
  const pool = [item({ _id: 'a', mealTypes: ['LUNCH'] }), item({ _id: 'b', mealTypes: ['DINNER'] })];
  const generated = generateMeals({ days, slotMeals: ['LUNCH', 'DINNER'], items: pool, prefs, budget: null });
  assert.deepEqual(generated.map((m) => m.plannedTime), ['13:00', '20:30']);
  const blank = emptyMeals(days, ['LUNCH', 'DINNER']);
  assert.deepEqual(blank.map((m) => m.plannedTime), ['13:00', '20:30']);
});

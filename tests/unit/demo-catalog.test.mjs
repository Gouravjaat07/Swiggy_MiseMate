// Static validation of the demo commerce catalog: coverage, enums, money and
// key stability. Runs without a database.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_RESTAURANTS } from '../../scripts/demo-catalog.mjs';

const MEAL_TYPES = ['BREAKFAST', 'LUNCH', 'EVENING', 'DINNER', 'LATE_NIGHT'];
const DIETS = ['VEG', 'VEGAN', 'EGGETARIAN', 'NON_VEG', 'JAIN'];
const DISH_KINDS = ['bowl', 'wrap', 'idli', 'dosa', 'thali', 'biryani', 'roti'];
const ALLERGENS = ['MILK', 'GLUTEN', 'PEANUT', 'TREE_NUT', 'SOY', 'EGG', 'SESAME'];

const allItems = DEMO_RESTAURANTS.flatMap((r) => r.items.map((i) => ({ ...i, restKey: r.key })));

test('demo catalog has 10 restaurants and 60-80 items', () => {
  assert.equal(DEMO_RESTAURANTS.length, 10);
  assert.ok(allItems.length >= 60 && allItems.length <= 80, `items: ${allItems.length}`);
});

test('demo catalog keys are unique and stable', () => {
  const restKeys = DEMO_RESTAURANTS.map((r) => r.key);
  assert.equal(new Set(restKeys).size, restKeys.length);
  const itemKeys = allItems.map((i) => i.key);
  assert.equal(new Set(itemKeys).size, itemKeys.length);
  assert.ok(itemKeys.every((k) => /^[a-z0-9-]+$/.test(k)));
});

test('every meal type has at least 5 eligible available items', () => {
  for (const mt of MEAL_TYPES) {
    const n = allItems.filter((i) => i.available !== false && i.mealTypes.includes(mt)).length;
    assert.ok(n >= 5, `${mt}: only ${n}`);
  }
});

test('demo catalog covers the discovery category taxonomy', () => {
  const cats = new Set(allItems.map((i) => i.category));
  for (const c of ['Breakfast', 'South Indian', 'North Indian', 'Thali', 'Rice & Biryani', 'Chinese', 'Snacks', 'Rolls & Wraps', 'Healthy Bowls', 'Beverages', 'Desserts & Sweets', 'Bakery', 'Combos', 'Home-Style']) {
    assert.ok(cats.has(c), `missing category ${c}`);
  }
});

test('demo catalog items use valid enums, prices and nutrition', () => {
  for (const i of allItems) {
    assert.ok(i.mealTypes.length >= 1, `${i.key}: mealTypes`);
    assert.ok(i.mealTypes.every((m) => MEAL_TYPES.includes(m)), `${i.key}: bad meal type`);
    assert.ok(DIETS.includes(i.diet), `${i.key}: bad diet`);
    assert.ok(DISH_KINDS.includes(i.dishKind), `${i.key}: bad dishKind`);
    assert.ok(Number.isInteger(i.price) && i.price >= 10 && i.price <= 500, `${i.key}: bad price`);
    assert.ok(Number.isInteger(Math.round(i.price * 100)), `${i.key}: paise conversion`);
    assert.ok(i.rating >= 0 && i.rating <= 5, `${i.key}: bad rating`);
    assert.ok((i.allergens || []).every((a) => ALLERGENS.includes(a)), `${i.key}: bad allergen token`);
    assert.ok((i.mayContain || []).every((a) => ALLERGENS.includes(a)), `${i.key}: bad may-contain token`);
    assert.ok(i.kcal > 0 && i.protein >= 0 && i.carb >= 0 && i.fat >= 0, `${i.key}: bad macros`);
    assert.ok((i.foodGroups || []).length >= 1, `${i.key}: foodGroups`);
  }
});

test('demo catalog includes vegan, eggetarian and unavailable coverage', () => {
  assert.ok(allItems.some((i) => i.diet === 'VEGAN'));
  assert.ok(allItems.some((i) => i.diet === 'EGGETARIAN'));
  assert.ok(allItems.some((i) => i.available === false));
  assert.ok(allItems.some((i) => i.unknownAllergens === true));
  assert.ok(allItems.some((i) => (i.mayContain || []).length > 0));
});

test('demo restaurants carry honest demo metadata', () => {
  for (const r of DEMO_RESTAURANTS) {
    assert.ok(r.demoRating >= 0 && r.demoRating <= 5, r.key);
    assert.ok(r.demoEtaMinutes > 0 && r.demoEtaMinutes <= 600, r.key);
    assert.ok(['BUDGET', 'MID', 'PREMIUM'].includes(r.priceBand), r.key);
    assert.ok((r.cuisines || []).length >= 1, r.key);
    assert.ok(r.items.length >= 6, `${r.key}: too few items`);
  }
});

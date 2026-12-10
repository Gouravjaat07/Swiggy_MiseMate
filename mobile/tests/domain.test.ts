import assert from 'node:assert/strict';
import test from 'node:test';
import { getCandidateMenuItems, generateDeterministicPlan, validatePlan } from '../../src/domain/planner';
import { computeDiversityMetrics } from '../../src/domain/nutrition';
import { MENU_CATALOG, PERSONAS, INITIAL_ORDER_HISTORY, buildInitialWeeklyMeals } from '../../src/data/seedData';
import { calculateCartTotals, DEMO_DELIVERY_FEE_PAISE } from '../src/domain/commerce';

test('candidate meals respect the demo student diet and declared allergens', () => {
  const student = PERSONAS[0];
  const candidates = getCandidateMenuItems(MENU_CATALOG, student, 'LUNCH');
  assert.ok(candidates.length > 0);
  assert.ok(candidates.every((item) => item.veg));
  assert.ok(candidates.every((item) => !item.allergens.declared.includes('peanut') && !item.allergens.mayContain.includes('peanut')));
});

test('deterministic plan uses the existing planning engine and stays within the persona limits', () => {
  const student = PERSONAS[0];
  const basePlan = buildInitialWeeklyMeals(student);
  const generated = generateDeterministicPlan(basePlan, MENU_CATALOG, student, 2);
  const result = validatePlan(generated.meals, MENU_CATALOG, student);
  assert.equal(generated.meals.length, basePlan.length);
  assert.equal(result.ok, true);
  assert.ok(result.totalWeeklyPaise <= student.weeklyBudgetPaise);
  assert.ok(result.violations.every((violation) => violation.code !== 'ALLERGEN_CONFLICT'));
});

test('cart totals use integer paise and add only one campus demo fee', () => {
  const [first, second] = MENU_CATALOG;
  assert.ok(first && second);
  const totals = calculateCartTotals([
    { menuItemId: first.id, quantity: 2 },
    { menuItemId: second.id, quantity: 1 },
  ], MENU_CATALOG);
  assert.equal(totals.subtotalPaise, first.pricePaise * 2 + second.pricePaise);
  assert.equal(totals.feesPaise, DEMO_DELIVERY_FEE_PAISE);
  assert.equal(totals.totalPaise, totals.subtotalPaise + DEMO_DELIVERY_FEE_PAISE);
  assert.equal(totals.itemCount, 3);
});

test('nutrition insights hide macro totals when the existing coverage rule is not met', () => {
  const metrics = computeDiversityMetrics(INITIAL_ORDER_HISTORY, MENU_CATALOG);
  assert.equal(metrics.totalMeals, INITIAL_ORDER_HISTORY.length);
  if (!metrics.hasEnoughMacroData) {
    assert.equal(metrics.avgDailyEnergyKcal, null);
    assert.equal(metrics.avgDailyProteinG, null);
  }
});

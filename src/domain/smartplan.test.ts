import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatInr,
  generateDeterministicPlan,
  isAllergenSafe,
  validatePlan,
} from './planner';
import {
  computeDiversityMetrics,
  generateNutritionRecommendations,
  shannonEntropyNormalized,
} from './nutrition';
import {
  calculateUnitEconomics,
  canTransitionBatch,
  canTransitionOrder,
  computeStreakFromDays,
  ECONOMICS_SCENARIOS,
} from './stateMachines';
import {
  buildInitialWeeklyMeals,
  INITIAL_ORDER_HISTORY,
  MENU_CATALOG,
  PERSONAS,
} from '../data/seedData';

test('formatInr formats integer paise cleanly in Indian rupees', () => {
  assert.equal(formatInr(12500), '₹125');
  assert.equal(formatInr(450000), '₹4,500');
  assert.equal(formatInr(-2500), '-₹25');
  assert.equal(formatInr(1500, true), '+₹15');
});

test('allergy policy engine blocks declared allergens and unknown allergen status', () => {
  const peanutItem = MENU_CATALOG.find((i) => i.id === 'item-peanut-chutney-special')!;
  const safeCheck = isAllergenSafe(['peanut'], peanutItem);
  assert.equal(safeCheck.safe, false);
  assert.equal(safeCheck.reason, 'ALLERGEN_CONFLICT');

  const unknownItem = {
    ...peanutItem,
    id: 'item-unknown-allergen',
    allergens: { declared: [], mayContain: [], known: false },
  };
  const unknownCheck = isAllergenSafe(['peanut'], unknownItem);
  assert.equal(unknownCheck.safe, false);
  assert.equal(unknownCheck.reason, 'ALLERGEN_UNKNOWN');

  // Student with zero declared allergies can order unknown allergen item
  assert.equal(isAllergenSafe([], unknownItem).safe, true);
});

test('validatePlan rejects over-budget meals and diet conflicts deterministically', () => {
  const aarav = PERSONAS[0];
  const meals = buildInitialWeeklyMeals(aarav);

  // Inject over-budget Maharaja Thali (₹185 > ₹135 ceiling)
  const overBudgetMeals = meals.map((m, idx) =>
    idx === 0 ? { ...m, menuItemId: 'item-premium-thali' } : m
  );
  const resBudget = validatePlan(overBudgetMeals, MENU_CATALOG, aarav);
  assert.equal(resBudget.ok, false);
  assert.ok(resBudget.violations.some((v) => v.code === 'MEAL_BUDGET_EXCEEDED'));

  // Inject non-veg item for VEG student
  const dietConflictMeals = meals.map((m, idx) =>
    idx === 0 ? { ...m, menuItemId: 'item-chicken-bowl' } : m
  );
  const resDiet = validatePlan(dietConflictMeals, MENU_CATALOG, aarav);
  assert.equal(resDiet.ok, false);
  assert.ok(resDiet.violations.some((v) => v.code === 'DIET_CONFLICT'));
});

test('initial seeded plans and generateDeterministicPlan pass all policy gates with zero violations', () => {
  for (const persona of PERSONAS) {
    const baseMeals = buildInitialWeeklyMeals(persona);
    const initialValidation = validatePlan(baseMeals, MENU_CATALOG, persona);
    assert.equal(initialValidation.ok, true, `Initial plan for ${persona.name} failed: ${JSON.stringify(initialValidation.violations)}`);
    assert.ok(initialValidation.totalWeeklyPaise <= persona.weeklyBudgetPaise);

    const { meals, validation } = generateDeterministicPlan(baseMeals, MENU_CATALOG, persona, 1);
    assert.equal(meals.length, baseMeals.length);
    assert.equal(validation.ok, true, `Generated plan for ${persona.name} failed: ${JSON.stringify(validation.violations)}`);
    assert.ok(validation.totalWeeklyPaise <= persona.weeklyBudgetPaise);
  }
});

test('nutrition diversity metrics compute entropy, food-group score, and <60% coverage guard', () => {
  assert.equal(shannonEntropyNormalized({ Indian: 5 }), 0);
  assert.equal(shannonEntropyNormalized({ A: 5, B: 5 }), 1);

  const metrics = computeDiversityMetrics(INITIAL_ORDER_HISTORY, MENU_CATALOG);
  assert.equal(metrics.totalMeals, 12);
  assert.equal(metrics.hasEnoughMacroData, true);
  assert.ok(metrics.foodGroupDiversityScore > 0 && metrics.foodGroupDiversityScore <= 100);
  assert.ok(metrics.friedShare > 0.35);

  // If coverage drops below 60%, macro totals must stay null (Blueprint Ch. 13.1)
  const unknownHistory = [
    { id: 'u1', istDate: '2026-11-20', mealType: 'DINNER' as const, menuItemId: 'item-peanut-chutney-special', outcome: 'FOLLOWED' as const, paidPaise: 9500 },
    { id: 'u2', istDate: '2026-11-21', mealType: 'DINNER' as const, menuItemId: 'item-peanut-chutney-special', outcome: 'FOLLOWED' as const, paidPaise: 9500 },
  ];
  const lowCov = computeDiversityMetrics(unknownHistory, MENU_CATALOG);
  assert.equal(lowCov.hasEnoughMacroData, false);
  assert.equal(lowCov.avgDailyEnergyKcal, null);
  assert.equal(lowCov.avgDailyProteinG, null);

  const recs = generateNutritionRecommendations(INITIAL_ORDER_HISTORY, MENU_CATALOG, PERSONAS[0]);
  assert.ok(recs.length >= 2);
});

test('state machines enforce legal transitions and reject illegal jumps', () => {
  assert.equal(canTransitionOrder('PLANNED', 'VALIDATING'), true);
  assert.equal(canTransitionOrder('PLANNED', 'DELIVERED'), false);
  assert.equal(canTransitionOrder('SUBMISSION_UNKNOWN', 'CONFIRMED'), true);
  assert.equal(canTransitionOrder('DELIVERED', 'CANCELLED'), false);

  assert.equal(canTransitionBatch('OPEN', 'CLOSING'), true);
  assert.equal(canTransitionBatch('OPEN', 'COMPLETED'), false);
  assert.equal(canTransitionBatch('AT_DROP_POINT', 'COMPLETED'), true);
});

test('streak computation is order-independent and preserves streak on PAUSED and EXCUSED days', () => {
  const days = [
    { istDate: '2026-12-03', dayShort: 'Thu', status: 'COMPLETE' as const },
    { istDate: '2026-12-01', dayShort: 'Tue', status: 'EXCUSED' as const },
    { istDate: '2026-11-30', dayShort: 'Mon', status: 'COMPLETE' as const },
    { istDate: '2026-12-02', dayShort: 'Wed', status: 'PAUSED' as const },
    { istDate: '2026-12-04', dayShort: 'Fri', status: 'COMPLETE' as const },
  ];
  const res = computeStreakFromDays(days);
  assert.equal(res.current, 3);
  assert.equal(res.best, 3);

  const broken = computeStreakFromDays([
    ...days,
    { istDate: '2026-12-05', dayShort: 'Sat', status: 'BROKEN' as const },
  ]);
  assert.equal(broken.current, 0);
  assert.equal(broken.best, 3);
});

test('Chapter 50 unit economics model matches Conservative, Base, and Upside blueprint outputs', () => {
  const cons = calculateUnitEconomics(ECONOMICS_SCENARIOS.conservative);
  assert.equal(cons.monthlyGmvPerStudent, 6600);
  assert.equal(cons.contributionPerOrder, -3.3);
  assert.equal(cons.netMonthlyContributionPerStudent, -195);
  assert.equal(cons.breakEvenStudents, null);

  const base = calculateUnitEconomics(ECONOMICS_SCENARIOS.base);
  assert.equal(base.monthlyGmvPerStudent, 11250);
  assert.equal(base.contributionPerOrder, 21.9);
  assert.equal(base.netMonthlyContributionPerStudent, 521);
  assert.ok(base.breakEvenStudents !== null && base.breakEvenStudents >= 114 && base.breakEvenStudents <= 116);

  const upside = calculateUnitEconomics(ECONOMICS_SCENARIOS.upside);
  assert.equal(upside.monthlyGmvPerStudent, 16200);
  assert.equal(upside.contributionPerOrder, 40.2);
  assert.equal(upside.netMonthlyContributionPerStudent, 1767);
});

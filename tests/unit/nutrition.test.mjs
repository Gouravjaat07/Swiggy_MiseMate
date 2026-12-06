import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeLogs, buildRecommendations, shannonEntropyNormalized } from '../../server/modules/nutrition/nutrition.engine.mjs';

const log = (over = {}) => ({
  menuItemId: null,
  mealSnapshot: { name: 'Bowl', restaurantName: 'R1', cuisine: 'North Indian', foodGroups: ['cereals', 'pulses'], fried: false, grainRole: 'rice' },
  nutritionFacts: { energyKcal: 500, proteinG: 15, carbG: 60, fatG: 12 },
  quality: 'MEASURED',
  dateLabel: '2026-12-01',
  ...over,
});

test('entropy is normalized to [0,1]', () => {
  assert.equal(shannonEntropyNormalized({}), 0);
  assert.equal(shannonEntropyNormalized({ a: 5 }), 0);
  assert.equal(shannonEntropyNormalized({ a: 5, b: 5 }), 1);
  const v = shannonEntropyNormalized({ a: 8, b: 1, c: 1 });
  assert.ok(v > 0 && v < 1);
});

test('empty history yields honest zero metrics', () => {
  const m = summarizeLogs([]);
  assert.equal(m.totalMeals, 0);
  assert.equal(m.hasEnoughMacroData, false);
  assert.equal(m.avgDailyEnergyKcal, null);
  assert.equal(m.missingDataPct, 100);
});

test('coverage guard hides macros below 60%', () => {
  const withMacros = [0, 1].map((n) => log({ dateLabel: `2026-12-0${1 + n}` }));
  const without = [3, 4, 5, 6, 7, 8].map((n) => log({
    dateLabel: `2026-12-0${n}`, nutritionFacts: {}, quality: 'UNKNOWN',
  }));
  const m = summarizeLogs([...withMacros, ...without]);
  assert.equal(m.hasEnoughMacroData, false);
  assert.equal(m.avgDailyProteinG, null);
  assert.ok(m.missingDataPct > 40);
  assert.deepEqual(m.qualityBreakdown, { MEASURED: 2, UNKNOWN: 6 });
});

test('diversity metrics count dishes, restaurants and food groups', () => {
  const logs = [0, 1, 2, 3].map((n) => log({ dateLabel: `2026-12-0${1 + n}` }));
  const m = summarizeLogs(logs);
  assert.equal(m.totalMeals, 4);
  assert.equal(m.topDishName, 'Bowl');
  assert.equal(m.dishRepeatRate, 1);
  assert.equal(m.hasEnoughMacroData, true);
  assert.equal(m.avgDailyProteinG, 15);
  assert.ok(m.foodGroupDiversityScore > 0);
});

test('recommendations need at least 4 recent meals', () => {
  assert.deepEqual(buildRecommendations({ logs: [log()], items: [], proteinTargetG: 55 }), []);
});

test('grain-repeat and fried-share triggers fire deterministically', () => {
  const logs = Array.from({ length: 6 }, (_, n) => log({
    dateLabel: `2026-12-0${1 + n}`,
    mealSnapshot: { name: 'Rice Bowl', restaurantName: 'R1', cuisine: 'X', foodGroups: ['cereals'], fried: true, grainRole: 'rice' },
  }));
  const alt = {
    _id: 'alt-1', name: 'Wheat Plate', pricePaise: 8000,
    nutrition: { grainRole: 'wheat', fried: false, proteinG: 20, quality: 'MEASURED' },
  };
  const recs = buildRecommendations({ logs, items: [alt], proteinTargetG: 55, perMealCap: 10000 });
  const keys = recs.map((r) => r.key);
  assert.ok(keys.includes('grain-rice'));
  assert.ok(keys.includes('fried-balance'));
  assert.deepEqual(recs, buildRecommendations({ logs, items: [alt], proteinTargetG: 55, perMealCap: 10000 }));
});

test('protein-gap trigger respects the coverage guard', () => {
  const logs = Array.from({ length: 5 }, (_, n) => log({
    dateLabel: `2026-12-0${1 + n}`,
    nutritionFacts: {},
    quality: 'UNKNOWN',
  }));
  const alt = {
    _id: 'alt-2', name: 'Protein Bowl', pricePaise: 9000,
    nutrition: { proteinG: 25, fried: false, quality: 'MEASURED' },
  };
  const recs = buildRecommendations({ logs, items: [alt], proteinTargetG: 80, perMealCap: 10000 });
  assert.ok(!recs.some((r) => r.key === 'protein-gap'));
});

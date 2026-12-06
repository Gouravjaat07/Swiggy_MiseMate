// Static-render layout tests for the wellness views: prove the grid sizing fix
// and honest empty states without needing a browser or backend.
import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../../src/i18n/I18nProvider.tsx';
import { NutritionAndStreaksView } from '../../src/components/NutritionAndStreaksView.tsx';

const metrics = {
  totalMeals: 12, dishRepeatRate: 0.2, topDishName: 'Dal', topDishCount: 3,
  restaurantConcentration: 0.4, topRestaurantName: 'Mess', cuisineEntropy: 0.72,
  foodGroupDiversityScore: 68, friedShare: 0.1, macroCoverage: 0.9,
  avgDailyEnergyKcal: 2100, avgDailyProteinG: 62, avgDailyCarbG: 280, avgDailyFatG: 55,
  hasEnoughMacroData: true,
};
const persona = { proteinTargetG: 60 };
const streak = {
  current: 5, best: 9,
  days: [
    { date: '2026-12-01', status: 'COMPLETE', evidence: 'SIMULATED_ORDER_DELIVERED' },
    { date: '2026-12-02', status: 'MISSED', evidence: '' },
  ],
};
const rewards = [
  {
    id: 'r7', code: 'STREAK7', title: '7-day reward', subtitle: 'Keep going', milestoneDays: 7,
    rewardType: 'COUPON', discountPaise: 5000, minOrderPaise: 9999, validTo: '2026-12-31',
    eligible: true, claimed: null,
  },
  {
    id: 'r14', code: 'STREAK14', title: '14-day reward', subtitle: 'Locked for now', milestoneDays: 14,
    rewardType: 'COUPON', discountPaise: 10000, minOrderPaise: 0, validTo: null,
    eligible: false, claimed: null,
  },
  {
    id: 'r30', code: 'STREAK30', title: '30-day reward', subtitle: 'Earned', milestoneDays: 30,
    rewardType: 'PREMIUM', discountPaise: 20000, minOrderPaise: 0, validTo: null,
    eligible: true, claimed: { at: '2026-12-01' },
  },
];

function render(sections, over = {}) {
  return renderToStaticMarkup(
    React.createElement(
      I18nProvider,
      null,
      React.createElement(NutritionAndStreaksView, {
        persona, metrics, lowCoverageDemo: false, onToggleLowCoverageDemo: () => {},
        recommendations: [], onApproveRecommendation: () => {}, onDismissRecommendation: () => {},
        serverStreak: streak, serverRewards: rewards,
        onClaimReward: () => {}, onPauseDay: () => {}, onSelfReport: () => {},
        streakBusy: false, sections, ...over,
      }),
    ),
  );
}

test('rewards-only view stacks full-width sections (no narrow card)', () => {
  const html = render(['rewards']);
  assert.ok(html.includes('aria-labelledby="streaks-heading"'), 'rewards section renders');
  assert.ok(!html.includes('lg:col-span-5'), 'no split-column constraint when streaks hidden');
  assert.ok(!html.includes('lg:col-span-7'), 'no split-column constraint when streaks hidden');
  assert.ok(!html.includes('Last 7 days'), 'streak panel hidden');
  assert.ok(html.includes('STREAK7'), 'coupon code renders');
  assert.ok(html.includes('grid-cols-1 sm:grid-cols-2 xl:grid-cols-3'), 'milestone grid is responsive');
  assert.ok(html.includes('grid-cols-1 md:grid-cols-2'), 'coupon grid is responsive');
});

test('streaks view renders full-width panel with stats (no narrow card)', () => {
  const html = render(['nutrition', 'streaks']);
  assert.ok(!html.includes('lg:col-span-5'), 'no split-column constraint when rewards hidden');
  assert.ok(html.includes('Current streak'), 'current streak label renders');
  assert.ok(html.includes('Best streak'), 'best streak label renders');
  assert.ok(html.includes('Last 7 days'), 'activity strip renders');
});

test('combined view renders both panels stacked full width', () => {
  const html = render(['nutrition', 'streaks', 'rewards']);
  assert.ok(html.includes('streaks-heading'), 'streaks panel present');
  assert.ok(html.includes('STREAK14'), 'rewards present');
  assert.ok(!html.includes('lg:col-span-7'), 'no legacy split grid remains');
});

test('reward states render claim, locked and coupon actions honestly', () => {
  const html = render(['rewards']);
  assert.ok(html.includes('Claim'), 'eligible reward offers claim');
  assert.ok(html.includes('Locked'), 'ineligible reward shows locked');
  assert.ok(html.includes('Claimed'), 'claimed reward shows claimed');
  assert.ok(html.includes('Copy code'), 'coupon offers copy');
  assert.ok(html.includes('Min order'), 'coupon shows minimum order');
  assert.ok(html.includes('Expires'), 'coupon with validTo shows expiry');
  assert.ok(html.includes('No expiry set'), 'coupon without validTo is explicit');
  assert.ok(html.includes('Available now'), 'summary counts render');
});

test('empty meal history shows a truthful no-data state', () => {
  const html = render(['nutrition'], { metrics: { ...metrics, totalMeals: 0 }, serverStreak: null });
  assert.ok(html.includes('Not enough meal data yet'), 'honest empty state');
  assert.ok(!html.includes('well balanced'), 'never claims balanced without data');
});

test('metric cards render values with progress visuals', () => {
  const html = render(['nutrition']);
  assert.ok(html.includes('grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'), '4-up responsive metric grid');
  assert.ok(!html.includes('NaN'), 'no NaN values rendered');
});

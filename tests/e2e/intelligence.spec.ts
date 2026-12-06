import { expect, test } from '@playwright/test';
import { placeStandardOrder, setupStudent } from './helpers';

// FLOW 8 — Ordering stays distinct from consumption: no auto-logged meals,
// no unearned streak movement, budget dashboard intact.
test('ordering does not fabricate consumption, streaks or nutrition', async ({ page }) => {
  const { csrf } = await setupStudent(page, 'e2eintel');
  const headers = { 'X-CSRF-Token': csrf };

  const logsBefore = await (await page.request.get('/api/v1/nutrition/history?limit=50', { headers })).json();
  const streakBefore = await (await page.request.get('/api/v1/streaks', { headers })).json();
  const countBefore: number = logsBefore?.data?.items?.length ?? logsBefore?.data?.total ?? 0;

  await placeStandardOrder(page, 'Samosa');

  const logsAfter = await (await page.request.get('/api/v1/nutrition/history?limit=50', { headers })).json();
  const streakAfter = await (await page.request.get('/api/v1/streaks', { headers })).json();
  const countAfter: number = logsAfter?.data?.items?.length ?? logsAfter?.data?.total ?? 0;

  // Ordered is not consumed: no phantom meal logs, no streak change.
  expect(countAfter).toBe(countBefore);
  expect(streakAfter?.data?.streak?.current ?? streakAfter?.data?.current ?? 0)
    .toBe(streakBefore?.data?.streak?.current ?? streakBefore?.data?.current ?? 0);

  // Dashboard still renders real budget/plan state after ordering.
  await page.goto('/#/home');
  await expect(page.getByRole('heading', { name: /Good (morning|afternoon|evening)/ }).first()).toBeVisible({ timeout: 20000 });
  await page.goto('/#/budget');
  await expect(page.getByRole('heading', { name: 'Budget & Payments' }).first()).toBeVisible({ timeout: 20000 });
});

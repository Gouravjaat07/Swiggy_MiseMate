import { expect, test } from '@playwright/test';
import { setupStudent } from './helpers';

// Meal schedule customization: per-slot planned-time edit persists server-side.
test('meal time: edit lunch slot, other slots unchanged, survives refresh', async ({ page }) => {
  await setupStudent(page, 'e2emealt');
  await page.goto('/#/plan/ai');
  await page.getByRole('button', { name: /Generate AI plan/i }).click();

  // AI plan renders with friendly (non-technical) plan labels.
  await expect(page.getByText('Your meal plan').first()).toBeVisible({ timeout: 60000 });

  const lunchCard = page.locator('div.bg-white.rounded-2xl', {
    has: page.getByText('lunch', { exact: true }),
  }).first();
  await expect(lunchCard).toBeVisible({ timeout: 30000 });
  await expect(lunchCard.getByText('13:00')).toBeVisible();

  const dinnerCard = page.locator('div.bg-white.rounded-2xl', {
    has: page.getByText('dinner', { exact: true }),
  }).first();
  const dinnerTime = ((await dinnerCard.getByText(/\d{2}:\d{2}/).first().textContent()) || '').trim();
  expect(dinnerTime).toMatch(/^\d{2}:\d{2}$/);

  // Edit only the lunch slot; invalid input is rejected client-side first.
  await lunchCard.getByRole('button', { name: 'Change time' }).click();
  const dialog = page.getByRole('dialog', { name: 'Choose meal time' });
  await expect(dialog).toBeVisible({ timeout: 10000 });
  // Apply-to-all option is offered explicitly with its scope.
  await expect(dialog.getByText(/Apply this time to every lunch/i)).toBeVisible();
  const timeInput = dialog.locator('input[type="time"]');
  await timeInput.fill('');
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(dialog.getByText('Enter a valid time.')).toBeVisible();

  await timeInput.fill('12:30');
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Meal time saved.').first()).toBeVisible({ timeout: 20000 });
  await expect(lunchCard.getByText('12:30')).toBeVisible({ timeout: 20000 });
  // Other slots on the same day are untouched.
  await expect(dinnerCard.getByText(dinnerTime)).toBeVisible();

  // Navigate away and back: the edit is server-persisted, not local state.
  await page.goto('/#/home');
  await page.goto('/#/plan/ai');
  const lunchCardAfterNav = page.locator('div.bg-white.rounded-2xl', {
    has: page.getByText('lunch', { exact: true }),
  }).first();
  await expect(lunchCardAfterNav.getByText('12:30')).toBeVisible({ timeout: 30000 });

  // Full reload: the 12:30 lunch survives while dinner keeps its own time.
  await page.reload();
  const lunchCardAfterReload = page.locator('div.bg-white.rounded-2xl', {
    has: page.getByText('lunch', { exact: true }),
  }).first();
  await expect(lunchCardAfterReload.getByText('12:30')).toBeVisible({ timeout: 30000 });
  const dinnerCardAfterReload = page.locator('div.bg-white.rounded-2xl', {
    has: page.getByText('dinner', { exact: true }),
  }).first();
  await expect(dinnerCardAfterReload.getByText(dinnerTime)).toBeVisible({ timeout: 30000 });
});

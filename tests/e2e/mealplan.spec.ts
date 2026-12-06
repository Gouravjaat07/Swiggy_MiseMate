import { expect, test } from '@playwright/test';
import { setupStudent } from './helpers';

// FLOW 7 — Add a catalog dish to the meal plan draft.
test('dish lands in the chosen plan slot and opens the planner', async ({ page }) => {
  await setupStudent(page, 'e2eplan');
  await page.goto('/#/catalog');
  await page.getByPlaceholder(/Search by name/).fill('Rajma Chawal');
  const card = page.locator('article', { has: page.getByRole('heading', { name: 'Rajma Chawal', exact: true }) }).first();
  await card.waitFor({ timeout: 20000 });
  await card.getByRole('heading', { name: 'Rajma Chawal', exact: true }).click();

  const detail = page.getByRole('dialog');
  await expect(detail).toBeVisible();
  await detail.getByRole('button', { name: 'Add to meal plan' }).click();

  const modal = page.getByRole('dialog', { name: 'Add to meal plan' });
  await expect(modal).toBeVisible({ timeout: 10000 });
  // Fresh student has no plan: generate one inline, then pick a slot.
  const generate = modal.getByRole('button', { name: 'Generate a plan first' });
  if (await generate.isVisible({ timeout: 10000 }).catch(() => false)) {
    await generate.click();
  }
  const slotSelect = modal.getByLabel('Choose a date and meal slot');
  await expect(slotSelect).toBeVisible({ timeout: 30000 });
  const options = await slotSelect.locator('option').count();
  expect(options).toBeGreaterThan(1);
  await slotSelect.selectOption({ index: 1 });
  await modal.getByRole('button', { name: 'Add to plan', exact: true }).click();
  await expect(modal.getByText('Added to your plan draft.')).toBeVisible({ timeout: 20000 });

  // Confirmation links to the planner showing the saved dish.
  await modal.getByRole('button', { name: 'Open meal plan' }).click();
  await expect(page).toHaveURL(/#\/plan/);
  await expect(page.getByText('Rajma Chawal').first()).toBeVisible({ timeout: 20000 });
});

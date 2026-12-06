import { expect, test } from '@playwright/test';
import { setupStudent } from './helpers';

// Plan flows: manual from scratch and AI generation, both persisted.
test('manual plan from scratch: blank, fill, save, refresh persistence', async ({ page }) => {
  await setupStudent(page, 'e2eplanm');
  await page.goto('/#/plan/manual');
  await expect(page).toHaveURL(/#\/plan\/manual/);

  // Start a blank draft without any AI generation.
  await page.getByRole('button', { name: 'Start manual draft' }).click();
  await expect(page.getByText('Blank draft ready').first()).toBeVisible({ timeout: 30000 });

  // Fill the first empty slot through the dish picker.
  const firstSlot = page.getByText('No dish selected').first();
  await expect(firstSlot).toBeVisible({ timeout: 20000 });
  const slotRow = page.locator('div', { has: firstSlot }).last();
  await slotRow.getByRole('button', { name: 'Choose a dish' }).click();
  const picker = page.getByRole('dialog', { name: 'Choose a dish' });
  await expect(picker).toBeVisible({ timeout: 10000 });
  await picker.getByPlaceholder(/Search by name/).fill('Rajma');
  const choice = picker.locator('li button').first();
  await expect(choice).toBeVisible({ timeout: 15000 });
  const dishName = ((await choice.textContent()) || '').split('₹')[0].trim();
  await choice.click();

  // The pick persists server-side: reload and confirm it is still there.
  await page.reload();
  await expect(page).toHaveURL(/#\/plan\/manual/);
  await expect(page.getByText(dishName.split('\n')[0]).first()).toBeVisible({ timeout: 20000 });

  // Validation reports remaining empty slots honestly.
  await page.getByRole('button', { name: 'Check my meal plan', exact: true }).click();
  await expect(page.getByText(/validation issues|no menu item assigned/i).first()).toBeVisible({ timeout: 20000 });
});

test('AI plan: generate, review, refresh persistence', async ({ page }) => {
  await setupStudent(page, 'e2eplana');
  await page.goto('/#/plan/ai');

  await page.getByRole('button', { name: /Generate AI plan/i }).click();
  // Success toast or the rendered plan both prove persistence; confirm via reload.
  await page.waitForURL(/#\/plan/, { timeout: 1000 }).catch(() => {});
  await expect(page.getByText(/Meal plan ready|Weekly Meal Plan/).first()).toBeVisible({ timeout: 60000 });

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Weekly Meal Plan' })).toBeVisible({ timeout: 30000 });
  // Empty state must be gone: a persisted plan renders instead.
  await expect(page.getByText('No meal plan yet')).toBeHidden({ timeout: 15000 });
});

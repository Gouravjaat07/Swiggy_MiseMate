import { expect, test } from '@playwright/test';
import { setupStudent } from './helpers';

// FLOW 1 — Food discovery: home search, category shortcut, restaurant and dish detail.
test('home discovery drives restaurant and dish detail', async ({ page }) => {
  await setupStudent(page, 'e2edisc');

  // Discovery section renders with restaurant results from the seeded catalog.
  await expect(page.getByRole('heading', { name: 'Discover food' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Restaurants to explore' })).toBeVisible({ timeout: 20000 });

  // Server search narrows restaurants.
  await page.getByPlaceholder('Search restaurants or dishes').fill('MiseMate Kitchen');
  await expect(page.getByRole('button', { name: /MiseMate Kitchen/ }).first()).toBeVisible({ timeout: 15000 });

  // Restaurant card opens the database-backed restaurant page.
  await page.getByRole('button', { name: /MiseMate Kitchen/ }).first().click();
  await expect(page).toHaveURL(/#\/restaurant\//);
  await expect(page.getByRole('heading', { name: 'MiseMate Kitchen' }).first()).toBeVisible({ timeout: 15000 });
  await expect(page.getByText('Demo partner').first()).toBeVisible();

  // Dish detail modal shows real data with cart and plan actions.
  await page.locator('article h3').first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Add to cart' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Add to meal plan' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();

  // Category shortcut navigates to the catalog with the preset applied.
  await page.goto('/#/home');
  await expect(page.getByRole('heading', { name: 'Restaurants to explore' })).toBeVisible({ timeout: 20000 });
  await page.getByRole('button', { name: 'South Indian', exact: true }).click();
  await expect(page).toHaveURL(/#\/catalog/);
  await expect(page.locator('article').first()).toBeVisible({ timeout: 20000 });
});

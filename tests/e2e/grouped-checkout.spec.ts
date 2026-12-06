import { expect, test } from '@playwright/test';
import {
  addFirstResultToCart,
  ensureMethodAndMandate,
  fillContactAndAddress,
  gotoCheckout,
  placeStandardOrder,
  setupStudent,
} from './helpers';

// Grouped multi-restaurant checkout: one cart, one review, one combined payment,
// restaurant-specific child orders, grouped confirmation, independent tracking.
test('grouped checkout: three restaurants confirm together and track separately', async ({ page }) => {
  await setupStudent(page, 'e2egroup');
  const dosa = await addFirstResultToCart(page, 'Plain Dosa');
  const rajma = await addFirstResultToCart(page, 'Rajma Chawal');
  const jamun = await addFirstResultToCart(page, 'Gulab Jamun');

  await gotoCheckout(page);
  // Cart review groups every restaurant with its own lines.
  const groups = page.locator('section[aria-label]');
  await expect(groups).toHaveCount(3, { timeout: 15000 });
  for (const name of [dosa, rajma, jamun]) {
    await expect(page.getByText(name.split('\n')[0]).first()).toBeVisible();
  }

  // Fulfillment: STANDARD direct mode needs no slot selection.
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('radio', { name: /Simulated delivery/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();

  await fillContactAndAddress(page);
  await page.getByRole('button', { name: 'Continue' }).click();

  await ensureMethodAndMandate(page);
  await page.getByRole('button', { name: 'Place demo order' }).click();
  await page.waitForURL(/#\/success\/group:/, { timeout: 30000 });

  // One grouped confirmation covering all three child orders.
  await expect(page.getByRole('heading', { name: 'Order placed successfully!' })).toBeVisible({ timeout: 15000 });
  await expect(page.getByText('3 restaurant orders confirmed')).toBeVisible();
  const viewButtons = page.getByRole('button', { name: 'View order' });
  await expect(viewButtons).toHaveCount(3);

  // Each child order opens its own tracking page with its own restaurant map.
  const subtitle = page.locator('h1 + p').first();
  await viewButtons.first().click();
  await page.waitForURL(/#\/track\//, { timeout: 15000 });
  const map1 = page.getByRole('application', { name: 'Delivery tracking map' });
  await expect(map1).toBeVisible({ timeout: 30000 });
  await expect(map1.locator('.leaflet-marker-icon')).toHaveCount(3, { timeout: 30000 });
  const firstRestaurant = ((await subtitle.textContent()) || '').split('·')[0].trim();
  expect(firstRestaurant.length).toBeGreaterThan(0);
  await page.goBack();
  await page.waitForURL(/#\/success\/group:/, { timeout: 15000 });
  await viewButtons.nth(1).click();
  await page.waitForURL(/#\/track\//, { timeout: 15000 });
  const map2 = page.getByRole('application', { name: 'Delivery tracking map' });
  await expect(map2).toBeVisible({ timeout: 30000 });
  await expect(map2.locator('.leaflet-marker-icon')).toHaveCount(3, { timeout: 30000 });
  const secondRestaurant = ((await subtitle.textContent()) || '').split('·')[0].trim();
  expect(secondRestaurant.length).toBeGreaterThan(0);
  expect(secondRestaurant).not.toBe(firstRestaurant);
});

// Direct single-restaurant checkout: a plain coffee order must not be rejected
// by meal-plan/campus-slot compatibility rules (HTTP 422 regression).
test('direct checkout: filter coffee places without slot validation errors', async ({ page }) => {
  await setupStudent(page, 'e2ecoffee');
  const url = await placeStandardOrder(page, 'Filter Coffee');
  expect(url).toMatch(/#\/success\/(?!group:)/);
  await expect(page.getByRole('heading', { name: 'Order placed successfully!' })).toBeVisible({ timeout: 15000 });
  await expect(page.getByText(/MOCK-ORD-/).first()).toBeVisible({ timeout: 15000 });
});

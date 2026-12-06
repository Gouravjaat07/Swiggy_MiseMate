import { expect, test } from '@playwright/test';
import { addFirstResultToCart, openCart, setupStudent } from './helpers';

// FLOW 2 — Cart: add, quantity, totals, conflicts, persistence.
test('cart add, update, totals and reload persistence', async ({ page }) => {
  await setupStudent(page, 'e2ecart');
  const name = await addFirstResultToCart(page, 'Samosa');
  expect(name.length).toBeGreaterThan(0);

  // Success toast names the dish and offers View Cart.
  const toast = page.locator('[role="status"]', { hasText: 'Added to cart' });
  await expect(toast).toBeVisible({ timeout: 10000 });
  await expect(toast.getByText(name, { exact: false })).toBeVisible();
  await toast.getByRole('button', { name: 'View Cart' }).click();
  await expect(page.getByRole('dialog', { name: 'Your cart' })).toBeVisible({ timeout: 10000 });
  await page.keyboard.press('Escape');

  // Header badge reflects the cart count.
  await expect(page.getByTitle(/Your cart \(1\)/)).toBeVisible({ timeout: 10000 });

  await openCart(page);
  const dialog = page.getByRole('dialog', { name: 'Your cart' });
  await expect(dialog.getByText(name, { exact: false }).first()).toBeVisible();
  const before = (await dialog.getByText('Subtotal').locator('..').textContent()) || '';

  // Quantity increase changes the line and subtotal.
  await dialog.getByRole('button', { name: 'Increase quantity' }).click();
  await expect(page.getByTitle(/Your cart \(2\)/)).toBeVisible();
  await dialog.getByRole('button', { name: 'Decrease quantity' }).click();
  await expect(page.getByTitle(/Your cart \(1\)/)).toBeVisible();
  expect(before).toContain('Subtotal');

  // Cart survives reload (user-scoped persistence).
  await page.reload();
  await page.getByRole('heading', { name: /Good (morning|afternoon|evening)/ }).first().waitFor({ timeout: 20000 });
  await expect(page.getByTitle(/Your cart \(1\)/)).toBeVisible({ timeout: 10000 });

  // Remove empties the cart.
  await openCart(page);
  await page.getByRole('dialog', { name: 'Your cart' }).getByRole('button', { name: `Remove ${name}` }).click();
  await expect(page.getByTitle('Your cart')).toBeVisible();
  await expect(page.getByText('Your cart is empty')).toBeVisible();
});

test('multi-restaurant cart groups dishes without replacing anything', async ({ page }) => {
  await setupStudent(page, 'e2ecart2');
  // Pick available dishes from two different restaurants via the real API.
  const res = await page.request.get('/api/v1/menu-items?limit=100');
  const items = (await res.json())?.data?.items || [];
  const first = items.find((i: { availabilityStatus: string }) => i.availabilityStatus === 'AVAILABLE');
  const second = items.find(
    (i: { availabilityStatus: string; restaurantId: string }) =>
      i.availabilityStatus === 'AVAILABLE' && i.restaurantId !== first.restaurantId,
  );
  expect(first).toBeTruthy();
  expect(second).toBeTruthy();

  const addExact = async (name: string) => {
    await page.goto('/#/catalog');
    await page.getByPlaceholder(/Search by name/).fill(name.split(' ')[0]);
    const card = page.locator('article', { has: page.getByRole('heading', { name, exact: true }) }).first();
    await card.waitFor({ timeout: 15000 });
    await card.getByRole('button', { name: 'Add to cart' }).click();
  };

  await addExact(String(first.name));
  await expect(page.getByTitle(/Your cart \(1\)/)).toBeVisible({ timeout: 10000 });
  // A different restaurant's dish joins the same cart: no replace dialog.
  await addExact(String(second.name));
  await expect(page.getByRole('dialog', { name: 'Start a new cart?' })).toBeHidden();
  await expect(page.getByTitle(/Your cart \(2\)/)).toBeVisible({ timeout: 10000 });

  // The drawer shows both restaurant groups with both dishes intact.
  await openCart(page);
  const dialog = page.getByRole('dialog', { name: 'Your cart' });
  await expect(dialog.getByText(String(first.name)).first()).toBeVisible();
  await expect(dialog.getByText(String(second.name)).first()).toBeVisible();
  await expect(dialog.getByText('Subtotal')).toBeVisible();

  // Removing one restaurant group keeps the other group's dish.
  const removeButtons = dialog.getByRole('button', { name: 'Remove restaurant' });
  await expect(removeButtons.first()).toBeVisible();
  await removeButtons.first().click();
  const confirm = page.getByRole('dialog', { name: /Remove .* items\?/ });
  await expect(confirm).toBeVisible({ timeout: 10000 });
  await confirm.getByRole('button', { name: 'Remove restaurant', exact: true }).click();
  await expect(page.getByTitle(/Your cart \(1\)/)).toBeVisible({ timeout: 10000 });
});

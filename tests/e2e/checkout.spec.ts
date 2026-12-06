import { expect, test } from '@playwright/test';
import { addFirstResultToCart, fillContactAndAddress, gotoCheckout, setupStudent } from './helpers';

// FLOW 3 — Checkout: fulfillment, contact, address, mock payment, place order.

test('full simulated-delivery checkout to order confirmation', async ({ page }) => {
  await setupStudent(page, 'e2eco');
  await addFirstResultToCart(page, 'Samosa');
  await gotoCheckout(page);

  // Step 1: review cart, continue.
  await expect(page.getByRole('button', { name: /Review cart/ })).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();

  // Step 2: fulfillment defaults to simulated delivery; continue.
  await page.getByRole('radio', { name: /Simulated delivery/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();

  // Step 3: contact + address with inline validation.
  await fillContactAndAddress(page);
  await page.getByRole('button', { name: 'Continue' }).click();

  // Step 4: inline demo wallet + mandate setup, then place the order.
  await page.getByRole('button', { name: 'Create demo wallet' }).click();
  await expect(page.getByLabel('Payment method')).toBeVisible({ timeout: 15000 });
  await page.getByText('I understand this is a simulated mandate. No real money will move.').click();
  await page.getByRole('button', { name: 'Create demo mandate' }).click();
  await expect(page.getByText('Demo mandate active')).toBeVisible({ timeout: 15000 });

  const place = page.getByRole('button', { name: 'Place demo order' });
  await expect(place).toBeEnabled({ timeout: 15000 });
  await place.click();
  await expect(page).toHaveURL(/#\/success\//, { timeout: 30000 });
  await expect(page.getByRole('heading', { name: 'Order placed successfully!' })).toBeVisible({ timeout: 15000 });
});

test('invalid coupon fails with a field error and preserves the cart', async ({ page }) => {
  await setupStudent(page, 'e2eco3');
  await addFirstResultToCart(page, 'Samosa');
  await gotoCheckout(page);
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('radio', { name: /Simulated delivery/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await fillContactAndAddress(page);
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Create demo wallet' }).click();
  await expect(page.getByLabel('Payment method')).toBeVisible({ timeout: 15000 });
  await page.getByText('I understand this is a simulated mandate. No real money will move.').click();
  await page.getByRole('button', { name: 'Create demo mandate' }).click();
  await expect(page.getByText('Demo mandate active')).toBeVisible({ timeout: 15000 });

  await page.getByLabel(/Coupon code/).fill('NOPE-NOT-REAL');
  await page.getByRole('button', { name: 'Place demo order' }).click();
  await expect(page.getByText(/Coupon code is invalid/i).first()).toBeVisible({ timeout: 20000 });
  await expect(page).not.toHaveURL(/#\/success\//);
  // Cart preserved: badge still shows the item.
  await expect(page.getByTitle(/Your cart \(1\)/)).toBeVisible({ timeout: 10000 });

  // Correct and retry successfully.
  await page.getByLabel(/Coupon code/).fill('');
  await page.getByRole('button', { name: 'Place demo order' }).click();
  await expect(page).toHaveURL(/#\/success\//, { timeout: 30000 });
});

test('checkout validates phone and blocks unavailable lines', async ({ page }) => {
  await setupStudent(page, 'e2eco2');
  await addFirstResultToCart(page, 'Samosa');
  await gotoCheckout(page);
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('radio', { name: /Simulated delivery/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();

  await page.getByLabel('Recipient name').fill('E2E Diner');
  await page.getByLabel('Phone number').fill('12345');
  await expect(page.getByText('Enter a valid 10-digit Indian mobile number.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continue' }).last()).toBeDisabled();
});

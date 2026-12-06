import { expect, test } from '@playwright/test';
import { orderIdFromSuccessUrl, placeStandardOrder, setupStudent } from './helpers';

// FLOW 6 — Cancellation and simulated refund.
test('eligible order cancels with confirmation and shows simulated refund', async ({ page }) => {
  await setupStudent(page, 'e2ecancel');
  const successUrl = await placeStandardOrder(page, 'Samosa');
  const orderId = orderIdFromSuccessUrl(successUrl);

  await page.goto(`/#/track/${orderId}`);
  await expect(page.getByRole('heading', { name: /Order MOCK-ORD-/ })).toBeVisible({ timeout: 20000 });

  await page.getByRole('button', { name: 'Cancel order' }).click();
  const confirm = page.getByRole('dialog', { name: /Cancel this order/ });
  await expect(confirm).toBeVisible();
  await expect(confirm.getByText(/simulated refund/)).toBeVisible();
  await confirm.getByRole('button', { name: 'Yes, cancel order' }).click();

  // Server-confirmed cancelled state.
  await expect(page.getByText('CANCELLED').first()).toBeVisible({ timeout: 20000 });

  // Cancel action is gone once the order is terminal; no double-cancel.
  await expect(page.getByRole('button', { name: 'Cancel order' })).toBeHidden({ timeout: 10000 });
});

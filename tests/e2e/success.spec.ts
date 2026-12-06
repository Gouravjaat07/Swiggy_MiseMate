import { expect, test } from '@playwright/test';
import { placeStandardOrder, setupStudent } from './helpers';

// FLOW 4 — Success screen: confirmed data, demo labels, chime controls.
test('success screen shows persisted order with sound controls', async ({ page }) => {
  await setupStudent(page, 'e2esuccess');
  await placeStandardOrder(page, 'Samosa');

  await expect(page.getByRole('heading', { name: 'Order placed successfully!' })).toBeVisible({ timeout: 15000 });
  await expect(page.getByText('MOCK-ORD-').first()).toBeVisible();
  await expect(page.getByText(/DEMO MODE/).first()).toBeVisible();

  // Chime either plays on the placing gesture or offers an explicit fallback.
  const fallback = page.getByRole('button', { name: 'Play confirmation sound' });
  const fallbackVisible = await fallback.isVisible({ timeout: 5000 }).catch(() => false);
  if (fallbackVisible) {
    await fallback.click();
  }

  // Mute preference persists across reload.
  const mute = page.getByRole('button', { name: 'Toggle confirmation sound' });
  await mute.click();
  await expect(mute).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Order placed successfully!' })).toBeVisible({ timeout: 15000 });
  await expect(page.getByRole('button', { name: 'Toggle confirmation sound' })).toHaveAttribute('aria-pressed', 'true');

  // View order navigates to tracking for the same order id.
  await page.getByRole('button', { name: 'View order' }).click();
  await expect(page).toHaveURL(/#\/track\//, { timeout: 15000 });
});

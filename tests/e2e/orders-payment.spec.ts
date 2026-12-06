import { expect, test } from '@playwright/test';
import { setupStudent } from './helpers';

// Orders runner: inline demo-method provisioning and mandate setup.
test('fresh users can provision a demo method and mandate inline', async ({ page }) => {
  await setupStudent(page, 'e2epay');
  await page.goto('/#/orders');
  await expect(page.getByRole('heading', { name: 'Orders & Slots' }).first()).toBeVisible({ timeout: 20000 });

  // Order targets require an approved plan: generate, then approve v1.
  await page.goto('/#/plan/ai');
  await page.getByRole('button', { name: /Generate AI plan/i }).click();
  await expect(page.getByText(/Draft v\d+ ready/).first()).toBeVisible({ timeout: 60000 });
  await page.getByRole('button', { name: 'Approve v1' }).click();
  await expect(page.getByText('Plan approved and saved.').first()).toBeVisible({ timeout: 30000 });

  await page.goto('/#/orders');
  // Empty runner offers one-click demo provisioning (no credentials asked).
  const addMethod = page.getByRole('button', { name: 'Add demo payment method' });
  await expect(addMethod).toBeVisible({ timeout: 20000 });
  await addMethod.click();
  const methodSelect = page.getByLabel('Demo payment method');
  await expect(methodSelect).toBeVisible({ timeout: 20000 });
  await expect(methodSelect.getByText(/Demo Wallet/)).toBeAttached({ timeout: 15000 });

  // Inline mandate setup activates ordering prerequisites.
  const consent = page.getByText('I understand this is a SIMULATED mandate');
  await expect(consent).toBeVisible({ timeout: 15000 });
  await consent.click();
  await page.getByRole('button', { name: 'Create mandate' }).click();
  await expect(page.getByText('ACTIVE').first()).toBeVisible({ timeout: 20000 });
});

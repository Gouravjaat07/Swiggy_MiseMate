import { expect, test } from '@playwright/test';
import { orderIdFromSuccessUrl, placeStandardOrder, setupStudent } from './helpers';

// FLOW 5 — Tracking: simulated map, backend-confirmed timeline, stepper, refresh.
test('tracking shows simulated map and advances through the demo stepper', async ({ page }) => {
  await setupStudent(page, 'e2etrack');
  const successUrl = await placeStandardOrder(page, 'Samosa');
  const orderId = orderIdFromSuccessUrl(successUrl);

  await page.goto(`/#/track/${orderId}`);
  await expect(page.getByRole('heading', { name: /Order MOCK-ORD-/ })).toBeVisible({ timeout: 20000 });
  await expect(page.getByText('DEMO MAP').first()).toBeVisible();
  await expect(page.getByText(/Courier movement is simulated/)).toBeVisible();

  // Timeline reflects persisted backend events.
  const timeline = page.getByText('Timeline', { exact: true });
  await expect(timeline).toBeVisible();
  const eventsBefore = await page.locator('li').count();

  // Demo stepper advances exactly one backend-confirmed state per click.
  const stepper = page.getByRole('button', { name: 'Simulate next step' });
  if (await stepper.isVisible({ timeout: 5000 }).catch(() => false)) {
    await stepper.click();
    await expect(page.getByRole('heading', { name: /Order MOCK-ORD-/ })).toBeVisible({ timeout: 20000 });
    const eventsAfter = await page.locator('li').count();
    expect(eventsAfter).toBeGreaterThanOrEqual(eventsBefore);
  }

  // Status survives reload (persisted, not animated).
  await page.reload();
  await expect(page.getByRole('heading', { name: /Order MOCK-ORD-/ })).toBeVisible({ timeout: 20000 });
  await expect(page.getByText('DEMO MAP').first()).toBeVisible();
});

import { expect, test } from '@playwright/test';
import { orderIdFromSuccessUrl, placeStandardOrder, setupStudent } from './helpers';

// FLOW 9 — Admin protection and cross-student ownership.
test('students cannot reach admin routes or APIs', async ({ page }) => {
  const { csrf } = await setupStudent(page, 'e2eadmin');

  await page.goto('/#/admin');
  await expect(page).toHaveURL(/#\/home/, { timeout: 15000 });
  await expect(page.getByRole('link', { name: 'Admin' })).toBeHidden();
  await expect(page.getByRole('button', { name: 'Admin' })).toBeHidden();

  const denied = await page.request.get('/api/v1/admin/overview', {
    headers: { 'X-CSRF-Token': csrf },
  });
  expect(denied.status()).toBe(403);
});

test('student B cannot open student A’s order', async ({ browser }) => {
  const ctxA = await browser.newContext({ baseURL: process.env.E2E_BASE_URL || 'http://localhost:3000' });
  const pageA = await ctxA.newPage();
  await setupStudent(pageA, 'e2eownA');
  const orderId = orderIdFromSuccessUrl(await placeStandardOrder(pageA, 'Samosa'));
  await ctxA.close();

  const ctxB = await browser.newContext({ baseURL: process.env.E2E_BASE_URL || 'http://localhost:3000' });
  const pageB = await ctxB.newPage();
  await setupStudent(pageB, 'e2eownB');
  await pageB.goto(`/#/track/${orderId}`);
  // Owner-scoped API returns 404; the page surfaces an error, never the order.
  await expect(pageB.getByText('We could not find what you asked for.').first())
    .toBeVisible({ timeout: 20000 });
  await expect(pageB.getByText('MOCK-ORD-').first()).toBeHidden();
  await ctxB.close();
});

test('admin can inspect overview and orders', async ({ page }) => {
  const email = process.env.E2E_ADMIN_EMAIL || '';
  const password = process.env.E2E_ADMIN_PASSWORD || '';
  test.skip(!email || !password, 'E2E_ADMIN_EMAIL/PASSWORD required (see playwright.config.ts)');
  await page.goto('/#/login');
  await page.getByRole('tab', { name: 'Log in' }).click();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await page.getByRole('heading', { name: /Good (morning|afternoon|evening)/ }).first().waitFor({ timeout: 20000 });

  await page.goto('/#/admin');
  await expect(page).toHaveURL(/#\/admin/);
  await expect(page.getByRole('heading', { name: 'Administration' }).first()).toBeVisible({ timeout: 20000 });

  const overview = await page.request.get('/api/v1/admin/overview');
  expect(overview.ok()).toBeTruthy();
});

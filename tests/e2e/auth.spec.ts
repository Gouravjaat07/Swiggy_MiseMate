import { expect, test } from '@playwright/test';
import { E2E_PASSWORD, uniqueEmail } from './helpers';

// Foundation: UI registration, login, session restore, logout.
test.describe.configure({ mode: 'serial' });

test('register through the UI, restore session after reload, then log out', async ({ page }) => {
  const email = uniqueEmail('e2eauth');
  await page.goto('/#/register');

  await page.getByRole('tab', { name: 'Register' }).click();
  await page.getByLabel('Display name').fill('E2E Student');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(E2E_PASSWORD);
  await page.getByText('I confirm I am 18 or older').click();
  await page.getByRole('button', { name: 'Create account' }).click();

  // Brand-new accounts land on onboarding; continue to the dashboard.
  await page.getByRole('button', { name: 'Continue later' }).click();
  await expect(page).toHaveURL(/#\/home/);
  await expect(page.getByRole('heading', { name: /Good (morning|afternoon|evening)/ }).first()).toBeVisible();

  // Session survives a full reload.
  await page.reload();
  await expect(page.getByRole('heading', { name: /Good (morning|afternoon|evening)/ }).first()).toBeVisible({ timeout: 20000 });

  // Log out through the profile menu; auth screen returns.
  await page.getByTitle('E2E Student').click();
  await page.getByRole('menuitem', { name: 'Log out' }).click();
  await expect(page.getByRole('tab', { name: 'Log in' })).toBeVisible({ timeout: 15000 });

  // Protected data is no longer reachable after logout.
  await page.goto('/#/orders');
  await expect(page.getByRole('tab', { name: 'Log in' })).toBeVisible({ timeout: 15000 });
});

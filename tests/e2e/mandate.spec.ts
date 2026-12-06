import { expect, test } from '@playwright/test';
import { addFirstResultToCart, fillContactAndAddress, gotoCheckout, setupStudent } from './helpers';

// Mandate lifecycle in checkout: create once, reuse everywhere, safe switching.
test('first mandate creation then reuse across navigation and refresh', async ({ page }) => {
  await setupStudent(page, 'e2emand');
  await addFirstResultToCart(page, 'Samosa');
  await gotoCheckout(page);
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('radio', { name: /Simulated delivery/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Recipient name').fill('E2E Diner');
  await page.getByLabel('Phone number').fill('9876543210');
  await page.getByLabel('House / hostel / block').fill('H-4');
  await page.getByLabel('Street / campus area').fill('Campus Road');
  await page.getByLabel('Locality').fill('North Campus');
  await page.getByLabel('City').fill('Pune');
  await page.getByLabel('State').fill('MH');
  await page.getByLabel('Postal code').fill('411001');
  await page.getByRole('button', { name: 'Continue' }).click();

  // No mandate yet: consent + create.
  await page.getByText('I understand this is a simulated mandate. No real money will move.').click();
  await page.getByRole('button', { name: 'Create demo mandate' }).click();
  await expect(page.getByText('Demo mandate active')).toBeVisible({ timeout: 20000 });
  await expect(page.getByRole('button', { name: 'Create demo mandate' })).toBeHidden();

  // Return + refresh reuse the same mandate; never ask to create again.
  await page.goto('/#/home');
  await page.goto('/#/checkout');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('radio', { name: /Simulated delivery/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await fillContactAndAddress(page);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('Demo mandate active')).toBeVisible({ timeout: 20000 });
  await page.reload();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Phone number').fill('9876543210');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('Demo mandate active')).toBeVisible({ timeout: 20000 });
});

test('second method explains the existing mandate and switches explicitly', async ({ page }) => {
  const { csrf } = await setupStudent(page, 'e2emand2');
  // Seed: one method + active mandate via API, second method for switching.
  const headers = { 'X-CSRF-Token': csrf };
  const m1 = await (await page.request.post('/api/v1/payments/methods', { headers, data: { methodType: 'DEMO_WALLET', nickname: 'First Wallet' } })).json();
  await page.request.post('/api/v1/payments/methods', { headers, data: { methodType: 'DEMO_UPI', nickname: 'Second UPI' } });
  await page.request.post('/api/v1/payments/mandates', {
    headers,
    data: {
      paymentMethodId: m1.data.item._id, dailyCapPaise: 100000, weeklyCapPaise: 500000,
      monthlyCapPaise: 1500000, perOrderCapPaise: 50000,
      consentVersion: 'mandate-demo-v1', consentConfirmed: true,
    },
  });

  await addFirstResultToCart(page, 'Samosa');
  await gotoCheckout(page);
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await fillContactAndAddress(page);
  await page.getByRole('button', { name: 'Continue' }).click();

  // Switch to the method WITHOUT the mandate: explained, no doomed Create.
  await page.getByLabel('Payment method').selectOption({ label: 'Second UPI · DEMO_UPI' });
  await expect(page.getByText('Mandate belongs to another method')).toBeVisible({ timeout: 15000 });
  await expect(page.getByRole('button', { name: 'Create demo mandate' })).toBeHidden();

  // Explicit revoke-and-switch with confirmation.
  await page.getByRole('button', { name: 'Revoke and switch' }).click();
  const dialog = page.getByRole('dialog', { name: 'Revoke this mandate?' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Yes, revoke it' }).click();
  await expect(page.getByRole('button', { name: 'Create demo mandate' })).toBeVisible({ timeout: 20000 });
});

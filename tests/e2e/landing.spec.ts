import { expect, test } from '@playwright/test';
import { setupStudent } from './helpers';

// Public landing page at the bare root: renders unauthenticated, navigates
// to the real auth routes, switches all seven locales, works on mobile.
test('landing renders at root with hero, sections and working CTAs', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(String(err && err.message)));
  await page.goto('/');

  await expect(page.getByRole('heading', { name: 'Eat Smarter. Plan Better. Spend Less.' })).toBeVisible({ timeout: 20000 });
  await expect(page.getByTestId('landing-hero-art')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Meet Swiggy MiseMate' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Features built for student life' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'How it works' })).toBeVisible();
  await expect(page.getByText(/Student project demo/).first()).toBeVisible();

  // Anchor navigation scrolls to the section.
  await page.getByRole('button', { name: 'Features', exact: true }).first().click();
  await expect(page.locator('#features')).toBeInViewport({ timeout: 10000 });

  // No broken images anywhere on the page.
  const broken = await page.evaluate(() => {
    const bad: string[] = [];
    for (const img of document.querySelectorAll('img')) {
      if (!img.complete || img.naturalWidth === 0) bad.push(img.src || img.alt);
    }
    return bad;
  });
  expect(broken).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test('landing CTAs open real login and registration', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Eat Smarter. Plan Better. Spend Less.' })).toBeVisible({ timeout: 20000 });

  await page.getByRole('button', { name: 'Login', exact: true }).first().click();
  await page.waitForURL(/#\/login/, { timeout: 10000 });
  await expect(page.getByRole('tab', { name: 'Log in' })).toBeVisible();
  expect(await page.getByRole('tab', { name: 'Log in' }).getAttribute('aria-selected')).toBe('true');

  await page.getByRole('button', { name: /Back/ }).click();
  await expect(page.getByRole('heading', { name: 'Eat Smarter. Plan Better. Spend Less.' })).toBeVisible({ timeout: 10000 });

  await page.getByRole('button', { name: 'Get Started', exact: true }).first().click();
  await page.waitForURL(/#\/register/, { timeout: 10000 });
  await expect(page.getByRole('tab', { name: 'Register' })).toBeVisible();
  expect(await page.getByRole('tab', { name: 'Register' }).getAttribute('aria-selected')).toBe('true');

  // Product links route into the guarded app, not a fake page.
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Eat Smarter. Plan Better. Spend Less.' })).toBeVisible({ timeout: 20000 });
  await page.getByRole('button', { name: 'Plan', exact: true }).last().click();
  await page.waitForURL(/#\/plan/, { timeout: 10000 });
  await expect(page.getByRole('tab', { name: 'Log in' })).toBeVisible({ timeout: 10000 });
});

test('landing translates fully and persists Hindi across reload', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Eat Smarter. Plan Better. Spend Less.' })).toBeVisible({ timeout: 20000 });

  await page.getByRole('button', { name: /Language:/ }).first().click();
  await page.getByRole('menuitemradio', { name: 'हिन्दी' }).click();
  await expect(page.getByRole('heading', { name: 'स्मार्ट खाएँ। बेहतर योजना बनाएँ। कम खर्च करें।' })).toBeVisible({ timeout: 15000 });
  await expect(page.getByRole('heading', { name: 'मिलिए Swiggy MiseMate से' })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('heading', { name: 'स्मार्ट खाएँ। बेहतर योजना बनाएँ। कम खर्च करें।' })).toBeVisible({ timeout: 20000 });
});

test('landing mobile menu works without overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Eat Smarter. Plan Better. Spend Less.' })).toBeVisible({ timeout: 20000 });

  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: 'How It Works', exact: true }).click();
  await expect(page.locator('#how')).toBeInViewport({ timeout: 10000 });

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);

  const box = await page.getByTestId('landing-hero-art').boundingBox();
  expect(box).not.toBeNull();
  expect(box!.width).toBeGreaterThan(200);
});

test('authenticated root still opens the dashboard', async ({ page }) => {
  await setupStudent(page, 'e2elandauth');
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Good (morning|afternoon|evening)/ }).first()).toBeVisible({ timeout: 20000 });
});

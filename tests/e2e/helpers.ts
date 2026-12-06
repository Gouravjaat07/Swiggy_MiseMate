import type { Page } from '@playwright/test';

export const E2E_PASSWORD = 'Str0ng!Pass-E2E';

export function uniqueEmail(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6)}@example.com`;
}

async function firstCampusId(page: Page): Promise<string> {
  const res = await page.request.get('/api/v1/campuses');
  if (!res.ok()) throw new Error(`campus list failed: ${res.status()}`);
  const body = await res.json();
  const items = body?.data?.items || [];
  if (items.length === 0) throw new Error('no campuses: run npm run seed:demo first');
  return String(items[0]._id);
}

/** Register through the real API and return a CSRF token; session cookies land in the page context. */
export async function apiRegister(page: Page, email: string, displayName: string): Promise<{ csrf: string }> {
  const campusId = await firstCampusId(page);
  const reg = await page.request.post('/api/v1/auth/register', {
    data: { email, password: E2E_PASSWORD, displayName, campusId, adultConfirmed: true },
  });
  if (!reg.ok()) throw new Error(`register failed: ${reg.status()} ${await reg.text()}`);
  const login = await page.request.post('/api/v1/auth/login', {
    data: { email, password: E2E_PASSWORD },
  });
  if (!login.ok()) throw new Error(`login failed: ${login.status()} ${await login.text()}`);
  const body = await login.json();
  return { csrf: String(body?.data?.csrfToken || '') };
}

export async function apiSetupStudent(page: Page, email: string, displayName: string, csrf: string): Promise<void> {
  const headers = { 'X-CSRF-Token': csrf };
  const prefs = await page.request.put('/api/v1/users/me/preferences', {
    headers, data: { dietType: 'VEG', allergens: [] },
  });
  if (!prefs.ok()) throw new Error(`preferences failed: ${prefs.status()} ${await prefs.text()}`);
  const budget = await page.request.put('/api/v1/budget', {
    headers,
    data: { dailyPaise: 300000, weeklyPaise: 1000000, monthlyPaise: 3000000, perMealPaise: 50000 },
  });
  if (!budget.ok()) throw new Error(`budget failed: ${budget.status()} ${await budget.text()}`);
}

/** Full isolated student: unique email, registered, preferences + budget set, onboarding dismissed. */
export async function setupStudent(page: Page, prefix: string): Promise<{ email: string; csrf: string }> {
  const email = uniqueEmail(prefix);
  const { csrf } = await apiRegister(page, email, `${prefix} Student`);
  await apiSetupStudent(page, email, `${prefix} Student`, csrf);
  await page.goto('/#/home');
  await dismissOnboardingIfShown(page);
  return { email, csrf };
}

export async function dismissOnboardingIfShown(page: Page): Promise<void> {
  const later = page.getByRole('button', { name: 'Continue later' });
  try {
    if (await later.isVisible({ timeout: 5000 })) {
      await later.click();
    }
  } catch {
    /* already on home */
  }
  await page.getByRole('heading', { name: /Good (morning|afternoon|evening)/ }).first().waitFor({ timeout: 20000 });
}

export async function openCart(page: Page): Promise<void> {
  await page.getByTitle('Your cart').click();
  await page.getByRole('dialog', { name: 'Your cart' }).waitFor({ timeout: 10000 });
}

/** Add the first catalog result for a search term to the cart (stays on catalog). */
export async function addFirstResultToCart(page: Page, search: string): Promise<string> {
  await page.goto('/#/catalog');
  await page.getByPlaceholder(/Search by name/).fill(search);
  const firstCard = page.locator('article').first();
  await firstCard.waitFor({ timeout: 15000 });
  const name = (await firstCard.locator('h3').first().textContent())?.trim() || '';
  await firstCard.getByRole('button', { name: 'Add to cart' }).click();
  return name;
}

export async function gotoCheckout(page: Page): Promise<void> {
  await openCart(page);
  await page.getByRole('dialog', { name: 'Your cart' }).getByRole('button', { name: 'Proceed to checkout' }).click();
  await page.getByRole('heading', { name: 'Checkout' }).waitFor({ timeout: 15000 });
}

export async function fillContactAndAddress(page: Page): Promise<void> {
  await page.getByLabel('Recipient name').fill('E2E Diner');
  await page.getByLabel('Phone number').fill('9876543210');
  await page.getByLabel('House / hostel / block').fill('H-4, Hostel Block');
  await page.getByLabel('Street / campus area').fill('Campus Road');
  await page.getByLabel('Locality').fill('North Campus');
  await page.getByLabel('City').fill('Pune');
  await page.getByLabel('State').fill('MH');
  await page.getByLabel('Postal code').fill('411001');
}

export async function ensureMethodAndMandate(page: Page): Promise<void> {
  const createWallet = page.getByRole('button', { name: 'Create demo wallet' });
  if (await createWallet.isVisible({ timeout: 5000 }).catch(() => false)) {
    await createWallet.click();
    await page.getByLabel('Payment method').waitFor({ timeout: 15000 });
  }
  const consent = page.getByText('I understand this is a simulated mandate. No real money will move.');
  if (await consent.isVisible({ timeout: 5000 }).catch(() => false)) {
    await consent.click();
    await page.getByRole('button', { name: 'Create demo mandate' }).click();
    await page.getByText('Demo mandate active').waitFor({ timeout: 15000 });
  }
}

/** Complete UI checkout for one cart item; returns the success URL (contains the order id). */
export async function placeStandardOrder(page: Page, search: string): Promise<string> {
  await addFirstResultToCart(page, search);
  await gotoCheckout(page);
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('radio', { name: /Simulated delivery/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await fillContactAndAddress(page);
  await page.getByRole('button', { name: 'Continue' }).click();
  await ensureMethodAndMandate(page);
  const place = page.getByRole('button', { name: 'Place demo order' });
  await place.waitFor({ state: 'visible', timeout: 15000 });
  await place.click();
  await page.waitForURL(/#\/success\//, { timeout: 30000 });
  return page.url();
}

export function orderIdFromSuccessUrl(url: string): string {
  const m = url.match(/#\/success\/([^/?]+)/);
  if (!m) throw new Error(`no order id in ${url}`);
  return decodeURIComponent(m[1]);
}

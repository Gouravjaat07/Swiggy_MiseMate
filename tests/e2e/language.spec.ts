import { expect, test, type Page } from '@playwright/test';
import { setupStudent } from './helpers';

// Full-locale matrix: every registered language must translate the whole app.
// Expected strings are verbatim values from src/i18n/locales/<id>.json.
interface LocaleCase {
  id: string;
  native: string;
  lang: string;
  langLabel: string;
  greeting: RegExp;
  navHome: string;
  navPlan: string;
  navOrders: string;
  budgetCard: string;
  catalog: string;
  searchPh: string;
  badPrice: string;
  addToCart: string;
  addedTitle: string;
  cartTitle: string;
  cartClear: string;
  cartClearTitle: string;
  cancel: string;
  planManual: string;
  orders: string;
  checkout: string;
  nutrition: string;
  rewards: string;
  budget: string;
}

const EN_GREETING = /Good (morning|afternoon|evening)/;
const EN_CATALOG = 'Menu Catalog';

const LOCALES: LocaleCase[] = [
  {
    id: 'hi', native: 'हिन्दी', lang: 'hi-IN', langLabel: 'भाषा',
    greeting: /(सुप्रभात|नमस्कार|शुभ संध्या)/,
    navHome: 'होम', navPlan: 'प्लान', navOrders: 'ऑर्डर', budgetCard: 'बचा बजट',
    catalog: 'मेन्यू', searchPh: 'नाम या खाने की शैली से खोजें…', badPrice: 'सही अधिकतम दाम डालें, जैसे 150.',
    addToCart: 'कार्ट में डालें', addedTitle: 'कार्ट में डाला', cartTitle: 'आपका कार्ट',
    cartClear: 'साफ़ करें', cartClearTitle: 'कार्ट साफ़ करें?', cancel: 'रद्द करें',
    planManual: 'खुद का ड्राफ़्ट शुरू करें', orders: 'ऑर्डर और स्लॉट', checkout: 'चेकआउट',
    nutrition: 'पोषण और सेहत', rewards: 'रिवॉर्ड और कूपन', budget: 'बजट और भुगतान',
  },
  {
    id: 'mr', native: 'मराठी', lang: 'mr-IN', langLabel: 'भाषा',
    greeting: /(सुप्रभात|नमस्कार|शुभ संध्याकाळ)/,
    navHome: 'होम', navPlan: 'प्लॅन', navOrders: 'ऑर्डर', budgetCard: 'उरलेले बजेट',
    catalog: 'मेन्यू', searchPh: 'नावाने किंवा पाककृतीने शोधा…', badPrice: 'बरोबर जास्तीत जास्त किंमत टाका, उदा. 150.',
    addToCart: 'कार्टमध्ये टाका', addedTitle: 'कार्टमध्ये टाकले', cartTitle: 'तुमचे कार्ट',
    cartClear: 'साफ करा', cartClearTitle: 'कार्ट साफ करायचे?', cancel: 'रद्द करा',
    planManual: 'स्वतःचा ड्राफ्ट सुरू करा', orders: 'ऑर्डर आणि स्लॉट', checkout: 'चेकआउट',
    nutrition: 'पोषण आणि आरोग्य', rewards: 'रिवॉर्ड आणि कूपन', budget: 'बजेट आणि पेमेंट',
  },
  {
    id: 'hinglish', native: 'Hinglish', lang: 'hi-Latn-IN', langLabel: 'Language',
    greeting: /(Suprabhat|Namaste|Shubh sandhya)/,
    navHome: 'Ghar', navPlan: 'Meal Plan', navOrders: 'Orders', budgetCard: 'Bacha budget',
    catalog: 'Menu', searchPh: 'Naam ya cuisine se search karo…', badPrice: 'Sahi max keemat daalo, jaise 150.',
    addToCart: 'Cart mein daalo', addedTitle: 'Cart mein daala', cartTitle: 'Tumhara cart',
    cartClear: 'Saaf karo', cartClearTitle: 'Cart saaf karein?', cancel: 'Cancel',
    planManual: 'Khud ka draft shuru karo', orders: 'Orders aur Slots', checkout: 'Checkout',
    nutrition: 'Nutrition aur Wellness', rewards: 'Rewards aur Coupons', budget: 'Budget aur Payments',
  },
  {
    id: 'pa', native: 'ਪੰਜਾਬੀ', lang: 'pa-IN', langLabel: 'ਭਾਸ਼ਾ',
    greeting: /(ਸ਼ੁਭ ਸਵੇਰ|ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ|ਸ਼ੁਭ ਸ਼ਾਮ)/,
    navHome: 'ਮੁੱਖ ਪੰਨਾ', navPlan: 'ਯੋਜਨਾ', navOrders: 'ਆਰਡਰ', budgetCard: 'ਬਚਿਆ ਬਜਟ',
    catalog: 'ਮੈਨਿਊ', searchPh: 'ਨਾਮ ਜਾਂ ਪਕਵਾਨ ਨਾਲ ਲੱਭੋ…', badPrice: 'ਸਹੀ ਵੱਧ ਤੋਂ ਵੱਧ ਕੀਮਤ ਪਾਓ, ਜਿਵੇਂ 150.',
    addToCart: 'ਕਾਰਟ ਵਿੱਚ ਪਾਓ', addedTitle: 'ਕਾਰਟ ਵਿੱਚ ਪਾਇਆ', cartTitle: 'ਤੁਹਾਡੀ ਕਾਰਟ',
    cartClear: 'ਸਾਫ਼ ਕਰੋ', cartClearTitle: 'ਕਾਰਟ ਸਾਫ਼ ਕਰੀਏ?', cancel: 'ਰੱਦ ਕਰੋ',
    planManual: 'ਖ਼ੁਦ ਦਾ ਡਰਾਫ਼ਟ ਸ਼ੁਰੂ ਕਰੋ', orders: 'ਆਰਡਰ ਅਤੇ ਸਲਾਟ', checkout: 'ਚੈੱਕਆਉਟ',
    nutrition: 'ਪੋਸ਼ਣ ਅਤੇ ਸਿਹਤ', rewards: 'ਇਨਾਮ ਅਤੇ ਕੂਪਨ', budget: 'ਬਜਟ ਅਤੇ ਭੁਗਤਾਨ',
  },
  {
    id: 'bn', native: 'বাংলা', lang: 'bn-IN', langLabel: 'ভাষা',
    greeting: /(সুপ্রভাত|নমস্কার|শুভ সন্ধ্যা)/,
    navHome: 'হোম', navPlan: 'প্ল্যান', navOrders: 'অর্ডার', budgetCard: 'বাকি বাজেট',
    catalog: 'মেনু', searchPh: 'নাম বা রান্না দিয়ে খুঁজুন…', badPrice: 'সঠিক সর্বাধিক দাম দিন, যেমন 150.',
    addToCart: 'কার্টে দিন', addedTitle: 'কার্টে দেওয়া হল', cartTitle: 'আপনার কার্ট',
    cartClear: 'সাফ করুন', cartClearTitle: 'কার্ট সাফ করবেন?', cancel: 'বাতিল',
    planManual: 'নিজের ড্রাফট শুরু করুন', orders: 'অর্ডার ও স্লট', checkout: 'চেকআউট',
    nutrition: 'পুষ্টি ও সুস্থতা', rewards: 'রিওয়ার্ড ও কুপন', budget: 'বাজেট ও পেমেন্ট',
  },
  {
    id: 'ta', native: 'தமிழ்', lang: 'ta-IN', langLabel: 'மொழி',
    greeting: /(காலை வணக்கம்|வணக்கம்|மாலை வணக்கம்)/,
    navHome: 'முகப்பு', navPlan: 'திட்டம்', navOrders: 'ஆர்டர்கள்', budgetCard: 'மீதிப் பட்ஜெட்',
    catalog: 'பட்டி', searchPh: 'பெயர் அல்லது சமையலால் தேடு…', badPrice: 'சரியான அதிக விலையை இடு, எ.கா. 150.',
    addToCart: 'கூடையில் இடு', addedTitle: 'கூடையில் இடப்பட்டது', cartTitle: 'உங்கள் கூடை',
    cartClear: 'காலி செய்', cartClearTitle: 'கூடையைக் காலி செய்யவா?', cancel: 'ரத்து செய்',
    planManual: 'உங்கள் வரைவைத் தொடங்கு', orders: 'ஆர்டர்கள் மற்றும் நேரங்கள்', checkout: 'பணம் செலுத்தல்',
    nutrition: 'ஊட்டச்சத்து மற்றும் நலம்', rewards: 'வெகுமதிகள் மற்றும் கூப்பன்கள்', budget: 'பட்ஜெட் மற்றும் கட்டணம்',
  },
];

const ALL_NATIVES = ['English', ...LOCALES.map((l) => l.native)];

async function openLanguageMenu(page: Page, langLabel: string): Promise<void> {
  await page.getByRole('button', { name: new RegExp(`${langLabel}:`) }).first().click();
}

async function chooseLanguage(page: Page, langLabel: string, native: string): Promise<void> {
  await openLanguageMenu(page, langLabel);
  await page.getByRole('menuitemradio', { name: native }).click();
}

async function documentLang(page: Page): Promise<string> {
  return page.evaluate(() => document.documentElement.lang);
}

async function savedPreference(page: Page): Promise<string | null> {
  return page.evaluate(() => window.localStorage.getItem('misemate.language.preference'));
}

test('language dropdown lists all seven registered locales', async ({ page }) => {
  await setupStudent(page, 'langlist');
  await openLanguageMenu(page, 'Language');
  for (const native of ALL_NATIVES) {
    await expect(page.getByRole('menuitemradio', { name: native })).toBeVisible({ timeout: 10000 });
  }
  await page.keyboard.press('Escape');
});

for (const L of LOCALES) {
  test(`${L.id}: full app translates, persists, and returns to English`, async ({ page }) => {
    await setupStudent(page, `lang-${L.id}`);
    await expect(page.getByRole('heading', { name: EN_GREETING }).first())
      .toBeVisible({ timeout: 20000 });

    // Select the locale: Home translates completely (greeting, nav, cards).
    await chooseLanguage(page, 'Language', L.native);
    await expect(page.getByRole('heading', { name: L.greeting }).first())
      .toBeVisible({ timeout: 15000 });
    await expect(page.getByText(L.navHome, { exact: true }).first()).toBeVisible();
    await expect(page.getByText(L.navPlan, { exact: true }).first()).toBeVisible();
    await expect(page.getByText(L.navOrders, { exact: true }).first()).toBeVisible();
    await expect(page.getByText(L.budgetCard, { exact: true }).first()).toBeVisible();
    await expect(await documentLang(page)).toBe(L.lang);

    // Catalog: heading, search, and a localized validation message.
    await page.goto('/#/catalog');
    await expect(page.getByRole('heading', { name: L.catalog, exact: true }))
      .toBeVisible({ timeout: 15000 });
    await expect(page.getByPlaceholder(L.searchPh)).toBeVisible();
    await page.locator('input[inputmode="decimal"]').fill('abc');
    await expect(page.getByText(L.badPrice).first()).toBeVisible({ timeout: 10000 });
    await page.locator('input[inputmode="decimal"]').fill('');

    // Toast + dialog + confirm dialog, all localized.
    await page.getByPlaceholder(L.searchPh).fill('Rajma');
    const firstCard = page.locator('article').first();
    await firstCard.waitFor({ timeout: 15000 });
    await firstCard.getByRole('button', { name: L.addToCart }).click();
    await expect(page.getByRole('status').getByText(L.addedTitle, { exact: true })).toBeVisible({ timeout: 5000 });
    await page.getByTitle(L.cartTitle).click();
    const drawer = page.getByRole('dialog', { name: L.cartTitle });
    await expect(drawer).toBeVisible({ timeout: 10000 });
    await drawer.getByRole('button', { name: L.cartClear }).click();
    await expect(page.getByText(L.cartClearTitle)).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole('button', { name: L.cancel, exact: true }).first()).toBeVisible();
    await page.getByRole('button', { name: L.cancel, exact: true }).first().click();

    // Remaining pages keep the locale (navigation never restores English).
    await page.goto('/#/plan/manual');
    await expect(page.getByRole('button', { name: L.planManual })).toBeVisible({ timeout: 15000 });
    await page.goto('/#/orders');
    await expect(page.getByRole('heading', { name: L.orders, exact: true }).first())
      .toBeVisible({ timeout: 15000 });
    await page.goto('/#/checkout');
    await expect(page.getByRole('heading', { name: L.checkout, exact: true }).first())
      .toBeVisible({ timeout: 15000 });
    await page.goto('/#/nutrition');
    await expect(page.getByRole('heading', { name: L.nutrition, exact: true }).first())
      .toBeVisible({ timeout: 15000 });
    await page.goto('/#/rewards');
    await expect(page.getByRole('heading', { name: L.rewards, exact: true }).first())
      .toBeVisible({ timeout: 15000 });
    await page.goto('/#/budget');
    await expect(page.getByRole('heading', { name: L.budget, exact: true }).first())
      .toBeVisible({ timeout: 15000 });

    // Refresh preserves the locale.
    await page.reload();
    await expect(page.getByRole('heading', { name: L.budget, exact: true }).first())
      .toBeVisible({ timeout: 20000 });
    await expect(await documentLang(page)).toBe(L.lang);
    await expect(await savedPreference(page)).toBe(L.id);

    // Mobile viewport: no horizontal overflow from longer labels.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/home');
    await expect(page.getByRole('heading', { name: L.greeting }).first())
      .toBeVisible({ timeout: 15000 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
    await page.setViewportSize({ width: 1280, height: 800 });

    // Back to English: no stale translated strings remain.
    await page.goto('/#/home');
    await chooseLanguage(page, L.langLabel, 'English');
    await expect(page.getByRole('heading', { name: EN_GREETING }).first())
      .toBeVisible({ timeout: 15000 });
    await expect(await documentLang(page)).toBe('en-IN');
    await page.goto('/#/catalog');
    await expect(page.getByRole('heading', { name: EN_CATALOG, exact: true }))
      .toBeVisible({ timeout: 15000 });
    await expect(page.getByText(L.catalog, { exact: true })).toBeHidden({ timeout: 10000 });
  });
}

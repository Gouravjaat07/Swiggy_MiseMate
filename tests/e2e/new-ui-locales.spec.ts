import { expect, test, type Page } from '@playwright/test';
import { placeStandardOrder, setupStudent } from './helpers';

// New-UI localization spot checks: meal-time, grouped cart, tracking map and
// grouped checkout strings render in every registered locale. Expected strings
// are verbatim values from src/i18n/locales/<id>.json.
interface LocaleStrings {
  id: string;
  native: string;
  langLabel: string;
  searchPh: string;
  addToCart: string;
  cartTitle: string;
  removeRestaurant: string;
  changeTime: string;
  draftLabel: string;
  demoCourier: string;
}

const ENGLISH: LocaleStrings = {
  id: 'en', native: 'English', langLabel: 'Language',
  searchPh: 'Search by name', addToCart: 'Add to cart', cartTitle: 'Your cart',
  removeRestaurant: 'Remove restaurant', changeTime: 'Change time',
  draftLabel: 'Your meal plan', demoCourier: 'Demo delivery partner — simulated',
};

const LOCALES: LocaleStrings[] = [
  {
    id: 'hi', native: 'हिन्दी', langLabel: 'भाषा',
    searchPh: 'नाम या खाने की शैली से खोजें…', addToCart: 'कार्ट में डालें', cartTitle: 'आपका कार्ट',
    removeRestaurant: 'रेस्तराँ हटाएँ', changeTime: 'समय बदलें',
    draftLabel: 'आपका मील प्लान', demoCourier: 'डेमो डिलीवरी साथी — नकली',
  },
  {
    id: 'mr', native: 'मराठी', langLabel: 'भाषा',
    searchPh: 'नावाने किंवा पाककृतीने शोधा…', addToCart: 'कार्टमध्ये टाका', cartTitle: 'तुमचे कार्ट',
    removeRestaurant: 'रेस्टॉरंट काढा', changeTime: 'वेळ बदला',
    draftLabel: 'तुमचा जेवण प्लॅन', demoCourier: 'डेमो डिलिव्हरी भागीदार — बनावट',
  },
  {
    id: 'hinglish', native: 'Hinglish', langLabel: 'Language',
    searchPh: 'Naam ya cuisine se search karo…', addToCart: 'Cart mein daalo', cartTitle: 'Tumhara cart',
    removeRestaurant: 'Restaurant hatao', changeTime: 'Time badlo',
    draftLabel: 'Tumhara meal plan', demoCourier: 'Demo delivery partner — nakli',
  },
  {
    id: 'pa', native: 'ਪੰਜਾਬੀ', langLabel: 'ਭਾਸ਼ਾ',
    searchPh: 'ਨਾਮ ਜਾਂ ਪਕਵਾਨ ਨਾਲ ਲੱਭੋ…', addToCart: 'ਕਾਰਟ ਵਿੱਚ ਪਾਓ', cartTitle: 'ਤੁਹਾਡੀ ਕਾਰਟ',
    removeRestaurant: 'ਰੈਸਟੋਰੈਂਟ ਹਟਾਓ', changeTime: 'ਸਮਾਂ ਬਦਲੋ',
    draftLabel: 'ਤੁਹਾਡੀ ਖਾਣੇ ਦੀ ਯੋਜਨਾ', demoCourier: 'ਡੈਮੋ ਡਿਲਿਵਰੀ ਸਾਥੀ — ਨਕਲੀ',
  },
  {
    id: 'bn', native: 'বাংলা', langLabel: 'ভাষা',
    searchPh: 'নাম বা রান্না দিয়ে খুঁজুন…', addToCart: 'কার্টে দিন', cartTitle: 'আপনার কার্ট',
    removeRestaurant: 'রেস্তোরাঁ সরান', changeTime: 'সময় বদলান',
    draftLabel: 'আপনার মিল প্ল্যান', demoCourier: 'ডেমো ডেলিভারি সঙ্গী — নকল',
  },
  {
    id: 'ta', native: 'தமிழ்', langLabel: 'மொழி',
    searchPh: 'பெயர் அல்லது சமையலால் தேடு…', addToCart: 'கூடையில் இடு', cartTitle: 'உங்கள் கூடை',
    removeRestaurant: 'உணவகத்தை நீக்கு', changeTime: 'நேரத்தை மாற்று',
    draftLabel: 'உங்கள் உணவுத் திட்டம்', demoCourier: 'டெமோ டெலிவரி கூட்டாளி — போலி',
  },
];

async function checkNewUiStrings(page: Page, s: LocaleStrings, orderId: string): Promise<void> {
  // Meal plan: friendly draft label + per-slot time action.
  await page.goto('/#/plan/ai');
  await expect(page.getByText(s.draftLabel).first()).toBeVisible({ timeout: 30000 });
  await expect(page.getByRole('button', { name: s.changeTime }).first()).toBeVisible({ timeout: 15000 });

  // Tracking map: simulated courier is labelled in-locale.
  await page.goto(`/#/track/${orderId}`);
  await expect(page.getByText(s.demoCourier)).toBeVisible({ timeout: 30000 });

  // Grouped cart drawer: title + per-group remove action.
  await page.goto('/#/catalog');
  await page.getByPlaceholder(s.searchPh, { exact: false }).fill('Dosa');
  const firstCard = page.locator('article').first();
  await firstCard.waitFor({ timeout: 15000 });
  await firstCard.getByRole('button', { name: s.addToCart }).click();
  await page.getByTitle(new RegExp(`^${s.cartTitle}`)).click();
  const dialog = page.getByRole('dialog', { name: s.cartTitle });
  await expect(dialog).toBeVisible({ timeout: 10000 });
  await expect(dialog.getByRole('button', { name: s.removeRestaurant }).first()).toBeVisible();
  await page.keyboard.press('Escape');
}

test('new UI strings render in all seven locales', async ({ page }) => {
  await setupStudent(page, 'e2elocale');

  // English baseline data: one AI plan and one placed order (both persist).
  await page.goto('/#/plan/ai');
  await page.getByRole('button', { name: /Generate AI plan/i }).click();
  await expect(page.getByText('Your meal plan').first()).toBeVisible({ timeout: 60000 });
  const successUrl = await placeStandardOrder(page, 'Plain Dosa');
  const orderId = successUrl.split('#/success/')[1];
  expect(orderId).toBeTruthy();

  await checkNewUiStrings(page, ENGLISH, orderId);

  let currentLabel = 'Language';
  for (const locale of LOCALES) {
    await page.getByRole('button', { name: new RegExp(`${currentLabel}:`) }).first().click();
    await page.getByRole('menuitemradio', { name: locale.native }).click();
    currentLabel = locale.langLabel;
    await checkNewUiStrings(page, locale, orderId);
  }
});

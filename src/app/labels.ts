import type { TranslationKey } from '../i18n/types';

type T = (key: TranslationKey) => string;

/** Backend order/payment/mandate/batch/ticket status -> display label. Unknown values humanize. */
const STATUS_KEYS: Record<string, TranslationKey> = {
  CREATED: 'status.CREATED',
  VALIDATING: 'status.VALIDATING',
  VALIDATION_FAILED: 'status.VALIDATION_FAILED',
  ITEM_UNAVAILABLE: 'status.ITEM_UNAVAILABLE',
  RESTAURANT_UNAVAILABLE: 'status.RESTAURANT_UNAVAILABLE',
  PAYMENT_PENDING: 'status.PAYMENT_PENDING',
  PAYMENT_FAILED: 'status.PAYMENT_FAILED',
  SUBMISSION_UNKNOWN: 'status.SUBMISSION_UNKNOWN',
  CONFIRMED: 'status.CONFIRMED',
  PREPARING: 'status.PREPARING',
  READY: 'status.READY',
  PICKED_UP: 'status.PICKED_UP',
  DELIVERED: 'status.DELIVERED',
  CANCEL_REQUESTED: 'status.CANCEL_REQUESTED',
  CANCELLED: 'status.CANCELLED',
  INITIATED: 'status.INITIATED',
  PENDING: 'status.PENDING',
  SUCCEEDED: 'status.SUCCEEDED',
  FAILED: 'status.FAILED',
  PARTIALLY_REFUNDED: 'status.PARTIALLY_REFUNDED',
  REFUNDED: 'status.REFUNDED',
  ACTIVE: 'status.ACTIVE',
  SUSPENDED: 'status.SUSPENDED',
  REVOKED: 'status.REVOKED',
  EXPIRED: 'status.EXPIRED',
  CLOSING: 'status.CLOSING',
  LOCKED: 'status.LOCKED',
  AT_DROP_POINT: 'status.AT_DROP_POINT',
  COMPLETED: 'status.COMPLETED',
  PARTIAL: 'status.PARTIAL',
  OPEN: 'status.OPEN',
  IN_PROGRESS: 'status.IN_PROGRESS',
  WAITING_FOR_USER: 'status.WAITING_FOR_USER',
  RESOLVED: 'status.RESOLVED',
  CLOSED: 'status.CLOSED',
  USER: 'status.USER',
  ADMIN: 'status.ADMIN',
  SYSTEM: 'status.SYSTEM',
};

export function statusLabel(t: T, status: string): string {
  const key = STATUS_KEYS[status];
  if (key) return t(key);
  const words = status.replace(/_/g, ' ').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const METHOD_KEYS: Record<string, TranslationKey> = {
  DEMO_WALLET: 'pay.methodDemoWallet',
  DEMO_UPI: 'pay.methodDemoUpi',
};

export function methodTypeLabel(t: T, methodType: string): string {
  const key = METHOD_KEYS[methodType];
  return key ? t(key) : methodType;
}

const DIET_KEYS: Record<string, TranslationKey> = {
  VEG: 'diet.veg',
  VEGAN: 'diet.vegan',
  EGGETARIAN: 'diet.eggetarian',
  NON_VEG: 'diet.nonVeg',
  JAIN: 'diet.jain',
};

export function dietLabel(t: T, diet: string): string {
  const key = DIET_KEYS[diet];
  return key ? t(key) : diet;
}

const SPICE_KEYS: Record<string, TranslationKey> = {
  MILD: 'spice.mild',
  MEDIUM: 'spice.medium',
  SPICY: 'spice.spicy',
  ANY: 'spice.any',
};

export function spiceLabel(t: T, spice: string): string {
  const key = SPICE_KEYS[spice];
  return key ? t(key) : spice;
}

/** Backend category value -> display label. Values stay English for the API; only labels translate. */
const CATEGORY_KEYS: Record<string, TranslationKey> = {
  Breakfast: 'cat.breakfast',
  'South Indian': 'cat.southIndian',
  'North Indian': 'cat.northIndian',
  Thali: 'cat.thali',
  'Rice & Biryani': 'cat.riceBiryani',
  Chinese: 'cat.chinese',
  Snacks: 'cat.snacks',
  'Rolls & Wraps': 'cat.rollsWraps',
  'Healthy Bowls': 'cat.healthyBowls',
  Beverages: 'cat.beverages',
  'Desserts & Sweets': 'cat.dessertsSweets',
  Combos: 'cat.combos',
};

export function categoryLabel(t: T, category: string): string {
  const key = CATEGORY_KEYS[category];
  return key ? t(key) : category;
}

const TICKET_CATEGORY_KEYS: Record<string, TranslationKey> = {
  ORDER: 'supcat.ORDER',
  PAYMENT: 'supcat.PAYMENT',
  SLOT: 'supcat.SLOT',
  STREAK: 'supcat.STREAK',
  REWARD: 'supcat.REWARD',
  ACCOUNT: 'supcat.ACCOUNT',
  OTHER: 'supcat.OTHER',
};

export function ticketCategoryLabel(t: T, category: string): string {
  const key = TICKET_CATEGORY_KEYS[category];
  return key ? t(key) : category;
}

const MEAL_TYPE_KEYS: Record<string, TranslationKey> = {
  BREAKFAST: 'meal.breakfast',
  LUNCH: 'meal.lunch',
  EVENING: 'meal.evening',
  DINNER: 'meal.dinner',
  LATE_NIGHT: 'meal.lateNight',
};

export function mealTypeLabel(t: T, mealType: string): string {
  const key = MEAL_TYPE_KEYS[mealType];
  return key ? t(key) : mealType;
}

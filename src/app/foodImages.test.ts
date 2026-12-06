import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  DISH_IMAGE_BY_SEED_KEY,
  RESTAURANT_IMAGE_BY_SEED_KEY,
  dishImageFor,
  restaurantImageFor,
} from './foodImages';
import { MENU_CATALOG } from '../data/seedData';
import { DEMO_RESTAURANTS } from '../../scripts/demo-catalog.mjs';

// Expected seedKeys mirror scripts/seed-demo.mjs exactly:
// base items -> `menu:${id}`, v2 items -> `menu:v2:${key}`.
const expectedDishKeys = new Set<string>([
  ...MENU_CATALOG.map((item) => `menu:${item.id}`),
  ...DEMO_RESTAURANTS.flatMap((rest: { items: Array<{ key: string }> }) =>
    rest.items.map((item) => `menu:v2:${item.key}`),
  ),
]);

const expectedRestaurantKeys = new Set<string>([
  ...new Set(MENU_CATALOG.map((item) => `restaurant:${item.restaurantId}`)),
  ...DEMO_RESTAURANTS.map((rest: { key: string }) => `restaurant:v2:${rest.key}`),
]);

function srcExists(src: string): boolean {
  try {
    return existsSync(fileURLToPath(src));
  } catch {
    return false;
  }
}

describe('food image manifest', () => {
  it('covers every seeded menu item', () => {
    const missing = [...expectedDishKeys].filter((key) => !dishImageFor(key));
    assert.deepEqual(missing, []);
  });

  it('covers every seeded restaurant', () => {
    const missing = [...expectedRestaurantKeys].filter((key) => !restaurantImageFor(key));
    assert.deepEqual(missing, []);
  });

  it('has no stale entries outside the seed catalog', () => {
    const staleDishes = Object.keys(DISH_IMAGE_BY_SEED_KEY).filter((key) => !expectedDishKeys.has(key));
    const staleRestaurants = Object.keys(RESTAURANT_IMAGE_BY_SEED_KEY).filter(
      (key) => !expectedRestaurantKeys.has(key),
    );
    assert.deepEqual(staleDishes, []);
    assert.deepEqual(staleRestaurants, []);
  });

  it('points every entry at a file that exists on disk', () => {
    const missing: string[] = [];
    for (const [key, entry] of Object.entries(DISH_IMAGE_BY_SEED_KEY)) {
      if (!srcExists(entry.src)) missing.push(`dish:${key}`);
    }
    for (const [key, entry] of Object.entries(RESTAURANT_IMAGE_BY_SEED_KEY)) {
      if (!srcExists(entry.src)) missing.push(`restaurant:${key}`);
    }
    assert.deepEqual(missing, []);
  });

  it('keeps dish and restaurant artwork in separate folders', () => {
    for (const [key, entry] of Object.entries(DISH_IMAGE_BY_SEED_KEY)) {
      assert.match(entry.src, /\/dishes\//, key);
    }
    for (const [key, entry] of Object.entries(RESTAURANT_IMAGE_BY_SEED_KEY)) {
      assert.match(entry.src, /\/restaurants\//, key);
    }
  });

  it('returns null for unknown, missing or empty seed keys', () => {
    assert.equal(dishImageFor(undefined), null);
    assert.equal(dishImageFor(null), null);
    assert.equal(dishImageFor(''), null);
    assert.equal(dishImageFor('menu:v2:no-such-dish'), null);
    assert.equal(restaurantImageFor(undefined), null);
    assert.equal(restaurantImageFor(null), null);
    assert.equal(restaurantImageFor('restaurant:v2:no-such-place'), null);
  });
});

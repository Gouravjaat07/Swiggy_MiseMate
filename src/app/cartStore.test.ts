import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addLine, cartCount, cartSubtotal, deserializeCart, emptyCart, groupLinesByRestaurant,
  removeLine, removeRestaurant, revalidateLines, serializeCart, setQty,
} from './cartStore';
import type { MenuItemDto } from '../api/types';

function item(over: Partial<MenuItemDto> = {}): MenuItemDto {
  return {
    _id: 'item-1', restaurantId: 'rest-1', campusIds: [], name: 'Masala Dosa',
    description: '', cuisineLabels: [], mealTypes: ['BREAKFAST'], pricePaise: 7900,
    dietLabels: ['VEG'], veg: true, ingredients: [], allergensDeclared: [],
    allergensMayContain: [], allergenKnown: true, allergenSource: 'VERIFIED',
    availabilityStatus: 'AVAILABLE', nutrition: { energyKcal: 400, carbG: 60, proteinG: 10, fatG: 8, fibreG: 4, quality: 'ESTIMATED', foodGroups: ['cereals'], fried: false },
    prepMin: 10, rating: 4.2, dishKind: 'dosa', isDemo: true, ...over,
  };
}

test('cart adds lines and merges quantities up to the cap', () => {
  let cart = emptyCart();
  cart = addLine(cart, item(), 'R1');
  assert.equal(cartCount(cart), 1);
  cart = addLine(cart, item(), 'R1', 9);
  assert.equal(cartCount(cart), 10);
  cart = addLine(cart, item(), 'R1', 5);
  assert.equal(cartCount(cart), 10);
  assert.equal(cartSubtotal(cart), 10 * 7900);
});

test('cart rejects unavailable items but keeps other-restaurant dishes', () => {
  let cart = addLine(emptyCart(), item(), 'R1');
  cart = addLine(cart, item({ _id: 'item-2', availabilityStatus: 'UNAVAILABLE' }), 'R1');
  assert.equal(cart.lines.length, 1);
  cart = addLine(cart, item({ _id: 'item-9', restaurantId: 'rest-2' }), 'R2');
  assert.equal(cart.lines.length, 2);
  assert.equal(cart.lines[1].restaurantName, 'R2');
});

test('cart groups lines by restaurant with per-group subtotals', () => {
  let cart = emptyCart();
  cart = addLine(cart, item(), 'R1');
  cart = addLine(cart, item({ _id: 'item-2' }), 'R1', 2);
  cart = addLine(cart, item({ _id: 'item-9', restaurantId: 'rest-2', pricePaise: 4000 }), 'R2');
  const groups = groupLinesByRestaurant(cart);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].restaurantName, 'R1');
  assert.equal(groups[0].lines.length, 2);
  assert.equal(groups[0].subtotalPaise, 3 * 7900);
  assert.equal(groups[1].restaurantName, 'R2');
  assert.equal(groups[1].subtotalPaise, 4000);
});

test('cart removes one restaurant group without touching others', () => {
  let cart = emptyCart();
  cart = addLine(cart, item(), 'R1');
  cart = addLine(cart, item({ _id: 'item-9', restaurantId: 'rest-2' }), 'R2');
  cart = removeRestaurant(cart, 'rest-1');
  assert.equal(cart.lines.length, 1);
  assert.equal(cart.lines[0].restaurantId, 'rest-2');
  assert.equal(cart.restaurantId, 'rest-2');
  cart = removeRestaurant(cart, 'rest-2');
  assert.deepEqual(cart, emptyCart());
});

test('cart quantity updates and removals behave', () => {
  let cart = addLine(emptyCart(), item(), 'R1', 3);
  cart = setQty(cart, 'item-1', 2);
  assert.equal(cartCount(cart), 2);
  cart = setQty(cart, 'item-1', 0);
  assert.equal(cart.lines.length, 0);
  assert.equal(cart.restaurantId, null);
  cart = addLine(addLine(emptyCart(), item(), 'R1'), item({ _id: 'item-2' }), 'R1');
  cart = removeLine(cart, 'item-1');
  assert.equal(cart.lines.length, 1);
});

test('cart revalidation refreshes prices and drops vanished lines', () => {
  let cart = addLine(addLine(emptyCart(), item(), 'R1'), item({ _id: 'item-2' }), 'R1');
  const out = revalidateLines(cart, [
    item({ pricePaise: 8500 }),
    item({ _id: 'item-2', availabilityStatus: 'UNAVAILABLE' }),
  ]);
  assert.equal(out.changed, true);
  assert.equal(out.cart.lines[0].pricePaise, 8500);
  assert.equal(out.cart.lines[1].available, false);
  const dropped = revalidateLines(cart, []);
  assert.equal(dropped.cart.lines.length, 0);
  assert.equal(dropped.changed, true);
});

test('cart serialization round-trips and rejects garbage', () => {
  const cart = addLine(emptyCart(), item(), 'R1', 2);
  const back = deserializeCart(serializeCart(cart));
  assert.deepEqual(back, cart);
  assert.deepEqual(deserializeCart(null), emptyCart());
  assert.deepEqual(deserializeCart('not-json{{{'), emptyCart());
  assert.deepEqual(deserializeCart(JSON.stringify({ v: 1, lines: [{ nope: true }] })), emptyCart());
  const clamped = deserializeCart(JSON.stringify({
    v: 1, restaurantId: 'r', restaurantName: 'R', lines: [{ menuItemId: 'a', restaurantId: 'r', quantity: 99, name: 'x', pricePaise: -5 }],
  }));
  assert.equal(clamped.lines[0].quantity, 10);
  assert.equal(clamped.lines[0].pricePaise, 0);
  const legacy = deserializeCart(JSON.stringify({
    v: 1, restaurantId: 'r', restaurantName: 'Old Name', lines: [{ menuItemId: 'a', restaurantId: 'r', quantity: 1, name: 'x', pricePaise: 100 }],
  }));
  assert.equal(legacy.lines[0].restaurantName, 'Old Name');
});

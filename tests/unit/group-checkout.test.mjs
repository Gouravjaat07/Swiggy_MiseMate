import test from 'node:test';
import assert from 'node:assert/strict';
import { prorateDiscount } from '../../server/modules/orders/order.service.mjs';

test('prorated shares sum exactly to the group discount', () => {
  assert.deepEqual(prorateDiscount(1000, [6000, 3000, 1000]), [600, 300, 100]);
});

test('proration floors shares and assigns the remainder to the first child', () => {
  const shares = prorateDiscount(100, [100, 100, 100]);
  assert.deepEqual(shares, [34, 33, 33]);
});

test('proration handles zero discount and zero subtotals', () => {
  assert.deepEqual(prorateDiscount(0, [500, 500]), [0, 0]);
  assert.deepEqual(prorateDiscount(100, [0, 0]), [0, 0]);
  assert.deepEqual(prorateDiscount(0, []), []);
});

test('no share exceeds its child subtotal', () => {
  const subs = [1050, 2099, 5];
  const shares = prorateDiscount(999, subs);
  shares.forEach((s, i) => assert.ok(s <= subs[i], `share ${i} exceeds subtotal`));
  assert.equal(shares.reduce((n, s) => n + s, 0), 999);
});

// Server cart unit tests: schema validation and merge semantics.
// No database connection required (validateSync + pure functions).
import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { Cart } from '../../server/modules/cart/cart.model.mjs';
import { unionLines } from '../../server/modules/cart/cart.routes.mjs';

const uid = () => new mongoose.Types.ObjectId();
const mid = () => new mongoose.Types.ObjectId();

test('cart schema accepts a valid multi-restaurant cart', () => {
  const doc = new Cart({ userId: uid(), lines: [{ menuItemId: mid(), quantity: 2 }, { menuItemId: mid(), quantity: 10 }] });
  assert.equal(doc.validateSync(), undefined);
  assert.equal(doc.version, 0);
});

test('cart schema rejects bad quantities and missing fields', () => {
  for (const quantity of [0, 11, 1.5, -1]) {
    const doc = new Cart({ userId: uid(), lines: [{ menuItemId: mid(), quantity }] });
    assert.ok(doc.validateSync(), `quantity ${quantity} must fail`);
  }
  const noItem = new Cart({ userId: uid(), lines: [{ quantity: 1 }] });
  assert.ok(noItem.validateSync());
  const noUser = new Cart({ lines: [] });
  assert.ok(noUser.validateSync());
});

test('cart schema caps lines at 50', () => {
  const lines = Array.from({ length: 51 }, () => ({ menuItemId: mid(), quantity: 1 }));
  assert.ok(new Cart({ userId: uid(), lines }).validateSync());
  assert.equal(new Cart({ userId: uid(), lines: lines.slice(0, 50) }).validateSync(), undefined);
});

test('unionLines dedupes by dish keeping the max quantity capped at 10', () => {
  const a = [{ menuItemId: 'a', quantity: 2 }, { menuItemId: 'b', quantity: 1 }];
  const b = [{ menuItemId: 'b', quantity: 4 }, { menuItemId: 'c', quantity: 30 }];
  assert.deepEqual(unionLines(a, b), [
    { menuItemId: 'a', quantity: 2 },
    { menuItemId: 'b', quantity: 4 },
    { menuItemId: 'c', quantity: 10 },
  ]);
  assert.deepEqual(unionLines([], []), []);
});

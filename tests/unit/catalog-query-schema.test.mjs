// Catalog query schema: search text and category filters.
import test from 'node:test';
import assert from 'node:assert/strict';
import { menuQuerySchema } from '../../server/modules/catalog/catalog.schema.mjs';

test('menu query accepts empty defaults (unfiltered catalog)', () => {
  const out = menuQuerySchema.safeParse({});
  assert.ok(out.success);
  assert.equal(out.data.mealType, undefined);
  assert.equal(out.data.maxPricePaise, undefined);
});

test('menu query accepts search text, category and price bounds', () => {
  assert.ok(menuQuerySchema.safeParse({ q: 'dosa', category: 'South Indian', maxPricePaise: 12000 }).success);
  assert.ok(!menuQuerySchema.safeParse({ q: '' }).success);
  assert.ok(!menuQuerySchema.safeParse({ maxPricePaise: -5 }).success);
  assert.ok(!menuQuerySchema.safeParse({ mealType: 'BRUNCH' }).success);
  assert.ok(!menuQuerySchema.safeParse({ unknownField: 1 }).success);
});

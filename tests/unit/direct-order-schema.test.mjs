// Order-create schema tests for the DIRECT (cart checkout) payload variant.
// Pure zod validation; no database required.
import test from 'node:test';
import assert from 'node:assert/strict';
import { orderCreateSchema } from '../../server/modules/orders/order.schema.mjs';

const ID = '507f1f77bcf86cd799439011';

const goodDirect = {
  orderKind: 'DIRECT',
  lines: [{ menuItemId: ID, quantity: 2 }],
  contact: { name: 'Aarav', phone: '9876543210' },
  address: {
    label: 'HOSTEL', house: 'H-4', street: 'Campus Road', locality: 'North Campus',
    city: 'Pune', state: 'MH', postalCode: '411001',
  },
  deliveryMode: 'STANDARD',
  paymentMethodId: ID,
};

const goodPlan = {
  planId: ID, mealSlotId: '2026-01-01:LUNCH', deliveryMode: 'STANDARD', paymentMethodId: ID,
};

test('plan orders keep the original required shape', () => {
  assert.ok(orderCreateSchema.safeParse(goodPlan).success);
  assert.ok(!orderCreateSchema.safeParse({ ...goodPlan, planId: undefined }).success);
  assert.ok(!orderCreateSchema.safeParse({ ...goodPlan, mealSlotId: undefined }).success);
});

test('direct orders require lines and contact, and forbid plan fields', () => {
  assert.ok(orderCreateSchema.safeParse(goodDirect).success);
  assert.ok(!orderCreateSchema.safeParse({ ...goodDirect, lines: undefined }).success);
  assert.ok(!orderCreateSchema.safeParse({ ...goodDirect, lines: [] }).success);
  assert.ok(!orderCreateSchema.safeParse({ ...goodDirect, contact: undefined }).success);
  assert.ok(!orderCreateSchema.safeParse({ ...goodDirect, planId: ID }).success);
  assert.ok(!orderCreateSchema.safeParse({ ...goodDirect, lines: [{ menuItemId: ID, quantity: 11 }] }).success);
  assert.ok(!orderCreateSchema.safeParse({ ...goodDirect, extra: 1 }).success);
});

test('direct orders validate phone and address strictly', () => {
  assert.ok(orderCreateSchema.safeParse({ ...goodDirect, contact: { name: 'A', phone: '+919876543210' } }).success);
  assert.ok(!orderCreateSchema.safeParse({ ...goodDirect, contact: { name: 'A', phone: '12345' } }).success);
  assert.ok(!orderCreateSchema.safeParse({ ...goodDirect, contact: { name: '', phone: '9876543210' } }).success);
  assert.ok(!orderCreateSchema.safeParse({ ...goodDirect, address: undefined }).success);
  assert.ok(!orderCreateSchema.safeParse({
    ...goodDirect, address: { ...goodDirect.address, postalCode: '4110' },
  }).success);
});

test('campus-slot direct orders need a slot but no address', () => {
  const slot = { ...goodDirect, address: undefined, deliveryMode: 'CAMPUS_SLOT', deliverySlotId: ID };
  assert.ok(orderCreateSchema.safeParse(slot).success);
  assert.ok(!orderCreateSchema.safeParse({ ...slot, deliverySlotId: undefined }).success);
});

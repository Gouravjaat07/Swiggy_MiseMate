import test from 'node:test';
import assert from 'node:assert/strict';
import { PAYMENT_TRANSITIONS, MANDATE_TRANSITIONS, assertTransition, canTransition } from '../../server/modules/payments/payment.stateMachine.mjs';
import { ORDER_TRANSITIONS, ORDER_ADVANCE, TERMINAL_ORDER_STATES, assertOrderTransition } from '../../server/modules/orders/order.stateMachine.mjs';
import { BATCH_TRANSITIONS, assertBatchTransition } from '../../server/modules/delivery/batch.stateMachine.mjs';

test('payment lifecycle allows only legal edges', () => {
  assert.ok(canTransition(PAYMENT_TRANSITIONS, 'PENDING', 'SUCCEEDED'));
  assert.ok(canTransition(PAYMENT_TRANSITIONS, 'SUCCEEDED', 'PARTIALLY_REFUNDED'));
  assert.ok(canTransition(PAYMENT_TRANSITIONS, 'PARTIALLY_REFUNDED', 'REFUNDED'));
  assert.ok(!canTransition(PAYMENT_TRANSITIONS, 'FAILED', 'SUCCEEDED'));
  assert.ok(!canTransition(PAYMENT_TRANSITIONS, 'REFUNDED', 'SUCCEEDED'));
  assert.ok(!canTransition(PAYMENT_TRANSITIONS, 'PENDING', 'REFUNDED'));
  assert.throws(() => assertTransition(PAYMENT_TRANSITIONS, 'FAILED', 'SUCCEEDED'), /Illegal transition/);
});

test('mandate revocation is terminal', () => {
  assert.ok(canTransition(MANDATE_TRANSITIONS, 'ACTIVE', 'SUSPENDED'));
  assert.ok(canTransition(MANDATE_TRANSITIONS, 'SUSPENDED', 'ACTIVE'));
  assert.ok(canTransition(MANDATE_TRANSITIONS, 'ACTIVE', 'REVOKED'));
  assert.ok(!canTransition(MANDATE_TRANSITIONS, 'REVOKED', 'ACTIVE'));
  assert.ok(!canTransition(MANDATE_TRANSITIONS, 'EXPIRED', 'ACTIVE'));
  assert.throws(() => assertTransition(MANDATE_TRANSITIONS, 'REVOKED', 'ACTIVE'), /Illegal transition/);
});

test('order lifecycle separates payment, fulfillment and cancellation paths', () => {
  assert.ok(canTransition(ORDER_TRANSITIONS, 'CREATED', 'VALIDATING'));
  assert.ok(canTransition(ORDER_TRANSITIONS, 'VALIDATING', 'PAYMENT_PENDING'));
  assert.ok(canTransition(ORDER_TRANSITIONS, 'PAYMENT_PENDING', 'CONFIRMED'));
  assert.ok(canTransition(ORDER_TRANSITIONS, 'PAYMENT_PENDING', 'SUBMISSION_UNKNOWN'));
  assert.ok(canTransition(ORDER_TRANSITIONS, 'SUBMISSION_UNKNOWN', 'CONFIRMED'));
  assert.ok(canTransition(ORDER_TRANSITIONS, 'CONFIRMED', 'CANCEL_REQUESTED'));
  assert.ok(canTransition(ORDER_TRANSITIONS, 'CANCEL_REQUESTED', 'CANCELLED'));
  assert.ok(canTransition(ORDER_TRANSITIONS, 'CANCEL_REQUESTED', 'PREPARING'));
  assert.ok(!canTransition(ORDER_TRANSITIONS, 'DELIVERED', 'CANCELLED'));
  assert.ok(!canTransition(ORDER_TRANSITIONS, 'PAYMENT_FAILED', 'CONFIRMED'));
  assert.ok(!canTransition(ORDER_TRANSITIONS, 'CREATED', 'DELIVERED'));
  assert.throws(() => assertOrderTransition('DELIVERED', 'CANCELLED'), /Illegal order transition/);
  for (const t of TERMINAL_ORDER_STATES) {
    assert.deepEqual(ORDER_TRANSITIONS[t], [], `${t} must be terminal`);
  }
});

test('order advance map covers exactly the fulfillment chain', () => {
  assert.deepEqual(ORDER_ADVANCE, { CONFIRMED: 'PREPARING', PREPARING: 'READY', READY: 'PICKED_UP', PICKED_UP: 'DELIVERED' });
});

test('batch lifecycle locks before fulfillment and ends terminal', () => {
  assert.ok(canTransition(BATCH_TRANSITIONS, 'OPEN', 'CLOSING'));
  assert.ok(canTransition(BATCH_TRANSITIONS, 'CLOSING', 'LOCKED'));
  assert.ok(canTransition(BATCH_TRANSITIONS, 'LOCKED', 'PREPARING'));
  assert.ok(canTransition(BATCH_TRANSITIONS, 'AT_DROP_POINT', 'COMPLETED'));
  assert.ok(!canTransition(BATCH_TRANSITIONS, 'OPEN', 'LOCKED'));
  assert.ok(!canTransition(BATCH_TRANSITIONS, 'COMPLETED', 'OPEN'));
  assert.throws(() => assertBatchTransition('OPEN', 'COMPLETED'), /Illegal batch transition/);
});

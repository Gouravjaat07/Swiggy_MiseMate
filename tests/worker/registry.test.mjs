// Worker topology tests (no DB): handler allowlist completeness + registry rules.
// DB-backed lease tests live in tests/integration/phase2.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { listJobHandlers, listOutboxHandlers, registerJobHandler } from '../../server/jobs/registry.mjs';
import { JOB_TYPES } from '../../server/jobs/scheduledJob.model.mjs';
import '../../server/jobs/handlers/autoOrderDue.handler.mjs';
import '../../server/jobs/handlers/orderLifecycle.handler.mjs';
import '../../server/jobs/handlers/paymentResolve.handler.mjs';
import '../../server/jobs/handlers/orderReconcile.handler.mjs';
import '../../server/jobs/handlers/batchClose.handler.mjs';
import '../../server/jobs/handlers/mealEvents.handler.mjs';
import '../../server/jobs/handlers/notifications.handler.mjs';
import '../../server/jobs/handlers/paymentOutcome.handler.mjs';

test('every job type has exactly one registered handler', () => {
  const handlers = listJobHandlers();
  for (const t of JOB_TYPES) {
    assert.ok(handlers.includes(t), `missing handler for ${t}`);
  }
  assert.equal(new Set(handlers).size, handlers.length);
});

test('outbox covers the order/payment/meal lifecycle events', () => {
  const handlers = listOutboxHandlers();
  for (const e of ['ORDER_PAYMENT_SUCCEEDED', 'ORDER_PAYMENT_FAILED', 'ORDER_DELIVERED', 'ORDER_CREATED', 'ORDER_CANCELLED', 'PAYMENT_REFUNDED', 'BATCH_LOCKED', 'PICKUP_VERIFIED', 'REWARD_CLAIMED']) {
    assert.ok(handlers.includes(e), `missing outbox handler for ${e}`);
  }
});

test('duplicate job handler registration is rejected', () => {
  assert.throws(() => registerJobHandler(JOB_TYPES[0], async () => {}), /duplicate job handler/);
});

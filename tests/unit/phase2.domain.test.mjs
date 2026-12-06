import test from 'node:test';
import assert from 'node:assert/strict';
import { computeStreak } from '../../server/modules/rewards/streak.engine.mjs';
import { MockPaymentProvider } from '../../server/modules/payments/mockPayment.provider.mjs';
import { generatePickupCode, hashCode, zonedInstant } from '../../server/modules/delivery/delivery.service.mjs';
import { hashBody } from '../../server/shared/idempotency/service.mjs';
import { isRetryableError, backoffMs } from '../../server/jobs/retryPolicy.mjs';

const ev = (date, type = 'SIMULATED_ORDER_DELIVERED') => ({ eventType: type, serviceDate: date });

test('streak counts consecutive days and tracks best', () => {
  const r = computeStreak({
    events: [ev('2026-12-01'), ev('2026-12-02'), ev('2026-12-03')],
    pauses: [], today: '2026-12-03',
  });
  assert.deepEqual([r.current, r.best], [3, 3]);
  assert.equal(r.lastServiceDate, '2026-12-03');
});

test('missing days break current but preserve best', () => {
  const r = computeStreak({
    events: [ev('2026-12-01'), ev('2026-12-02'), ev('2026-12-05'), ev('2026-12-06')],
    pauses: [], today: '2026-12-06',
  });
  assert.deepEqual([r.current, r.best], [2, 2]);
  const r2 = computeStreak({ events: [ev('2026-12-01')], pauses: [], today: '2026-12-05' });
  assert.equal(r2.current, 0);
  assert.equal(r2.best, 1);
});

test('pause days bridge gaps; self-reported meals count as eligible', () => {
  const r = computeStreak({
    events: [ev('2026-12-01'), ev('2026-12-03', 'MESS_MEAL_SELF_REPORTED')],
    pauses: [{ serviceDate: '2026-12-02', status: 'ACTIVE' }],
    today: '2026-12-03',
  });
  assert.deepEqual([r.current, r.best], [3, 3]);
});

test('cancelled pauses do not bridge; unknown event types are ignored', () => {
  const r = computeStreak({
    events: [ev('2026-12-01'), ev('2026-12-03'), { eventType: 'BOGUS', serviceDate: '2026-12-02' }],
    pauses: [{ serviceDate: '2026-12-02', status: 'CANCELLED' }],
    today: '2026-12-03',
  });
  assert.deepEqual([r.current, r.best], [1, 1]);
});

test('incomplete today starts the walk from yesterday', () => {
  const r = computeStreak({ events: [ev('2026-12-04')], pauses: [], today: '2026-12-05' });
  assert.equal(r.current, 1);
  const empty = computeStreak({ events: [], pauses: [], today: '2026-12-05' });
  assert.deepEqual([empty.current, empty.best], [0, 0]);
});

test('month and leap-year boundaries work', () => {
  const r = computeStreak({
    events: [ev('2024-02-28'), ev('2024-02-29'), ev('2024-03-01')],
    pauses: [], today: '2024-03-01',
  });
  assert.deepEqual([r.current, r.best], [3, 3]);
  const y = computeStreak({ events: [ev('2025-12-31'), ev('2026-01-01')], pauses: [], today: '2026-01-01' });
  assert.equal(y.current, 2);
});

test('mock provider resolves scenarios deterministically without network', () => {
  assert.equal(MockPaymentProvider.authorize({ amountPaise: 100, scenario: 'SUCCESS' }).status, 'SUCCEEDED');
  assert.equal(MockPaymentProvider.authorize({ amountPaise: 100, scenario: 'FAILURE' }).status, 'FAILED');
  assert.equal(MockPaymentProvider.authorize({ amountPaise: 100, scenario: 'PENDING' }).status, 'PENDING');
  assert.match(MockPaymentProvider.authorize({ amountPaise: 100 }).reference, /^MOCK-PAY-/);
  assert.equal(MockPaymentProvider.resolvePending({ scenario: 'SUCCESS' }).status, 'SUCCEEDED');
  assert.throws(() => MockPaymentProvider.authorize({ amountPaise: 100, scenario: 'NOPE' }), /invalid scenario/);
  assert.equal(MockPaymentProvider.refund().status, 'SUCCEEDED');
  assert.deepEqual(MockPaymentProvider.reconcile({ payment: null }), null);
});

test('pickup codes are random, hashed and timezone-aware', () => {
  const a = generatePickupCode();
  const b = generatePickupCode();
  assert.equal(a.length, 8);
  assert.notEqual(a, b);
  assert.equal(hashCode(a), hashCode(a));
  assert.equal(hashCode(a).length, 64);
  // 13:00 IST on 2026-12-07 == 07:30 UTC.
  const instant = zonedInstant('2026-12-07', '13:00', 'Asia/Kolkata');
  assert.equal(instant.toISOString(), '2026-12-07T07:30:00.000Z');
});

test('pickup codes are exactly 8 chars from the 32-char alphabet', async () => {
  const { CODE_ALPHABET } = await import('../../server/modules/delivery/delivery.service.mjs');
  assert.equal(CODE_ALPHABET.length, 32);
  assert.equal(new Set(CODE_ALPHABET).size, 32);
  const seen = new Set();
  for (let i = 0; i < 200; i++) {
    const code = generatePickupCode();
    assert.equal(code.length, 8);
    assert.match(code, /^[A-Z0-9]{8}$/);
    for (const ch of code) assert.ok(CODE_ALPHABET.includes(ch), `char ${ch} outside alphabet`);
    assert.ok(!code.includes('undefined'));
    seen.add(code);
  }
  assert.equal(seen.size, 200);
});

test('pickup hashes are SHA-256 hex of the full code, never the code itself', async () => {
  const { createHash } = await import('node:crypto');
  const code = generatePickupCode();
  const expected = createHash('sha256').update(code, 'utf8').digest('hex');
  assert.equal(hashCode(code), expected);
  assert.match(hashCode(code), /^[0-9a-f]{64}$/);
  assert.ok(!hashCode(code).includes(code));
});

test('slot instants and pickup expiry honor the campus timezone', async () => {
  // 13:00 EST (UTC-5) on 2026-12-07 == 18:00 UTC.
  assert.equal(zonedInstant('2026-12-07', '13:00', 'America/New_York').toISOString(), '2026-12-07T18:00:00.000Z');
  // Half-hour offset zone: 13:00 IST == 07:30 UTC (no whole-hour assumption).
  assert.equal(zonedInstant('2026-12-07', '13:00', 'Asia/Kolkata').toISOString(), '2026-12-07T07:30:00.000Z');
  // Expired pickup hashes are TTL-cleaned; audit history lives in order events.
  const { PickupVerification } = await import('../../server/modules/delivery/pickupVerification.model.mjs');
  const indexes = PickupVerification.schema.indexes().map(([spec]) => spec);
  assert.ok(indexes.some((s) => s.expiresAt === 1), 'expected TTL index on expiresAt');
  assert.ok(indexes.some((s) => s.orderId === 1), 'expected unique index on orderId');
});

test('idempotency body hashes are stable and sensitive to change', () => {
  const h1 = hashBody({ a: 1, b: [2] });
  assert.equal(h1, hashBody({ a: 1, b: [2] }));
  assert.notEqual(h1, hashBody({ a: 1, b: [3] }));
  assert.equal(h1.length, 64);
});

test('retry policy never retries hard policy errors', () => {
  for (const code of ['POLICY_VIOLATION', 'BUDGET_EXCEEDED', 'MANDATE_REVOKED', 'ORDER_NOT_ELIGIBLE', 'SLOT_CAPACITY_FULL', 'VALIDATION_ERROR', 'NOT_FOUND']) {
    assert.equal(isRetryableError({ code }), false, code);
  }
  assert.equal(isRetryableError({ code: 'DEPENDENCY_UNAVAILABLE' }), true);
  assert.equal(isRetryableError({ message: 'socket hangup' }), true);
  const b1 = backoffMs(1);
  const b5 = backoffMs(5);
  assert.ok(b1 >= 500 && b1 <= 300000);
  assert.ok(b5 >= b1);
});

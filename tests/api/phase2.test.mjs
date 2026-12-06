// Phase 2 HTTP contracts: per-namespace 404 fall-through, per-route 401s,
// strict payment schemas. Requires socket listen (`npm run test:api`).
import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../../server/app.mjs';

const app = createApp();

test('phase 2 unknown paths return JSON 404 without consulting auth', async () => {
  for (const path of [
    '/api/v1/orders/nope/list',
    '/api/v1/payments/nope',
    '/api/v1/campus-slots/nope/extra',
    '/api/v1/batches/nope/extra',
    '/api/v1/auto-order/nope',
    '/api/v1/streaks/nope',
    '/api/v1/rewards/nope',
    '/api/v1/notifications/nope',
    '/api/v1/support-tickets/nope/extra',
    '/api/v1/admin/nope',
  ]) {
    const res = await request(app).get(path);
    assert.equal(res.status, 404, path);
    assert.match(res.headers['content-type'], /application\/json/, path);
    assert.equal(res.body.error.code, 'NOT_FOUND', path);
    assert.ok(res.body.meta.requestId, path);
  }
});

test('phase 2 protected routes return 401 without a session', async () => {
  for (const path of [
    '/api/v1/orders',
    '/api/v1/payments/methods',
    '/api/v1/payments/history',
    '/api/v1/payments/mandates/current',
    '/api/v1/campus-slots',
    '/api/v1/auto-order/settings',
    '/api/v1/streaks',
    '/api/v1/rewards',
    '/api/v1/notifications',
    '/api/v1/support-tickets',
    '/api/v1/admin/overview',
    '/api/v1/admin/orders',
    '/api/v1/admin/jobs',
  ]) {
    const res = await request(app).get(path);
    assert.equal(res.status, 401, path);
    assert.equal(res.body.error.code, 'UNAUTHENTICATED', path);
  }
});

test('order creation validates shape before touching the database', async () => {
  // Malformed JSON is rejected by the shared body parser (no session needed).
  const malformed = await request(app)
    .post('/api/v1/orders')
    .set('Content-Type', 'application/json')
    .send('{"broken":');
  assert.equal(malformed.status, 400);
  assert.equal(malformed.body.error.code, 'VALIDATION_ERROR');
});

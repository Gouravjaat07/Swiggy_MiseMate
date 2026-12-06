// HTTP contract tests (require socket listen; run with `npm run test:api`
// outside restricted sandboxes). No database needed: they assert envelopes,
// status codes, request IDs and validation ordering.
import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../../server/app.mjs';

const app = createApp();

test('liveness is always ok and readiness reflects the database', async () => {
  const health = await request(app).get('/healthz');
  assert.equal(health.status, 200);
  assert.equal(health.body.status, 'ok');

  const ready = await request(app).get('/readyz');
  assert.ok([200, 503].includes(ready.status));
  assert.equal(typeof ready.body.db, 'boolean');
  assert.ok(ready.headers['x-request-id']);
});

test('unknown API routes return JSON 404 with a stable envelope', async () => {
  // Unknown paths must reach the JSON 404 handler with or without auth
  // middleware ever running — at the API root and inside every namespace.
  for (const path of [
    '/api/v1/does-not-exist',
    '/api/v1/users/no-such-route',
    '/api/v1/budget/nope',
    '/api/v1/nutrition/nope',
    '/api/v1/dashboard/nope',
    '/api/v1/admin/nope',
    '/api/v1/auth/nope',
    '/api/v1/campuses/nope/deeper',
  ]) {
    const res = await request(app).get(path);
    assert.equal(res.status, 404, path);
    assert.match(res.headers['content-type'], /application\/json/, path);
    assert.equal(res.body.error.code, 'NOT_FOUND', path);
    assert.equal(res.body.error.retryable, false, path);
    assert.ok(res.body.meta.requestId, path);
    assert.ok(res.headers['x-request-id'], path);
    assert.ok(!JSON.stringify(res.body).includes('<!DOCTYPE'), path);
  }
  // Even a session cookie must not change routing for unknown paths.
  const withCookie = await request(app)
    .get('/api/v1/does-not-exist')
    .set('Cookie', 'mm_session=bogus');
  assert.equal(withCookie.status, 404);
  assert.equal(withCookie.body.error.code, 'NOT_FOUND');
});

test('unauthenticated access returns 401 without leaking internals', async () => {
  for (const path of [
    '/api/v1/auth/me',
    '/api/v1/dashboard',
    '/api/v1/budget',
    '/api/v1/meal-plans/current',
    '/api/v1/users/me/profile',
    '/api/v1/nutrition/summary',
    '/api/v1/restaurants',
    '/api/v1/admin/campuses',
  ]) {
    const res = await request(app).get(path);
    assert.equal(res.status, 401, path);
    assert.equal(res.body.error.code, 'UNAUTHENTICATED', path);
  }
});

test('public endpoints keep their normal status without a session', async () => {
  const health = await request(app).get('/healthz');
  assert.equal(health.status, 200);
  for (const route of ['/api/i18n/translate', '/api/v1/i18n/translate']) {
    const res = await request(app).post(route).send({ nope: 1 });
    assert.equal(res.status, 400, route);
    assert.equal(res.body.error, 'invalid_language_name', route);
  }
});

test('malformed request bodies are rejected before touching the database', async () => {
  const invalid = await request(app)
    .post('/api/v1/auth/register')
    .set('Content-Type', 'application/json')
    .send({ email: 'nope', password: 'x', role: 'ADMIN' });
  assert.equal(invalid.status, 400);
  assert.equal(invalid.body.error.code, 'VALIDATION_ERROR');
  assert.ok(invalid.body.error.details.length > 0);

  const malformed = await request(app)
    .post('/api/v1/auth/login')
    .set('Content-Type', 'application/json')
    .send('{"broken":');
  assert.equal(malformed.status, 400);
  assert.equal(malformed.body.error.code, 'VALIDATION_ERROR');
});

test('database-backed routes degrade honestly without MongoDB', async () => {
  const res = await request(app).post('/api/v1/auth/register').send({
    email: 'student@example.com', password: 'Str0ng!Pass', displayName: 'Student', adultConfirmed: true,
  });
  // With no MONGODB_URI configured the API must say 503, never fake success.
  assert.ok([201, 503].includes(res.status));
  if (res.status === 503) {
    assert.equal(res.body.error.code, 'DEPENDENCY_UNAVAILABLE');
    assert.equal(res.body.error.retryable, true);
  }
});

test('legacy translation route keeps its exact contract', async () => {
  const res = await request(app).post('/api/i18n/translate').send({ nope: 1 });
  assert.equal(res.status, 400);
  assert.equal(res.body.error, 'invalid_language_name');
});

test('private API responses are never cached', async () => {
  const res = await request(app).get('/api/v1/auth/me');
  assert.equal(res.headers['cache-control'], 'no-store');
});

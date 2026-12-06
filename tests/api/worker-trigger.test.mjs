import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../../server/app.mjs';
import { config } from '../../server/config/env.mjs';

const app = createApp();
const originalSecret = config.workerTriggerSecret;

test('scheduled worker trigger stays disabled until a server secret is configured', async () => {
  config.workerTriggerSecret = '';
  const res = await request(app).post('/internal/worker/run');
  assert.equal(res.status, 503);
  assert.equal(res.body.error, 'worker_trigger_not_configured');
});

test('scheduled worker trigger rejects requests without the exact bearer secret', async () => {
  config.workerTriggerSecret = 'test-only-worker-trigger-secret-with-48-chars';
  const missing = await request(app).post('/internal/worker/run');
  assert.equal(missing.status, 401);
  assert.equal(missing.body.error, 'unauthorized');

  const wrong = await request(app)
    .post('/internal/worker/run')
    .set('Authorization', 'Bearer definitely-not-the-secret');
  assert.equal(wrong.status, 401);
  assert.equal(wrong.body.error, 'unauthorized');
});

test.after(() => {
  config.workerTriggerSecret = originalSecret;
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { isAuthorizedWorkerTrigger } from '../../server/jobs/workerTrigger.mjs';
import { runWorkerCycle } from '../../server/jobs/workerRuntime.mjs';

const secret = 'test-only-worker-trigger-secret-with-48-chars';

test('worker trigger accepts only the exact configured bearer secret', () => {
  assert.equal(isAuthorizedWorkerTrigger(`Bearer ${secret}`, secret), true);
  assert.equal(isAuthorizedWorkerTrigger(`Bearer ${secret} `, secret), false);
  assert.equal(isAuthorizedWorkerTrigger(`bearer ${secret}`, secret), false);
  assert.equal(isAuthorizedWorkerTrigger('Basic abc', secret), false);
  assert.equal(isAuthorizedWorkerTrigger(undefined, secret), false);
  assert.equal(isAuthorizedWorkerTrigger(`Bearer ${secret}`, ''), false);
  assert.equal(isAuthorizedWorkerTrigger(`Bearer ${secret}`, 'too-short'), false);
});

test('worker batch rejects invalid owner and batch limits before touching MongoDB', async () => {
  await assert.rejects(runWorkerCycle({ owner: '', limit: 1 }), { code: 'WORKER_OWNER_INVALID' });
  await assert.rejects(runWorkerCycle({ owner: 'scheduled-test', limit: 0 }), { code: 'WORKER_LIMIT_INVALID' });
  await assert.rejects(runWorkerCycle({ owner: 'scheduled-test', limit: 33 }), { code: 'WORKER_LIMIT_INVALID' });
});

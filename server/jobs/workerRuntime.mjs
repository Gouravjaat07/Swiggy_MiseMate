// Shared worker cycle used by the always-on worker and the no-card HTTP trigger.
// Each invocation claims work through the same MongoDB leases and retry policy.
import { config } from '../config/env.mjs';
import { logger } from '../shared/logger/logger.mjs';
import { runJobCycle, runOutboxCycle } from './jobRunner.mjs';
import { listJobHandlers, listOutboxHandlers } from './registry.mjs';

// Handler modules self-register on import (allowlisted handlers only).
import './handlers/autoOrderDue.handler.mjs';
import './handlers/orderLifecycle.handler.mjs';
import './handlers/paymentResolve.handler.mjs';
import './handlers/orderReconcile.handler.mjs';
import './handlers/batchClose.handler.mjs';
import './handlers/mealEvents.handler.mjs';
import './handlers/notifications.handler.mjs';
import './handlers/paymentOutcome.handler.mjs';

let activeCycle = null;

export function getWorkerHandlerLists() {
  return {
    jobs: listJobHandlers(),
    outbox: listOutboxHandlers(),
  };
}

export function isWorkerCycleRunning() {
  return activeCycle !== null;
}

export async function runWorkerCycle({ owner = config.workerId, limit = config.workerConcurrency } = {}) {
  if (activeCycle) {
    throw Object.assign(new Error('A worker cycle is already running in this process.'), {
      code: 'WORKER_CYCLE_BUSY',
    });
  }
  if (typeof owner !== 'string' || !owner.trim() || owner.length > 64) {
    throw Object.assign(new Error('Worker lease owner must be a non-empty string of at most 64 characters.'), {
      code: 'WORKER_OWNER_INVALID',
    });
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 32) {
    throw Object.assign(new Error('Worker batch limit must be an integer from 1 to 32.'), {
      code: 'WORKER_LIMIT_INVALID',
    });
  }

  const cycle = (async () => {
    const startedAt = new Date();
    const jobs = await runJobCycle({ owner, limit });
    const outbox = await runOutboxCycle({ owner, limit: limit * 2 });
    const result = {
      jobs,
      outbox,
      startedAt: startedAt.toISOString(),
      finishedAt: new Date().toISOString(),
    };
    if (jobs.claimed > 0 || outbox.claimed > 0) {
      logger.info({ jobs, outbox, owner }, 'worker cycle');
    }
    return result;
  })();

  activeCycle = cycle;
  try {
    return await cycle;
  } finally {
    if (activeCycle === cycle) activeCycle = null;
  }
}

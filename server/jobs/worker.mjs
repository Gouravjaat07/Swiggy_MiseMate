// Separate Node worker process: `npm run worker`.
// Shares config/models with the API but runs its own connection and poll loop.
import 'dotenv/config';
import { connectDb, disconnectDb } from '../shared/db/connect.mjs';
import { config } from '../config/env.mjs';
import { logger } from '../shared/logger/logger.mjs';
import { runJobCycle, runOutboxCycle } from './jobRunner.mjs';
import { listJobHandlers, listOutboxHandlers } from './registry.mjs';

// Handler modules self-register on import (side-effectful by design).
import './handlers/autoOrderDue.handler.mjs';
import './handlers/orderLifecycle.handler.mjs';
import './handlers/paymentResolve.handler.mjs';
import './handlers/orderReconcile.handler.mjs';
import './handlers/batchClose.handler.mjs';
import './handlers/mealEvents.handler.mjs';
import './handlers/notifications.handler.mjs';
import './handlers/paymentOutcome.handler.mjs';

let stopping = false;

async function tick(owner) {
  if (stopping) return;
  try {
    const jobs = await runJobCycle({ owner, limit: config.workerConcurrency });
    const outbox = await runOutboxCycle({ owner, limit: config.workerConcurrency * 2 });
    if (jobs.claimed > 0 || outbox.claimed > 0) {
      logger.info({ jobs, outbox }, 'worker cycle');
    }
  } catch (err) {
    logger.error({ err: err?.message }, 'worker cycle error');
  }
}

export async function startWorker() {
  if (!config.workerEnabled && !config.isDev && !config.isTest) {
    throw new Error('WORKER_ENABLED must be true to run the worker in this environment');
  }
  await connectDb();
  logger.info({
    worker: config.workerId, handlers: listJobHandlers(), outbox: listOutboxHandlers(),
    pollMs: config.workerPollMs, concurrency: config.workerConcurrency,
  }, 'worker started');
  const owner = config.workerId;
  const timer = setInterval(() => { tick(owner); }, config.workerPollMs);
  await tick(owner);

  async function shutdown(signal) {
    if (stopping) return;
    stopping = true;
    logger.info({ signal }, 'worker shutting down');
    clearInterval(timer);
    try {
      await disconnectDb();
    } catch { /* already closed */ }
    process.exit(0);
  }
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startWorker().catch((err) => {
  logger.error({ err: err?.message }, 'worker failed to start');
  process.exit(1);
});

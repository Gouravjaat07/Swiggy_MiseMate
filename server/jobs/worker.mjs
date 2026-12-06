// Always-on worker process: `npm run worker`.
// The same bounded cycle runtime is also used by the optional scheduled HTTP trigger.
import 'dotenv/config';
import { connectDb, disconnectDb } from '../shared/db/connect.mjs';
import { config } from '../config/env.mjs';
import { logger } from '../shared/logger/logger.mjs';
import { runWorkerCycle, getWorkerHandlerLists } from './workerRuntime.mjs';

let stopping = false;
let activeTick = null;

async function tick(owner) {
  if (stopping || activeTick) return;
  activeTick = runWorkerCycle({ owner, limit: config.workerConcurrency })
    .catch((err) => {
      logger.error({ err: err?.message, code: err?.code }, 'worker cycle error');
    })
    .finally(() => { activeTick = null; });
  await activeTick;
}

export async function startWorker() {
  if (!config.workerEnabled && !config.isDev && !config.isTest) {
    throw new Error('WORKER_ENABLED must be true to run the worker in this environment');
  }
  await connectDb();
  const handlers = getWorkerHandlerLists();
  logger.info({
    worker: config.workerId, handlers: handlers.jobs, outbox: handlers.outbox,
    pollMs: config.workerPollMs, concurrency: config.workerConcurrency,
  }, 'worker started');

  const owner = config.workerId;
  const timer = setInterval(() => { void tick(owner); }, config.workerPollMs);

  async function shutdown(signal) {
    if (stopping) return;
    stopping = true;
    logger.info({ signal }, 'worker shutting down');
    clearInterval(timer);
    try {
      await activeTick;
      await disconnectDb();
    } catch (err) {
      logger.warn({ err: err?.message }, 'worker shutdown cleanup warning');
    }
    process.exit(0);
  }
  process.on('SIGINT', () => { void shutdown('SIGINT'); });
  process.on('SIGTERM', () => { void shutdown('SIGTERM'); });

  await tick(owner);
}

startWorker().catch((err) => {
  logger.error({ err: err?.message, code: err?.code }, 'worker failed to start');
  process.exit(1);
});

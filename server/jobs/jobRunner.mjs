import { claimDueJobs, completeJob, failJob } from './leaseManager.mjs';
import { getJobHandler } from './registry.mjs';
import { isRetryableError, backoffMs } from './retryPolicy.mjs';
import { OutboxEvent } from '../shared/outbox/outbox.model.mjs';
import { getOutboxHandlers } from './registry.mjs';
import { config } from '../config/env.mjs';
import { logger } from '../shared/logger/logger.mjs';

export async function runJobCycle({ owner, limit }) {
  const jobs = await claimDueJobs({ owner, limit });
  const stats = { claimed: jobs.length, succeeded: 0, retried: 0, blocked: 0, dead: 0 };
  for (const job of jobs) {
    const handler = getJobHandler(job.jobType);
    if (!handler) {
      // eslint-disable-next-line no-await-in-loop
      await failJob(job, job.leaseToken, owner, { retryable: false, errorCode: 'JOB_NOT_REPLAYABLE', errorMessage: `No handler for ${job.jobType}` });
      stats.blocked += 1;
      continue;
    }
    try {
      // eslint-disable-next-line no-await-in-loop
      await handler(job);
      // eslint-disable-next-line no-await-in-loop
      const done = await completeJob(job._id, job.leaseToken, owner);
      if (done) stats.succeeded += 1;
      else stats.blocked += 1; // lease lost mid-run; another worker owns it now
    } catch (err) {
      const retryable = isRetryableError(err);
      // eslint-disable-next-line no-await-in-loop
      const outcome = await failJob(job, job.leaseToken, owner, {
        retryable,
        nextAttemptAt: new Date(Date.now() + backoffMs((job.attempts || 0) + 1)),
        errorCode: err?.code || 'WORKER_ERROR',
        errorMessage: err?.message || 'job failed',
      });
      if (outcome === 'FAILED_RETRYABLE') stats.retried += 1;
      else if (outcome === 'DEAD') stats.dead += 1;
      else stats.blocked += 1;
      logger.warn({ jobType: job.jobType, aggregateId: job.aggregateId, outcome, code: err?.code }, 'job attempt finished');
    }
  }
  return stats;
}

export async function runOutboxCycle({ owner, limit }) {
  const now = new Date();
  const leaseUntil = new Date(now.getTime() + config.workerLeaseMs);
  const candidates = await OutboxEvent.find({
    $or: [
      { state: 'PENDING', nextAttemptAt: { $lte: now } },
      { state: 'PROCESSING', $or: [{ leaseUntil: { $lte: now } }, { leaseUntil: null }, { leaseUntil: { $exists: false } }] },
    ],
  }).sort({ createdAt: 1 }).limit(limit).select('_id').lean().exec();

  const stats = { claimed: 0, processed: 0, retried: 0, dead: 0, blocked: 0 };
  for (const c of candidates) {
    // eslint-disable-next-line no-await-in-loop
    const evt = await OutboxEvent.findOneAndUpdate(
      {
        _id: c._id,
        $or: [
          { state: 'PENDING', nextAttemptAt: { $lte: now }, $or: [{ leaseOwner: null }, { leaseUntil: { $lte: now } }, { leaseUntil: null }] },
          { state: 'PROCESSING', $or: [{ leaseUntil: { $lte: now } }, { leaseUntil: null }, { leaseUntil: { $exists: false } }] },
        ],
      },
      { $set: { state: 'PROCESSING', leaseOwner: owner, leaseUntil } },
      { returnDocument: 'after' },
    ).exec();
    if (!evt) continue;
    stats.claimed += 1;
    const handlers = getOutboxHandlers(evt.eventType);
    try {
      for (const h of handlers) {
        // eslint-disable-next-line no-await-in-loop
        await h(evt);
      }
      // eslint-disable-next-line no-await-in-loop
      const completed = await OutboxEvent.updateOne(
        { _id: evt._id, state: 'PROCESSING', leaseOwner: owner },
        { $set: { state: 'PROCESSED', processedAt: new Date(), leaseOwner: null, leaseUntil: null } },
      ).exec();
      if (completed.modifiedCount > 0) stats.processed += 1;
      else stats.blocked += 1; // lease was reclaimed before this worker could finalize
    } catch (err) {
      const attempts = (evt.attempts || 0) + 1;
      const retryable = isRetryableError(err) && attempts < config.workerMaxAttempts;
      // eslint-disable-next-line no-await-in-loop
      const failed = await OutboxEvent.updateOne(
        { _id: evt._id, state: 'PROCESSING', leaseOwner: owner },
        {
          $set: {
            state: retryable ? 'PENDING' : 'DEAD',
            attempts,
            nextAttemptAt: new Date(Date.now() + backoffMs(attempts)),
            lastErrorCode: err?.code || 'OUTBOX_ERROR',
            leaseOwner: null, leaseUntil: null,
          },
        },
      ).exec();
      if (failed.modifiedCount === 0) stats.blocked += 1;
      else if (retryable) stats.retried += 1;
      else stats.dead += 1;
    }
  }
  return stats;
}

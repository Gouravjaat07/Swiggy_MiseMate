import { randomBytes } from 'node:crypto';
import { ScheduledJob } from './scheduledJob.model.mjs';
import { config } from '../config/env.mjs';

// Atomic conditional claim: at most one worker owns a job at a time.
export async function claimDueJobs({ owner, limit, now = new Date() }) {
  const leaseMs = config.workerLeaseMs;
  const leaseUntil = new Date(now.getTime() + leaseMs);
  // Candidates: scheduled/retryable and due (including expired leases).
  const candidates = await ScheduledJob.find({
    state: { $in: ['SCHEDULED', 'FAILED_RETRYABLE'] },
    $and: [
      { $or: [{ nextAttemptAt: { $lte: now } }, { leaseUntil: { $lte: now } }] },
      { dueAt: { $lte: now } },
    ],
  }).sort({ nextAttemptAt: 1 }).limit(limit).select('_id').lean().exec();

  const claimed = [];
  for (const c of candidates) {
    const token = randomBytes(16).toString('hex');
    // eslint-disable-next-line no-await-in-loop
    const doc = await ScheduledJob.findOneAndUpdate(
      {
        _id: c._id,
        state: { $in: ['SCHEDULED', 'FAILED_RETRYABLE'] },
        dueAt: { $lte: now },
        $or: [
          { leaseOwner: null },
          { leaseUntil: { $lte: now } },
          { leaseUntil: null },
        ],
      },
      { $set: { state: 'LEASED', leaseOwner: owner, leaseToken: token, leaseUntil } },
      { returnDocument: 'after' },
    ).exec();
    if (doc) claimed.push(doc);
  }
  return claimed;
}

export async function releaseLease(jobId, token, owner) {
  // Only the lease holder can release; expired leases are left for recovery.
  await ScheduledJob.updateOne(
    { _id: jobId, leaseToken: token, leaseOwner: owner, state: 'LEASED' },
    { $set: { state: 'SCHEDULED', leaseOwner: null, leaseToken: null, leaseUntil: null } },
  ).exec();
}

export async function completeJob(jobId, token, owner) {
  const doc = await ScheduledJob.findOneAndUpdate(
    { _id: jobId, leaseToken: token, leaseOwner: owner, state: 'LEASED' },
    { $set: { state: 'SUCCEEDED', completedAt: new Date(), leaseOwner: null, leaseToken: null, leaseUntil: null } },
    { returnDocument: 'after' },
  ).exec();
  return !!doc;
}

export async function failJob(job, token, owner, { retryable, nextAttemptAt, errorCode, errorMessage }) {
  const attempts = (job.attempts || 0) + 1;
  if (!retryable || attempts >= (job.maxAttempts || config.workerMaxAttempts)) {
    await ScheduledJob.updateOne(
      { _id: job._id, leaseToken: token, leaseOwner: owner },
      {
        $set: {
          state: retryable ? 'DEAD' : 'BLOCKED',
          attempts, lastErrorCode: errorCode || 'UNKNOWN', lastErrorMessage: (errorMessage || '').slice(0, 500),
          leaseOwner: null, leaseToken: null, leaseUntil: null,
          deadLetteredAt: retryable ? new Date() : null,
        },
      },
    ).exec();
    return retryable ? 'DEAD' : 'BLOCKED';
  }
  await ScheduledJob.updateOne(
    { _id: job._id, leaseToken: token, leaseOwner: owner },
    {
      $set: {
        state: 'FAILED_RETRYABLE', attempts, nextAttemptAt,
        lastErrorCode: errorCode || 'UNKNOWN', lastErrorMessage: (errorMessage || '').slice(0, 500),
        leaseOwner: null, leaseToken: null, leaseUntil: null,
      },
    },
  ).exec();
  return 'FAILED_RETRYABLE';
}

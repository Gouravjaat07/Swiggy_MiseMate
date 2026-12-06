import { createHash } from 'node:crypto';
import { IdempotencyKey } from './keys.model.mjs';
import { AppError, validationError } from '../errors/AppError.mjs';

const IN_PROGRESS_TTL_MS = 60_000;
const RECORD_TTL_MS = 24 * 3_600_000;

export function hashBody(body) {
  const canonical = JSON.stringify(body ?? null);
  return createHash('sha256').update(canonical, 'utf8').digest('hex');
}

export function requireIdempotencyKey(req) {
  const key = req.headers['idempotency-key'];
  if (!key || typeof key !== 'string' || key.length < 8 || key.length > 128) {
    throw validationError('This operation requires an Idempotency-Key header (8-128 chars).');
  }
  return key;
}

// Returns { replay: null } when the caller should execute, or { replay: {status, body} }.
// Marks COMPLETED/FAILED via the returned finish() — call inside the tx when possible.
export async function beginIdempotent({ userId, scope, key, body, session = null }) {
  const bodyHash = hashBody(body);
  const now = new Date();
  try {
    await IdempotencyKey.create([{
      userId, scope, key, bodyHash, state: 'IN_PROGRESS',
      leaseUntil: new Date(now.getTime() + IN_PROGRESS_TTL_MS),
      expiresAt: new Date(now.getTime() + RECORD_TTL_MS),
    }], session ? { session } : {});
    return { replay: null, finish: makeFinish(userId, scope, key, session) };
  } catch (err) {
    if (err?.code !== 11000) throw err;
  }
  const existing = await IdempotencyKey.findOne({ userId, scope, key }).session(session || null).exec();
  if (!existing) throw new AppError('CONFLICT', 'Duplicate request is being processed. Retry shortly.', { retryable: true });
  if (existing.bodyHash !== bodyHash) {
    throw new AppError('IDEMPOTENCY_KEY_REUSED', 'This idempotency key was already used with a different request body.', { retryable: false });
  }
  if (existing.state === 'COMPLETED') {
    return { replay: { status: existing.responseStatus, body: existing.responseBody }, finish: async () => {} };
  }
  if (existing.state === 'FAILED') {
    throw new AppError('CONFLICT', 'This operation already failed. Use a new idempotency key to retry.', { retryable: false });
  }
  // IN_PROGRESS: stale leases can be taken over, fresh ones must wait.
  if (existing.leaseUntil && existing.leaseUntil > now) {
    throw new AppError('CONFLICT', 'Duplicate request is being processed. Retry shortly.', { retryable: true });
  }
  await IdempotencyKey.updateOne(
    { _id: existing._id, state: 'IN_PROGRESS' },
    { $set: { leaseUntil: new Date(now.getTime() + IN_PROGRESS_TTL_MS) } },
    session ? { session } : {},
  ).exec();
  return { replay: null, finish: makeFinish(userId, scope, key, session) };
}

function makeFinish(userId, scope, key, session) {
  return async (ok, status, body) => {
    await IdempotencyKey.updateOne(
      { userId, scope, key },
      { $set: { state: ok ? 'COMPLETED' : 'FAILED', responseStatus: status, responseBody: ok ? body : null } },
      session ? { session } : {},
    ).exec();
  };
}

import mongoose from 'mongoose';
import { isDbConnected } from './connect.mjs';
import { dependencyUnavailable } from '../errors/AppError.mjs';

export function requireDb() {
  if (!isDbConnected()) throw dependencyUnavailable('The database is not available right now. Please try again shortly.');
}

function isStandaloneError(err) {
  return /replica set|Transaction numbers are only allowed/i.test(err?.message || '');
}

// Runs fn(session) inside a transaction. On a standalone (non-replica-set)
// dev database, transparently retries once without a transaction so local
// development works; Atlas/production always uses real transactions.
export async function withTransaction(fn) {
  requireDb();
  const session = await mongoose.startSession();
  try {
    let result;
    try {
      await session.withTransaction(async () => {
        result = await fn(session);
      });
    } catch (err) {
      if (isStandaloneError(err)) {
        result = await fn(null);
      } else {
        throw err;
      }
    }
    return result;
  } finally {
    await session.endSession();
  }
}

export const sessionOpt = (session) => (session ? { session } : {});

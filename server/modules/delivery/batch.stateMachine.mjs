import { AppError } from '../../shared/errors/AppError.mjs';

export const BATCH_TRANSITIONS = Object.freeze({
  OPEN: ['CLOSING', 'CANCELLED'],
  CLOSING: ['LOCKED', 'CANCELLED'],
  LOCKED: ['PREPARING', 'CANCELLED'],
  PREPARING: ['READY', 'FAILED'],
  READY: ['AT_DROP_POINT', 'FAILED'],
  AT_DROP_POINT: ['COMPLETED', 'PARTIAL'],
  COMPLETED: [],
  PARTIAL: [],
  FAILED: [],
  CANCELLED: [],
});

export function assertBatchTransition(from, to) {
  if (!(BATCH_TRANSITIONS[from] || []).includes(to)) {
    throw new AppError('BATCH_STATE_CONFLICT', `Illegal batch transition from ${from} to ${to}.`, { retryable: false });
  }
}

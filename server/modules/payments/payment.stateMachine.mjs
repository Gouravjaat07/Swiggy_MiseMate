import { AppError } from '../../shared/errors/AppError.mjs';

// Pure transition tables. UI/workers request actions; only these edges are legal.
export const PAYMENT_TRANSITIONS = Object.freeze({
  INITIATED: ['PENDING', 'CANCELLED'],
  PENDING: ['SUCCEEDED', 'FAILED', 'CANCELLED'],
  SUCCEEDED: ['PARTIALLY_REFUNDED', 'REFUNDED'],
  PARTIALLY_REFUNDED: ['PARTIALLY_REFUNDED', 'REFUNDED'],
  FAILED: [],
  CANCELLED: [],
  REFUNDED: [],
});

export const MANDATE_TRANSITIONS = Object.freeze({
  ACTIVE: ['SUSPENDED', 'REVOKED', 'EXPIRED'],
  SUSPENDED: ['ACTIVE', 'REVOKED', 'EXPIRED'],
  REVOKED: [],
  EXPIRED: [],
});

export function assertTransition(table, from, to) {
  const allowed = table[from] || [];
  if (!allowed.includes(to)) {
    throw new AppError('STATE_CONFLICT', `Illegal transition from ${from} to ${to}.`, { retryable: false });
  }
}

export function canTransition(table, from, to) {
  return (table[from] || []).includes(to);
}

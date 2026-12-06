import { AppError } from '../../shared/errors/AppError.mjs';

export const ORDER_TRANSITIONS = Object.freeze({
  CREATED: ['VALIDATING', 'CANCELLED'],
  VALIDATING: ['PAYMENT_PENDING', 'VALIDATION_FAILED', 'ITEM_UNAVAILABLE', 'RESTAURANT_UNAVAILABLE', 'CANCELLED'],
  PAYMENT_PENDING: ['CONFIRMED', 'PAYMENT_FAILED', 'SUBMISSION_UNKNOWN', 'CANCELLED'],
  SUBMISSION_UNKNOWN: ['CONFIRMED', 'PAYMENT_FAILED', 'CANCELLED'],
  CONFIRMED: ['PREPARING', 'CANCEL_REQUESTED', 'CANCELLED'],
  CANCEL_REQUESTED: ['CANCELLED', 'PREPARING'],
  PREPARING: ['READY', 'CANCELLED'],
  READY: ['PICKED_UP', 'CANCELLED'],
  PICKED_UP: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
  VALIDATION_FAILED: [],
  PAYMENT_FAILED: [],
  ITEM_UNAVAILABLE: [],
  RESTAURANT_UNAVAILABLE: [],
});

export const TERMINAL_ORDER_STATES = Object.freeze([
  'DELIVERED', 'CANCELLED', 'VALIDATION_FAILED', 'PAYMENT_FAILED',
  'ITEM_UNAVAILABLE', 'RESTAURANT_UNAVAILABLE',
]);

// Single demo step forward (used by the advance command + lifecycle worker).
export const ORDER_ADVANCE = Object.freeze({
  CONFIRMED: 'PREPARING',
  PREPARING: 'READY',
  READY: 'PICKED_UP',
  PICKED_UP: 'DELIVERED',
});

export function assertOrderTransition(from, to) {
  if (!(ORDER_TRANSITIONS[from] || []).includes(to)) {
    throw new AppError('ORDER_STATE_CONFLICT', `Illegal order transition from ${from} to ${to}.`, { retryable: false });
  }
}

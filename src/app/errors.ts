import { ApiError } from '../api/client';

/** Stable backend error code -> i18n message key. Unknown codes fall back. */
const CODE_KEYS: Record<string, string> = {
  VALIDATION_ERROR: 'errors.validation',
  UNAUTHENTICATED: 'errors.sessionExpired',
  FORBIDDEN: 'errors.forbidden',
  NOT_FOUND: 'errors.notFound',
  CONFLICT: 'errors.conflict',
  STATE_CONFLICT: 'errors.stateConflict',
  PLAN_VERSION_CONFLICT: 'errors.stalePlan',
  IDEMPOTENCY_KEY_REUSED: 'errors.duplicateRequest',
  POLICY_VIOLATION: 'errors.policy',
  ALLERGEN_DATA_UNKNOWN: 'errors.allergenUnknown',
  BUDGET_EXCEEDED: 'errors.budgetExceeded',
  ORDER_NOT_ELIGIBLE: 'errors.orderNotEligible',
  ORDER_ALREADY_EXISTS: 'errors.orderExists',
  ORDER_CANCEL_NOT_ALLOWED: 'errors.cancelNotAllowed',
  ORDER_STATE_CONFLICT: 'errors.orderState',
  ORDER_PRICE_CHANGED: 'errors.priceChanged',
  PAYMENT_NOT_FOUND: 'errors.paymentMissing',
  PAYMENT_NOT_PENDING: 'errors.paymentNotPending',
  PAYMENT_ALREADY_RESOLVED: 'errors.paymentResolved',
  PAYMENT_SIMULATION_INVALID: 'errors.simulationInvalid',
  PAYMENT_REFUND_NOT_ALLOWED: 'errors.refundNotAllowed',
  PAYMENT_REFUND_LIMIT_EXCEEDED: 'errors.refundLimit',
  MANDATE_NOT_ACTIVE: 'errors.mandateInactive',
  MANDATE_CAP_EXCEEDED: 'errors.mandateCap',
  MANDATE_CONSENT_REQUIRED: 'errors.mandateConsent',
  MANDATE_REVOKED: 'errors.mandateRevoked',
  AUTO_ORDER_DISABLED: 'errors.autoOrderOff',
  AUTO_ORDER_CONSENT_REQUIRED: 'errors.autoOrderConsent',
  AUTO_ORDER_JOB_BLOCKED: 'errors.autoOrderBlocked',
  SLOT_NOT_AVAILABLE: 'errors.slotGone',
  SLOT_CUTOFF_PASSED: 'errors.slotCutoff',
  SLOT_CAPACITY_FULL: 'errors.slotFull',
  SLOT_DUPLICATE_MEMBERSHIP: 'errors.slotDuplicate',
  SLOT_JOIN_NOT_ALLOWED: 'errors.slotJoin',
  PICKUP_CODE_INVALID: 'errors.pickupInvalid',
  PICKUP_CODE_EXPIRED: 'errors.pickupExpired',
  PICKUP_CODE_ALREADY_USED: 'errors.pickupUsed',
  PICKUP_ATTEMPTS_EXCEEDED: 'errors.pickupAttempts',
  BATCH_STATE_CONFLICT: 'errors.batchState',
  STREAK_PAUSE_LIMIT_EXCEEDED: 'errors.pauseLimit',
  REWARD_NOT_ELIGIBLE: 'errors.rewardLocked',
  REWARD_ALREADY_CLAIMED: 'errors.rewardClaimed',
  COUPON_EXPIRED: 'errors.couponExpired',
  COUPON_USAGE_LIMIT_EXCEEDED: 'errors.couponLimit',
  JOB_NOT_REPLAYABLE: 'errors.jobReplay',
  JOB_LEASE_CONFLICT: 'errors.jobLease',
  SUPPORT_TICKET_NOT_FOUND: 'errors.ticketMissing',
  RATE_LIMITED: 'errors.rateLimited',
  INTERNAL_ERROR: 'errors.server',
  DEPENDENCY_UNAVAILABLE: 'errors.unavailable',
  NETWORK_ERROR: 'errors.offline',
  REQUEST_CANCELLED: 'errors.cancelled',
};

export function errorMessageKey(code: string | undefined | null): string {
  if (code && CODE_KEYS[code]) return CODE_KEYS[code];
  return 'errors.generic';
}

export interface ResolvedError {
  key: string;
  code: string;
  retryable: boolean;
  status: number;
}

export function resolveApiError(err: unknown): ResolvedError {
  if (err instanceof ApiError) {
    return {
      key: errorMessageKey(err.code),
      code: err.code || 'INTERNAL_ERROR',
      retryable: err.retryable,
      status: err.status,
    };
  }
  if (err instanceof Error && err.message === 'Failed to fetch') {
    return { key: 'errors.offline', code: 'NETWORK_ERROR', retryable: true, status: 0 };
  }
  return { key: 'errors.generic', code: 'INTERNAL_ERROR', retryable: false, status: 0 };
}

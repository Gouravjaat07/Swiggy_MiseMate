// Stable API error codes and HTTP status mapping.
export const ERROR_CODES = Object.freeze({
  VALIDATION_ERROR: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  STATE_CONFLICT: 409,
  PLAN_VERSION_CONFLICT: 409,
  IDEMPOTENCY_KEY_REUSED: 409,
  POLICY_VIOLATION: 422,
  ALLERGEN_DATA_UNKNOWN: 422,
  BUDGET_EXCEEDED: 422,
  ORDER_NOT_ELIGIBLE: 422,
  ORDER_CANCEL_NOT_ALLOWED: 422,
  ORDER_PRICE_CHANGED: 422,
  PAYMENT_NOT_PENDING: 422,
  PAYMENT_SIMULATION_INVALID: 422,
  PAYMENT_REFUND_NOT_ALLOWED: 422,
  PAYMENT_REFUND_LIMIT_EXCEEDED: 422,
  MANDATE_NOT_ACTIVE: 422,
  MANDATE_CAP_EXCEEDED: 422,
  MANDATE_CONSENT_REQUIRED: 422,
  MANDATE_REVOKED: 422,
  AUTO_ORDER_DISABLED: 422,
  AUTO_ORDER_CONSENT_REQUIRED: 422,
  AUTO_ORDER_JOB_BLOCKED: 422,
  SLOT_NOT_AVAILABLE: 422,
  SLOT_CUTOFF_PASSED: 422,
  SLOT_JOIN_NOT_ALLOWED: 422,
  PICKUP_CODE_INVALID: 422,
  PICKUP_CODE_EXPIRED: 422,
  STREAK_PAUSE_LIMIT_EXCEEDED: 422,
  REWARD_NOT_ELIGIBLE: 422,
  COUPON_EXPIRED: 422,
  PAYMENT_NOT_FOUND: 404,
  SUPPORT_TICKET_NOT_FOUND: 404,
  ORDER_ALREADY_EXISTS: 409,
  ORDER_STATE_CONFLICT: 409,
  PAYMENT_ALREADY_RESOLVED: 409,
  SLOT_CAPACITY_FULL: 409,
  SLOT_DUPLICATE_MEMBERSHIP: 409,
  BATCH_STATE_CONFLICT: 409,
  PICKUP_CODE_ALREADY_USED: 409,
  REWARD_ALREADY_CLAIMED: 409,
  COUPON_USAGE_LIMIT_EXCEEDED: 409,
  JOB_NOT_REPLAYABLE: 409,
  JOB_LEASE_CONFLICT: 409,
  PICKUP_ATTEMPTS_EXCEEDED: 429,
  RATE_LIMITED: 429,
  INTERNAL_ERROR: 500,
  DEPENDENCY_UNAVAILABLE: 503,
});

export class AppError extends Error {
  constructor(code, message, options = {}) {
    super(message || code);
    this.name = 'AppError';
    this.code = ERROR_CODES[code] ? code : 'INTERNAL_ERROR';
    this.status = ERROR_CODES[this.code] ?? 500;
    this.retryable = options.retryable ?? (this.status === 429 || this.status >= 500);
    this.details = options.details ?? [];
  }
}

export function validationError(message, details = []) {
  return new AppError('VALIDATION_ERROR', message, { details, retryable: false });
}
export function unauthenticated(message = 'Authentication required.') {
  return new AppError('UNAUTHENTICATED', message, { retryable: false });
}
export function forbidden(message = 'You do not have permission to perform this action.') {
  return new AppError('FORBIDDEN', message, { retryable: false });
}
export function notFound(message = 'The requested resource was not found.') {
  return new AppError('NOT_FOUND', message, { retryable: false });
}
export function conflict(code, message, details = []) {
  return new AppError(code, message, { details, retryable: false });
}
export function policyViolation(message, details = []) {
  return new AppError('POLICY_VIOLATION', message, { details, retryable: false });
}
export function dependencyUnavailable(message = 'A required service is temporarily unavailable.') {
  return new AppError('DEPENDENCY_UNAVAILABLE', message, { retryable: true });
}

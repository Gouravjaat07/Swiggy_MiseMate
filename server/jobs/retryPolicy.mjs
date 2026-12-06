// Bounded retry classification. Hard policy errors never retry; transient
// infrastructure errors retry with exponential backoff + jitter.
const NON_RETRYABLE = new Set([
  'VALIDATION_ERROR', 'UNAUTHENTICATED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT',
  'STATE_CONFLICT', 'PLAN_VERSION_CONFLICT', 'IDEMPOTENCY_KEY_REUSED',
  'POLICY_VIOLATION', 'ALLERGEN_DATA_UNKNOWN', 'BUDGET_EXCEEDED',
  'ORDER_NOT_ELIGIBLE', 'ORDER_ALREADY_EXISTS', 'ORDER_STATE_CONFLICT',
  'ORDER_CANCEL_NOT_ALLOWED', 'ORDER_PRICE_CHANGED',
  'PAYMENT_NOT_PENDING', 'PAYMENT_ALREADY_RESOLVED',
  'PAYMENT_SIMULATION_INVALID', 'PAYMENT_REFUND_NOT_ALLOWED',
  'PAYMENT_REFUND_LIMIT_EXCEEDED', 'MANDATE_NOT_ACTIVE', 'MANDATE_CAP_EXCEEDED',
  'MANDATE_CONSENT_REQUIRED', 'MANDATE_REVOKED', 'AUTO_ORDER_DISABLED',
  'AUTO_ORDER_CONSENT_REQUIRED', 'AUTO_ORDER_JOB_BLOCKED', 'SLOT_NOT_AVAILABLE',
  'SLOT_CUTOFF_PASSED', 'SLOT_JOIN_NOT_ALLOWED', 'SLOT_CAPACITY_FULL',
  'SLOT_DUPLICATE_MEMBERSHIP', 'BATCH_STATE_CONFLICT', 'PICKUP_CODE_INVALID',
  'PICKUP_CODE_EXPIRED', 'PICKUP_CODE_ALREADY_USED', 'PICKUP_ATTEMPTS_EXCEEDED',
  'STREAK_PAUSE_LIMIT_EXCEEDED', 'REWARD_NOT_ELIGIBLE',
  'REWARD_ALREADY_CLAIMED', 'COUPON_EXPIRED', 'COUPON_USAGE_LIMIT_EXCEEDED',
  'JOB_NOT_REPLAYABLE', 'PAYMENT_NOT_FOUND', 'SUPPORT_TICKET_NOT_FOUND',
]);

export function isRetryableError(err) {
  if (!err) return false;
  if (err.code && NON_RETRYABLE.has(err.code)) return false;
  if (err.status && err.status >= 400 && err.status < 500 && err.status !== 429) return false;
  return true;
}

export function backoffMs(attempt, baseMs = 2000, maxMs = 300000, jitterRatio = 0.25) {
  const exp = Math.min(maxMs, baseMs * 2 ** Math.max(0, attempt - 1));
  const jitter = exp * jitterRatio * (Math.random() * 2 - 1);
  return Math.max(500, Math.round(exp + jitter));
}

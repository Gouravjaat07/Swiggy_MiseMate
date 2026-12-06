# Phase 2 State Machines

All tables live in server domain modules (`*.stateMachine.mjs`) and are the
single authority. Routes/workers request actions; illegal edges → 409.

## Payment — `payment.stateMachine.mjs`

```
INITIATED -> PENDING | CANCELLED
PENDING -> SUCCEEDED | FAILED | CANCELLED
SUCCEEDED -> PARTIALLY_REFUNDED | REFUNDED
PARTIALLY_REFUNDED -> PARTIALLY_REFUNDED | REFUNDED
FAILED, CANCELLED, REFUNDED: terminal
```

Failed attempts never become successful; a retry is a new attempt with a new
idempotency identity. Refunds only against SUCCEEDED/PARTIALLY_REFUNDED with
cumulative-limit checks.

## Mandate — `payment.stateMachine.mjs`

```
ACTIVE -> SUSPENDED | REVOKED | EXPIRED
SUSPENDED -> ACTIVE | REVOKED | EXPIRED
REVOKED, EXPIRED: terminal
```

Revocation frees the partial-unique slot so a fresh mandate can be created;
a revoked mandate itself can never be reused.

## Order — `order.stateMachine.mjs`

```
CREATED -> VALIDATING | CANCELLED
VALIDATING -> PAYMENT_PENDING | VALIDATION_FAILED | ITEM_UNAVAILABLE
            | RESTAURANT_UNAVAILABLE | CANCELLED
PAYMENT_PENDING -> CONFIRMED | PAYMENT_FAILED | SUBMISSION_UNKNOWN | CANCELLED
SUBMISSION_UNKNOWN -> CONFIRMED | PAYMENT_FAILED | CANCELLED
CONFIRMED -> PREPARING | CANCEL_REQUESTED | CANCELLED
CANCEL_REQUESTED -> CANCELLED | PREPARING
PREPARING -> READY | CANCELLED
READY -> PICKED_UP | CANCELLED
PICKED_UP -> DELIVERED
DELIVERED, CANCELLED, *_FAILED, *_UNAVAILABLE: terminal
```

Advance map: CONFIRMED→PREPARING→READY→PICKED_UP→DELIVERED. `PICKED_UP` for
slot orders requires a consumed pickup verification. Payment and order states
are separate fields linked by reference.

## Batch — `batch.stateMachine.mjs`

```
OPEN -> CLOSING | CANCELLED
CLOSING -> LOCKED | CANCELLED
LOCKED -> PREPARING | CANCELLED
PREPARING -> READY | FAILED
READY -> AT_DROP_POINT | FAILED
AT_DROP_POINT -> COMPLETED | PARTIAL
COMPLETED, PARTIAL, FAILED, CANCELLED: terminal
```

Joins/leaves only in OPEN (and before cutoff). The worker moves OPEN→CLOSING→
LOCKED at cutoff (below-minimum batches go CANCELLED); admin advances the
rest through audited transitions.

## Membership — status field (`delivery.service.mjs`)

`ACTIVE -> LEFT | CANCELLED`. Records are never deleted; counters stay
consistent via atomic `$inc` paired with the status write.

## Auto-Order settings

`enabled` boolean + `disabledAt`; disabling cancels `SCHEDULED`/
`FAILED_RETRYABLE` jobs. Leased jobs re-check settings before acting.

## Scheduled jobs — `leaseManager.mjs`

`SCHEDULED -> LEASED -> SUCCEEDED | FAILED_RETRYABLE | BLOCKED | DEAD`
(`FAILED_RETRYABLE -> LEASED` on reclaim; `* -> CANCELLED` on disable;
admin replay resets `DEAD|BLOCKED|FAILED_RETRYABLE|CANCELLED -> SCHEDULED`).
Claims are atomic conditional updates on `(state, dueAt, lease)`; completion
requires the matching lease token.

## Outbox — `jobRunner.mjs`

`PENDING -> PROCESSING -> PROCESSED | PENDING (retry) | DEAD`.
Handlers are idempotent (unique event keys / CAS transitions).

## Support tickets — `supportTicket.model.mjs`

```
OPEN -> IN_PROGRESS | WAITING_FOR_USER | RESOLVED | CLOSED
IN_PROGRESS -> WAITING_FOR_USER | RESOLVED | CLOSED
WAITING_FOR_USER -> IN_PROGRESS | RESOLVED | CLOSED
RESOLVED -> CLOSED | OPEN
CLOSED: terminal
```

## Reward claims

`CLAIMED -> REDEEMED | EXPIRED` (forward-only; duplicates blocked by unique
`user+coupon+orderRef`).

# Phase 2 API Reference

Base `/api/v1`, Phase 1 envelopes. Mutations marked 🔑 require an
`Idempotency-Key` header (8–128 chars); same key + changed body → 409
`IDEMPOTENCY_KEY_REUSED`. All routes use per-route auth; unknown paths 404.

## Payments — `/payments` (auth)

- `GET /methods` — active demo methods.
- `POST /methods` — `{ methodType: DEMO_WALLET|DEMO_UPI, nickname }`. Strict:
  `cardNumber`/`cvv`/`upiPin`/etc. are rejected (400).
- `GET /mandates/current` — active/suspended mandate or null.
- `POST /mandates` — `{ paymentMethodId, daily/weekly/monthly/perOrderCapPaise,
  consentVersion, consentConfirmed: true }` → 201 + demo disclosure. Duplicate
  active mandate → 409.
- `POST /mandates/:id/revoke|suspend|activate` — `{ reason? }`.
- `GET /history` — paginated mock payments.
- `POST /:paymentId/simulate` — `{ scenario: SUCCESS|FAILURE }` resolves a
  PENDING attempt; emits payment outcome outbox.
- `POST /:paymentId/refund-simulate` 🔑 — `{ amountPaise, reasonCode }`;
  cumulative refunds cannot exceed paid amount.

## Orders — `/orders` (auth)

- `GET /orders?cursor=&limit=&status=` — cursor pagination, owner-scoped.
- `POST /orders` 🔑 — `{ planId, mealSlotId, deliveryMode, deliverySlotId?,
  paymentMethodId, couponCode?, quantity?, submissionMode? }` → 201
  `{ order, payment, pickupCode }`. Full server revalidation (plan, slot,
  catalog, diet, allergy, price tolerance 10%, budgets, mandate).
- `GET /orders/:orderId`, `GET /orders/:orderId/timeline`.
- `POST /orders/:orderId/cancel` 🔑 — cancels + voids/refunds payment,
  invalidates pickup, leaves batch.
- `POST /orders/:orderId/advance` — one legal forward step (demo stepper).
- `POST /orders/:orderId/reconcile` — resolve `SUBMISSION_UNKNOWN` from
  persisted evidence only.

## Delivery (auth)

- `GET /campus-slots?date=&mealType=` — active slots + live batch fill.
- `POST /campus-slots/:slotId/join` 🔑 — `{ orderId }` → 200 + raw pickup
  code (once). Full → 409 `SLOT_CAPACITY_FULL`.
- `POST /campus-slots/:slotId/leave` 🔑 — `{ orderId }`, before cutoff/lock.
- `GET /batches/:batchId` — member view (admin sees member list).
- `POST /batches/:batchId/verify-pickup` — `{ orderId, code }` (rate-limited).
- `POST /batches/:batchId/regenerate-code` — `{ orderId }` rotates the code.

## Auto-Order — `/auto-order` (auth)

- `GET /settings` — `{ settings, pendingJobs }`.
- `POST /enable` — `{ mandateId, consentVersion, consentConfirmed: true,
  caps:{...}, paymentScenario?, leadMinutesBeforeMeal? }`. Caps cannot exceed
  mandate caps. Schedules durable jobs (stable identities; re-enable adds 0).
- `POST /disable` — `{ reason? }` cancels schedulable jobs, returns summary.

## Streaks & rewards (auth)

- `GET /streaks` — recomputed `{ streak, today, timeZone, events, pauses }`.
- `POST /streaks/pauses` — `{ serviceDate, reason }` (≤5/month, no backdate).
- `POST /streaks/self-report` — `{ serviceDate }` (7-day window, labelled).
- `GET /rewards` — coupons with server-computed eligibility.
- `POST /rewards/:rewardId/claim` 🔑 — milestone/usage/expiry enforced.

## Notifications (auth)

- `GET /notifications?unread=&page=&limit=` — `{ items, total, page, unread }`.
- `PATCH /notifications/:id/read`, `PATCH /notifications/read-all`.

## Support (auth)

- `POST /support-tickets` 🔑 — `{ category, subject, message }`.
- `GET /support-tickets`, `GET /support-tickets/:ticketId` (owner-only).
- `POST /support-tickets/:ticketId/replies` — `{ message }`.

## Admin — `/admin` (ADMIN + audit)

`GET /overview` (demo aggregates); pickup-points list/patch; delivery-slots
list/create/patch (create enqueues `BATCH_CLOSE`); batches list/transition/
force-verify; orders list; payments list + `:id/resolve`; refunds list +
create; coupons list/create/patch; rewards claims; support-tickets list/patch;
audit-logs; jobs list + `:id/replay`. Mutations need CSRF + (refunds) idem key.

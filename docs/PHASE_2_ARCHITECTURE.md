# Phase 2 Architecture

Phase 2 extends the Phase 1 Express modular monolith with persistent
**simulated** commerce: mock payments, orders, durable Auto-Order scheduling,
campus slots/batches, pickup verification, streaks, rewards, notifications,
support and admin. All state lives in MongoDB; all transitions are
backend-authoritative.

## New modules

```
server/modules/
  payments/    methods, mock mandates, mock payments/refunds, MockPaymentProvider
  orders/      orders, order events, lifecycle service
  delivery/    slots, batches, memberships, pickup verification
  autoOrder/   persisted settings + schedule generation
  rewards/     meal events, streaks, pauses, coupons, claims
  notifications/ in-app notifications (translation keys + params)
  support/     student tickets (+ replies)
  admin/       overview, slots, batches, orders, payments, refunds,
               coupons, tickets, audit logs, jobs
server/jobs/
  worker.mjs   separate Node process (npm run worker)
  registry.mjs allowlisted job + outbox handler maps
  jobRunner.mjs poll loop, completion, retry, dead-letter, outbox pump
  leaseManager.mjs atomic claim / complete / fail / release
  retryPolicy.mjs retryable classification + backoff with jitter
  handlers/    autoOrderDue, orderLifecycle, paymentResolve,
               orderReconcile, batchClose, paymentOutcome, mealEvents,
               notifications
server/shared/
  idempotency/ request-hash-bound keys (24h TTL)
  outbox/      transactional outbox model + emit()
  audit/       append-only audit logs
```

Layering: routes → per-route auth → Zod → services → models. No
router-level `requireAuth` anywhere (Phase 1 routing lesson); unknown paths
fall through to the JSON 404 in every namespace. Workers call domain
services, never route handlers.

## Key flows

**Manual order**: `POST /orders` (Idempotency-Key) validates plan ownership,
approved version, slot eligibility, live catalog, diet/allergy/ingredients,
10% price tolerance, budgets, mandate caps and slot match; creates the order,
a PENDING mock payment and (for slot mode) the batch membership + hashed
pickup code — all in one transaction with outbox events. The student drives
simulation (resolve payment, advance, verify pickup) or the worker does.

**Auto-Order**: enable (mandate + consent + caps) schedules durable
`AUTO_ORDER_DUE` jobs with stable `plan:slot:version` identities. The worker
revalidates everything at due time, creates exactly one order (unique
`user+plan+slot` index), chains `ORDER_LIFECYCLE` jobs to completion, and
emits meal events → streaks → milestones → notifications.

**Payments**: `MockPaymentProvider` is the only implementation — no network,
no credentials, deterministic SUCCESS/FAILURE/PENDING outcomes. Pending
resolves via the simulate endpoint; outcomes advance orders through idempotent
CAS transitions. Refunds enforce cumulative limits.

**Pickup**: 8-char (40-bit) codes from `crypto.randomBytes`, SHA-256 at rest,
raw shown once, TTL + attempt limits + rate limits, atomic single-use
consumption, invalidation on leave/cancel.

## Frontend

New API modules (`orders`, `payments`, `delivery`, `autoOrder`, `streaks`,
`notifications`, `support`, `admin`), a consolidated `usePhase2` hook, a
backend-driven `OrdersAndSlotsView`, server streaks/rewards in
`NutritionAndStreaksView`, notification bell + panel, support view and a
role-gated admin console. Design system unchanged; every commerce surface
shows DEMO MODE labels.

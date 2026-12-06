# Phase 2 Database Schema

New collections (strict schemas, timestamps, UTC, integer paise). Phase 1
models unchanged except shared use. Indexes via `npm run db:indexes`.

- `paymentMethods` — owner, `DEMO_WALLET|DEMO_UPI`, nickname, masked suffix,
  `simulated:true`. Index: user+status. Never stores credentials.
- `mockMandates` — owner, method, status, 4 paise caps, consent version/time,
  revocation. Partial unique: one `ACTIVE|SUSPENDED` per user.
- `mockPayments` — owner, order, mandate, `MOCK` reference (unique), status
  machine, amount, per-user idempotency (unique), scenario, `simulated:true`.
- `mockRefunds` — owner, payment, order, `MOCK-REF` (unique), amount, reason,
  per-user idempotency (unique).
- `orders` — owner, `MOCK-ORD` (unique), plan+slot identity
  (unique `user+plan+slot`), approved version, service date, immutable item
  snapshot, paise totals, coupon, delivery mode/source, status machine,
  payment/mandate refs, `simulated:true`, per-user idempotency (unique).
- `orderEvents` — append-only transitions, unique `order+eventKey`.
- `deliverySlots` — campus, pickup point, date, meal, times, cutoff, tz, fees,
  min/max capacity, eligible restaurants, status, demo/seed keys. Unique
  campus+date+meal+start+pickup.
- `campusBatches` — slot, campus, restaurant, state machine, capacity,
  memberCount (atomic), cutoff. Unique slot+restaurant.
- `batchMemberships` — batch, slot, campus, owner, plan/slot, order, status.
  Unique batch+user+meal; capacity enforced by conditional `$inc`.
- `pickupVerifications` — order (unique), batch, membership, owner, SHA-256
  code hash, expiry (TTL), attempts, verified/consumed/invalidated stamps.
  Raw codes never persist; audit lives in order events.
- `autoOrderSettings` — owner (unique), enabled, mandate, consent, caps,
  payment scenario, lead minutes.
- `mealEvents` — owner, order/meal refs, type, service date, tz, evidence
  (`VERIFIED_SIMULATED_DELIVERY|SELF_REPORTED|…`). Unique user+eventKey.
- `streaks` — owner (unique), current/best, last date, version.
- `streakPauses` — owner, date (unique per owner), reason enum, status.
- `coupons` — unique code, milestone, type, paise discount/caps, validity,
  global/per-user limits + `usedCount`, demo/seed keys.
- `rewardClaims` — owner, coupon, milestone, state, order refs. Unique
  user+coupon+orderRef (milestone claims use `''`).
- `notifications` — owner, event type, translation key + params, refs.
  Unique user+eventKey (replay-safe).
- `supportTickets` — owner, category, subject, state machine, messages,
  assignment. Indexes: user+created, status+updated.
- `scheduledJobs` — type, aggregate, revision (unique triple), owner, dueAt,
  tz, service date, state machine, lease owner/token/expiry, attempts,
  backoff schedule. Indexes: state+due, state+nextAttempt, lease, user.
- `outboxEvents` — aggregate, event type/key (unique pair), owner, payload,
  processing state, attempts, lease. No secrets in payloads.
- `idempotencyKeys` — owner+scope+key (unique), body hash, state, stored
  response, 24h TTL.
- `auditLogs` — actor, role, action, target, request id, redacted metadata.
  Append-only. Indexes: action+created, target+created, actor+created.

## Transactions

Order create/cancel/approve, payment resolve/refund, join/leave/verify,
auto-enable/disable, claim, ticket updates and admin mutations run in
replica-set transactions with outbox+audit writes inside the same commit.
Unique indexes are the final defense against duplicates (orders, payments,
refunds, memberships, claims, jobs, outbox keys, idempotency records).

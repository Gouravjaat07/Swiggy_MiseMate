# Phase 2 Security

Phase 1 controls are preserved (Argon2id, opaque hashed sessions, HttpOnly
`SameSite=Lax` cookies, idle/absolute expiry, rotation, CSRF + origin checks,
per-route auth, owner-scoped queries, Helmet, rate limits, Pino redaction).

## Routing (Phase 1 lesson enforced)

No router-level `requireAuth` anywhere. All 113 protected endpoints attach
`requireAuth` (and `requireRole('ADMIN')` for admin) per route; public routes
(`GET /campuses`, health, translate) are explicit. Unknown `/api/*` paths
fall through every router to the JSON 404 — verified by structure probe,
19 real-HTTP assertions and regression tests in all namespaces.

## Simulation boundary

`MockPaymentProvider` is the only payment implementation: no network calls,
no credentials. Strict Zod schemas (`.strict()`) reject `cardNumber`, `cvv`,
`upiPin`, `bankPassword` and friends with 400. Every order/payment/mandate/
refund carries `simulated:true` + `MOCK` refs (`MOCK-ORD/PAY/REF-*`); every
commerce UI shows DEMO MODE labels. No real gateway, restaurant, banking,
SMS or delivery integration exists or is reachable.

## Ownership and roles

Every student query filters `{ _id, userId }` inside the repository call —
orders, payments, mandates, refunds, memberships, pickup, streaks, claims,
notifications, tickets, jobs. Admin endpoints require `ADMIN` (403 otherwise)
and audit all mutations. Pickup codes are owner-scoped, hashed (SHA-256),
expiring, attempt-limited, rate-limited and atomically single-use; concurrent
winners collapse to one. Mandate/payment mutation requires ownership + state
legality; revoked mandates are terminal.

## Idempotency and concurrency

Request-hash-bound idempotency keys on order create/cancel, refunds, joins,
leaves, claims, tickets and admin refunds: same key + same body replays the
stored response; changed body → 409. Unique indexes backstop everything
(order-per-slot, payment/refund refs, memberships, claims, job revisions,
outbox keys). Capacity uses conditional atomic `$inc`; batch/order/payment
transitions use CAS or in-transaction state checks.

## Worker and data hygiene

Workers execute only allowlisted registered handlers — never function names
from payloads. Job payloads are revalidated against live business state
before any effect. Leases prevent double-claim; completion needs the token.
Logs/audits/outbox never contain passwords, tokens, keys, credentials, raw
pickup codes or message bodies (redaction tested). Notifications store
translation keys + safe params, not PII text.

# Phase 2 Worker Operations

## Topology

```
API (Render web) ─┐
                  ├─► MongoDB Atlas ◄─ Worker (Render worker, npm run worker)
Local: npm run dev:api / npm run dev / npm run dev:worker
```

The worker is a separate Node process (`server/jobs/worker.mjs`) with its own
connection, poll loop and graceful shutdown. The API never runs a scheduler;
nothing scheduled runs on Vercel. `WORKER_ENABLED=true` is required outside
dev/test.

## Job types

| Type | Trigger | Handler does |
|---|---|---|
| `AUTO_ORDER_DUE` | enable-time scheduling | full pre-execution revalidation → exactly one order → chains lifecycle |
| `ORDER_LIFECYCLE` | chained per order | one legal advance; re-chains until terminal/pickup-wait |
| `MOCK_PAYMENT_RESOLVE` | admin/test reconcile | settle a PENDING attempt per scenario |
| `ORDER_RECONCILE` | timeout simulation | resolve `SUBMISSION_UNKNOWN` from evidence only |
| `BATCH_CLOSE` | slot create/seed | lock OPEN batches at cutoff; close slot |

Outbox handlers (same process): payment outcome → order CAS transitions,
`ORDER_DELIVERED` → meal event + streak recompute, everything → in-app
notifications (fan-out for `BATCH_LOCKED`).

## Leases and retries

- Claims: atomic `findOneAndUpdate` on `(state, dueAt, lease)` with owner +
  random token; expiry = `WORKER_LEASE_MS` (default 30s).
- Completion requires the matching token; lost leases are left for recovery.
- Retryable (infra/5xx/429): exponential backoff + jitter, up to
  `WORKER_MAX_ATTEMPTS` (default 8), then `DEAD`.
- Hard policy errors (validation, consent, caps, allergy, budget, cutoff,
  illegal transitions): no retry → `BLOCKED` with a stable code.
- Crash recovery: unreleased leases expire and are reclaimed; business
  effects are idempotent (unique keys, CAS transitions), so re-execution is
  logically-once.

## Configuration

`WORKER_ENABLED`, `WORKER_POLL_INTERVAL_MS` (500–60000),
`WORKER_CONCURRENCY` (1–32), `WORKER_LEASE_MS` (5s–5m),
`WORKER_MAX_ATTEMPTS` (1–25), `MOCK_PAYMENT_DEFAULT_SCENARIO`,
`AUTO_ORDER_MAX_DAYS_AHEAD`, `PICKUP_CODE_TTL_MINUTES`,
`PICKUP_CODE_MAX_ATTEMPTS`. All validated with safe bounds in
`server/config/env.mjs`. The worker needs only `MONGODB_URI` (+ tuning) —
never OpenAI or session secrets.

## Observability and recovery

Structured logs on startup (handler names), claims, completions, retries,
dead-letters and shutdown — no payload secrets. Admins inspect
`GET /admin/jobs?state=&jobType=` and replay `DEAD|BLOCKED|FAILED_RETRYABLE|
CANCELLED` jobs via `POST /admin/jobs/:id/replay` (audited). Business state
and outbox events commit in the same transaction, so nothing is lost or
double-applied across restarts.

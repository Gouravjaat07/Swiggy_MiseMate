# Phase 2 Testing

## Suites

| Command | Tests | Needs |
|---|---|---|
| `npm test` | 65 (50 Phase 1 + 15 Phase 2 unit) | nothing |
| `npm run test:worker` | 3 registry/handler checks | nothing |
| `npm run test:api` | 11 (8 Phase 1 + 3 Phase 2) | socket listen |
| `npm run test:integration` | 11 Phase 1 + 12 Phase 2 | `MONGODB_URI_TEST` replica set |
| `npm run lint`, `npm run build` | type check, Vite build | nothing |

## Unit (`tests/unit/phase2.*`, 15 tests, all passing here)

State machines (payment/mandate/order/batch legal + illegal edges, terminal
sets, advance map), streak engine (consecutive/miss/pause/self-report/
cancelled-pause/incomplete-today/leap/year boundaries), mock provider
scenarios + invalid-scenario rejection, pickup code randomness/hash +
IST conversion, idempotency hash stability, retry classification + backoff
bounds. These tests caught two real bugs (5-char codes, missing
non-retryable codes) before integration.

## Worker (`tests/worker/registry.test.mjs`, 3 tests, passing here)

Every `JOB_TYPES` entry has exactly one handler, outbox covers the lifecycle
events, duplicate registration throws.

## API (`tests/api/phase2.test.mjs`, 3 tests — run in user env)

Unknown-path 404 matrix across all new namespaces, protected-route 401
matrix (incl. admin), malformed-body 400 ordering.

## Integration (`tests/integration/phase2.test.mjs`, 12 tests — run in user env)

Full journey on an isolated stamped dataset with cleanup: 3 students +
approved future-week plans, admin promotion; strict payment schemas, mandate
lifecycle incl. duplicate/suspend/activate; auto-order gating (consent, caps)
+ idempotent scheduling; STANDARD order to `DELIVERED` with direct worker-
handler invocation (payment outcome, delivery event, streak); idempotency
replay vs key-reuse 409; skipped-meal rejection; cancel→full-refund;
`SIMULATE_TIMEOUT` → reconcile-stays-uncertain → success → `CONFIRMED`;
slot admin creation, inline join with once-only code, hash-at-rest proof,
wrong/wrong-user/reuse failures, rotation, 2-user/1-seat capacity race
(exactly one 200 + `memberCount: 1`), leave + invalidation, past-cutoff batch
close → `LOCKED`; stale-v1 auto job blocks, v2 executes exactly once,
disable cancels pending; pauses, self-report, coupon claim + duplicate 409,
coupon discount on a fresh order; notification fan-out idempotency, read
scoping, mark-all; ticket ownership/replies/admin workflow + illegal
transition; admin overview/roles/resolve/refund/replay/audit; routing matrix
with session; mandate revoke terminality + replacement.

Concurrency is exercised for real (parallel joins, double execution,
replayed handlers/outbox). Worker crash/restart, N=200 joins and Playwright
E2E are NOT executed here: no Mongo/socket in this sandbox and no Playwright
installed — the lease/recovery logic is unit+integration covered
(atomic CAS, token-gated completion, idempotent handlers) and the manual
journey in `PHASE_2_IMPLEMENTATION_REPORT.md` mirrors the E2E script.

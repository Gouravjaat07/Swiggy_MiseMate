# Phase 1 Architecture

Swiggy MiseMate Phase 1 is a modular Express 4 monolith (`server/`) plus a React 19 +
Vite 8 SPA (`src/`), sharing one MongoDB Atlas database via Mongoose. No new
frameworks, no microservices, no worker processes.

## Backend layers

```
server.mjs                  -> delegates to server/index.mjs (bootstrap)
server/index.mjs            -> env validation, Mongo connect, listen, graceful shutdown
server/app.mjs              -> Express app: helmet, cookies, request IDs, /healthz,
                               /readyz, translation routes, /api/v1, static + SPA fallback
server/http/routes/index.mjs-> mounts versioned routers
server/config/              -> env.mjs (central config, fail-fast), constants.mjs
server/middleware/          -> requestId, validate (Zod), authenticate (sessions),
                               csrf + origin check, rateLimit, errorHandler/notFound
server/shared/              -> db (connect/transact), logger (pino + redaction),
                               errors (AppError + codes), http (envelopes), utils
server/modules/<name>/      -> <name>.model.mjs, <name>.schema.mjs,
                               <name>.service.mjs, <name>.routes.mjs
```

Request flow: `routes -> middleware -> zod schemas -> services -> Mongoose models`.
Route handlers are thin; services own business rules; ownership (`userId`) is
enforced inside every repository query, never after the fact.

## Modules

| Module | Responsibility |
|---|---|
| `auth` | User/Session models, Argon2id, opaque sessions, register/login/logout/me |
| `users` | Student profile, preferences, append-only consents |
| `catalog` | Campuses, pickup points, restaurants, menu items; admin writes |
| `budget` | Integer-paise budgets, single source of truth |
| `plans` | `engine.mjs` (pure rules) + `plan.service.mjs` (persistence, OCC, approval) |
| `nutrition` | Meal logs, summaries, deterministic recommendations |
| `dashboard` | Server-side aggregation for the authenticated student |
| `i18n` | Shared `languagePacks` cache for validated custom translations |

## Authentication

Opaque 32-byte session tokens, SHA-256 hashed at rest, transported in an
HttpOnly `SameSite=Lax` cookie (`mm_session`, Secure in production). CSRF uses
double-submit: raw token in response + readable `mm_csrf` cookie, `X-CSRF-Token`
header compared (timing-safe) against the session's stored hash. Idle + absolute
expiry with sliding refresh; rotation on `/me`; revocation on logout and
password change. Roles: `STUDENT` (public registration only) and `ADMIN`
(guarded `scripts/create-admin.mjs`, never public).

## Data and money

MongoDB Atlas (replica set, transactions; standalone dev DBs fall back to
non-transactional writes). All money is integer paise; all instants UTC `Date`
with explicit IANA timezones for calendar rules. Optimistic concurrency on
plans via `currentDraftVersion` guards (409 on conflict). Approved plan
versions are immutable; edits fork a new draft.

## Frontend

`src/api/client.ts` is the only HTTP path (cookies, CSRF, envelopes, timeouts,
abort). `src/api/misemate.api.ts` + `auth.api.ts` hold typed endpoints,
`src/api/mappers.ts` converts DTOs to domain types, `src/hooks/useAuth.tsx`
owns session state, `src/hooks/useBackend.ts` owns dashboard/catalog/plan
state. `App.tsx` gates on auth, keeps Phase 2 screens (orders/slots/streaks)
as clearly simulated local state.

## Preserved behavior

Translation (`/api/i18n/translate`, model `gpt-6-luna`, 25 s timeout, no
retries, strict JSON validation), six built-in locales with English fallback,
Vite `/api` proxy to `127.0.0.1:3001`, Render/Vercel layouts, and all existing
tests.

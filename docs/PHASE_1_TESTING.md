# Phase 1 Testing

## Suites

| Command | What runs | Needs |
|---|---|---|
| `npm test` | Existing tests + `tests/unit` (50 tests) | Nothing |
| `npm run test:unit` | Money, dates, engine, nutrition, crypto, schemas | Nothing |
| `npm run test:api` | HTTP envelopes/status codes via supertest | Socket listen |
| `npm run test:integration` | Full journey + IDOR matrix vs real MongoDB | `MONGODB_URI_TEST` |
| `npm run lint` | `tsc --noEmit` | Nothing |
| `npm run build` | Vite production build | Nothing |

## Unit coverage (all passing, deterministic)

- Money: paise-only arithmetic, overflow, two-decimal conversion, policy caps.
- Dates: Monday-start weeks, year crossover, 28/29/30/31-day months, leap
  years, IANA validation, pagination clamping, email normalization.
- Engine: diet matrix, allergen fail-closed on unknown data, ingredient and
  price filtering, violation/warning split, per-meal/daily/weekly codes,
  repeat limits, duplicate slots, deterministic generation, skipped-slot
  preservation, empty-slot reporting.
- Nutrition: normalized entropy, zero-state honesty, 60% coverage guard,
  diversity math, trigger determinism, protein-guard interaction.
- Security: password policy, Argon2id verify, token uniqueness/hash
  stability, error-code map, Pino redaction (asserts secrets absent).
- Schemas: registration normalization, unknown-field rejection, admin
  smuggling rejection, privileged profile fields, enum bounds, no Phase 2
  consent purpose, plan period/date/version shapes.

## API tests (`tests/api`)

Envelope shape, request IDs, JSON 404s (never `index.html`), 401 matrix,
validation-before-DB ordering, malformed JSON, honest 503 without Mongo,
legacy translation contract, `no-store` on private responses.

## Integration tests (`tests/integration`)

Require a MongoDB replica set (Atlas or local `mongod --replSet`):
`MONGODB_URI_TEST="mongodb://127.0.0.1:27017/misemate_test?replicaSet=rs0"`.
Without it the file warns and skips (explicit, documented — not silent).
Covers: weak-password/admin-smuggling rejection, duplicate registration,
login + session rotation + `/me` restore, catalog reads, preference/language
persistence, paise budget validation, week generate → replace → skip/restore
→ validate → approve → re-fetch persistence, stale-approval conflict,
February month length, B-vs-A IDOR matrix (plan read/approve, bad IDs,
admin probe, admin writes), meal-log provenance + summary + recommendations
lifecycle + owner scoping, dashboard shape with honest Phase 2 flags, and
logout revocation.

## Manual verification checklist

1. `npm run dev:api` + `npm run dev`, open `http://localhost:3000`.
2. Register → set budget in Settings → generate week plan → edit → approve.
3. Refresh: same approved version returns; dashboard shows your data.
4. Log a meal from Home; check Nutrition history/summary.
5. Switch to Hindi, refresh: preference persists; no OpenAI calls for
   built-in languages (server logs show no translation requests).
6. Log out: protected data disappears.

E2E (Playwright) and Redis-free rate-limit scale-out are intentionally
deferred: the API surface is covered by integration tests, and the documented
manual journey exercises the same path in a browser.

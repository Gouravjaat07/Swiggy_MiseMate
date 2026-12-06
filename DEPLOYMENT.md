# Deploying Swiggy MiseMate

## Prerequisites

- Node.js 22 (`"engines": { "node": "22.x" }`, see `.node-version`).
- A MongoDB replica set: MongoDB Atlas (recommended) or local
  `mongod --replSet` for transactions. Connection string goes in `MONGODB_URI`.

## Local development (PowerShell)

```powershell
npm install
Copy-Item .env.example .env
# Edit .env: set MONGODB_URI and SESSION_SECRET (min 32 chars).
# OPENAI_API_KEY is only needed for custom-language translation.

# Create indexes, then seed the demo catalog (refuses production):
npm run db:indexes
npm run seed:demo

# Terminal 1: API on http://127.0.0.1:3001
npm run dev:api

# Terminal 2: Vite frontend on http://localhost:3000 (proxies /api to the API)
npm run dev

# Terminal 3 (Phase 2): background worker for scheduled orders/outbox (needs MongoDB)
npm run dev:worker
```

Open `http://localhost:3000`, register a student, open Settings to set a
budget, then generate a weekly plan. `/healthz` is liveness; `/readyz`
reports Mongo readiness (`503` + `{ db: false }` when down).

Without `MONGODB_URI`, the API still boots: `/healthz` and translation work,
and database routes return honest `503 DEPENDENCY_UNAVAILABLE` (dev only —
production refuses to boot without MongoDB).

## Environment variables

See `.env.example` for the full list. Server secrets (`MONGODB_URI`,
`SESSION_SECRET`, `OPENAI_API_KEY`) must never use a `VITE_` prefix. Never
commit `.env`. Production requires `MONGODB_URI`, a 32+ char
`SESSION_SECRET`, and forbids `EMAIL_VERIFICATION_MODE=dev-passthrough`.

Create an admin (staging/dev only, guarded by shared token):

```powershell
$env:CREATE_ADMIN_TOKEN="<shared-secret>"
node scripts/create-admin.mjs admin@example.com "Str0ng!Pass" "<shared-secret>"
```

## Tests

```powershell
npm test                 # existing + unit (50 tests, no services needed)
npm run lint             # tsc --noEmit
npm run build            # production build
npm run test:api         # HTTP contracts (needs socket listen)
$env:MONGODB_URI_TEST="mongodb://127.0.0.1:27017/misemate_test?replicaSet=rs0"
npm run test:integration # full journey + IDOR matrix (needs replica set)
```

## Troubleshooting

- `503 DEPENDENCY_UNAVAILABLE`: MongoDB unreachable — check `MONGODB_URI`,
  Atlas IP allowlist, and `/readyz`.
- `Transaction numbers are only allowed on a replica set`: use Atlas or
  start local `mongod` with `--replSet` (dev falls back automatically, but
  approval paths are only truly atomic on a replica set).
- `401 UNAUTHENTICATED` after idle 60 min: session expired — log in again.
- `409 PLAN_VERSION_CONFLICT`: the draft changed elsewhere — the UI refetches
  automatically; retry the action.
- `EADDRINUSE` on 3001: stop the other API process; Vite expects the API on
  `127.0.0.1:3001` (see `vite.config.ts`).

## Render

The included `render.yaml` builds (`npm install && npm run build`) and starts
(`npm start`) the Express API + static frontend together. Set secrets
`OPENAI_API_KEY`, `MONGODB_URI`, `SESSION_SECRET` in the dashboard;
`OPENAI_MODEL` stays `gpt-6-luna`. `/healthz` is the health check. Run
`npm run db:indexes` and `npm run seed:demo` once against the production
database from a machine with access (seed refuses `NODE_ENV=production` —
run it with `NODE_ENV=development` pointed at the target URI, or seed via
the admin catalog APIs).

Phase 2 adds a separate Render Background Worker (`swiggy-misemate-worker`,
`npm run worker`) from the same blueprint. It needs `MONGODB_URI` and
`WORKER_ENABLED=true` (plus optional `WORKER_*` tuning); it must NOT receive
`OPENAI_API_KEY` or session secrets. The web service never runs a worker
loop, and no scheduler runs on Vercel.

## Vercel

Vercel builds the Vite frontend and deploys the Node function at
`/api/i18n/translate` (built-in languages never call it). The full Phase 1
app (auth, plans, dashboard) needs the Express API + MongoDB: either serve
everything from Render, or configure Vercel rewrites for `/api/v1/*` to a
hosted API origin. Do not add persistent schedulers — Phase 1 has no worker.

## Translation notes

Built-in languages work without an API key. Custom-language translation uses
one Responses API request with `gpt-6-luna`, no reasoning, a 25 s provider
timeout, bounded output, and strict JSON validation. Successful packs are
cached in browser storage, server memory, and the shared `languagePacks`
collection; server memory cache is per process and clears on restart.

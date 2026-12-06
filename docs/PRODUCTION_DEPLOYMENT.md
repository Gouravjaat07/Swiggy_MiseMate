# Swiggy MiseMate — Production Deployment

Single recommended topology: **one Node image, two processes (web + worker),
one MongoDB Atlas database.** Render (`render.yaml`) and Docker
(`Dockerfile`, `docker-compose.yml`) both implement it.

## A. Architecture

```text
                    HTTPS (single origin)
                          |
                    Web/API service            Background worker
                    - Express API              - node server/jobs/worker.mjs
                    - dist/ frontend (same)    - durable outbox + Auto-Order
                    - /healthz, /readyz        - lease-based, restart-safe
                          |                          |
                          +------ MongoDB Atlas -----+
                                 swiggy_misemate_prod
```

- Same-origin serving keeps cookie auth + CSRF simple (no CORS credentials
  dance). The API client uses relative URLs.
- External services: OpenStreetMap tiles + OSRM routing (best-effort, with
  labelled fallbacks), OpenAI custom-language translation (server-side only).
- Food photos, hero art and the seven locale dictionaries ship inside `dist/`.

## B. Infrastructure setup

### MongoDB Atlas

1. Create project/cluster (M0+; replica set required for transactions).
2. Create database `swiggy_misemate_prod` (created on first write; the app
   validates the name via the shared resolver — never falls back to `test`).
3. Database user: least privilege (`readWrite` on the prod DB only), strong
   generated password.
4. Network access: allowlist the hosting provider's egress IPs (or 0.0.0.0/0
   only if the provider has no stable egress — prefer private networking).
5. Enable TLS (Atlas default), backups (Atlas snapshots), and alerts.
6. Run `npm run db:indexes` once against the prod DB (see C).

### Web/API host (Render blueprint in `render.yaml`)

- Runtime Node 22, build `npm install && npm run build`, start `npm start`.
- Health check path `/healthz`; readiness at `/readyz` (503 until Mongo is up).
- Env vars (Render dashboard, never in git): `NODE_ENV=production`,
  `MONGODB_URI` (no database path needed — `MONGODB_DB_NAME` is set),
  `MONGODB_DB_NAME=swiggy_misemate_prod`, `SESSION_SECRET` (32+ random chars),
  `APP_ORIGIN` + `CORS_ORIGINS` (exact https origin), `OPENAI_API_KEY`
  (only needed for custom-language translation beyond the 7 bundled locales).

### Worker host (recommended paid topology)

- Same repo/image, start `npm run worker`, same `MONGODB_URI`/`MONGODB_DB_NAME`.
- `WORKER_ENABLED=true` (the worker refuses to start otherwise in prod).
- Use exactly one always-on worker deployment. MongoDB leases protect job
  claims, but multiple continuous workers add polling load and may contend.
- Render Background Workers require a paid compute instance.

### No-card scheduled fallback (best-effort, not real-time)

For a small demo on a Render Free Web Service, the repository also supports
an optional authenticated HTTP-triggered batch runner:

- Keep `WORKER_ENABLED=false` on the Web Service. Do not start the continuous
  `npm run worker` loop inside the API process.
- Set `WORKER_TRIGGER_SECRET` (at least 32 random characters) on the Render
  Web Service. Never put it in Git or expose it as a `VITE_*` variable.
- Add the exact same value as the GitHub repository Actions secret named
  `WORKER_TRIGGER_SECRET`.
- `.github/workflows/scheduled-worker.yml` calls
  `POST /internal/worker/run` every 20 minutes and supports manual
  `workflow_dispatch`. The endpoint runs one bounded batch (default two jobs
  plus up to four outbox events) using the existing handlers, DB leases and
  retry/dead-letter policy. GitHub Actions concurrency prevents overlapping
  scheduled runs; the endpoint also rejects overlapping cycles within one
  API process.
- GitHub Actions does not receive the MongoDB URI. It only holds the trigger
  secret; MongoDB stays connected from Render.
- Render Free Services sleep after inactivity. The first scheduled request
  may incur a cold start, and the 20-minute schedule means jobs/outbox events
  can be processed late (roughly up to one schedule interval plus cold start).
  GitHub scheduled workflows can also be delayed. This is for demos and
  low-volume best-effort processing only—not production-critical timing,
  payment settlement, or a substitute for an always-on worker.
- To disable it, remove/disable the GitHub workflow and remove
  `WORKER_TRIGGER_SECRET` from Render. The normal always-on worker path
  remains available unchanged when paid hosting is possible.

### HTTPS / custom domain

Terminate TLS at the host; `trust proxy` is already set. `COOKIE_SECURE`
defaults true in production; cookies are httpOnly + SameSite=Lax.

## C. First deployment (ordered)

```powershell
# 0. From a checkout with devDependencies installed:
npm ci
npm test; npm run lint; npm run build

# 1. Create indexes on the PROD database (explicit target, no drops):
$env:MONGODB_URI = '<atlas-uri>'
$env:MONGODB_DB_NAME = 'swiggy_misemate_prod'
npm run db:indexes

# 2. Bootstrap the catalogue (explicit double confirmation):
$env:CATALOG_SEED_TARGET = 'swiggy_misemate_prod'
$env:CATALOG_SEED_CONFIRM = 'I-UNDERSTAND'
npm run seed:catalog:deploy

# 3. Verify parity (read-only; fails loudly on drift):
npm run verify:catalog

# 4. Deploy web + worker (Render blueprint or Docker image).

# 5. Smoke-test the live deployment (disposable data only):
$env:SMOKE_BASE_URL = 'https://<your-host>'
npm run smoke:prod

# 6. Register a normal user in the browser and walk the acceptance
#    journey: plan -> cart -> checkout -> tracking -> budget -> rewards.
```

Expected seed inventory (live counts, never hardcoded): 1 campus,
3 pickup points, 18 restaurants, 90 menu items, 14 rolling slots (7 days x
LUNCH/DINNER), 3 coupons. `verify:catalog` derives these from the same
definitions the seed writes.

Rolling slots: slot seedKeys are date-based, so re-run
`npm run seed:catalog:deploy` weekly (or let campus admins create slots) to
keep future dates available. Re-runs only upsert; nothing is deleted.

## D. Redeployment

- Stateless processes: pull image, restart web, restart worker. All business
  state lives in MongoDB; nothing is lost.
- Re-seeding is safe (idempotent upserts on stable `seedKey`s) but not
  required on every deploy — only for catalogue changes or slot refresh.
- Schema changes: additive only; run `npm run db:indexes` for new indexes.
  Never drop collections to "fix" a deploy.
- Worker restart resumes leased/due jobs from MongoDB; in-flight leases
  expire and are reclaimed per the retry policy.

## E. Backups and recovery

- Atlas snapshots: enable scheduled snapshots + point-in-time recovery.
- Before risky operations: trigger an on-demand snapshot; record the name.
- Rollback: redeploy the previous image tag; the database is
  backward-compatible within a release line (additive migrations only).
- If a bad catalogue seed is suspected: run `npm run verify:catalog` to see
  the diff, then re-run the deploy seed (upserts repair drift) — never delete
  catalogue collections (user records reference them).

## F. Maps and external services

- Basemap: OpenStreetMap standard tiles (low-volume demo default) with full
  attribution. Override at build time with `VITE_MAP_TILES_URL` /
  `VITE_MAP_TILES_ATTRIBUTION` for a provider whose terms cover the traffic.
- Routing: public OSRM demo service, 8s timeout, success-only cache, labelled
  straight-line fallback. Never invents distance/ETA.
- Demo campus anchor defaults to the Pune-region point; override with
  `DEMO_CAMPUS_LAT`/`DEMO_CAMPUS_LNG` (both, validated) only after the project
  owner confirms the intended demo-map region. Campus/restaurant/pickup
  locations are also editable via the admin catalogue API.
- No map credentials are used or exposed.

## G. Payments and demo disclaimer

Everything commercial is simulated: demo payment methods, mock mandates,
mock payments/refunds, simulated fulfillment and courier. No gateway is
integrated and none may be added without a separate authorized task. The UI
carries the simulation disclaimer; keep it.

## H. Ongoing maintenance

- Secrets: rotate `SESSION_SECRET` (logs everyone out once) and Atlas
  credentials via the host dashboard; never commit `.env`.
- Logs: structured pino logs with request IDs; never contain passwords,
  tokens, URIs or payment secrets.
- Monitoring: alert on `/readyz` != 200, worker restart loops, and Atlas
  disk/CPU. Review dead-lettered jobs via the admin API.
- Quarterly: review indexes (`db-indexes` output), rotate backups test
  restore, refresh this doc's inventory counts via `verify:catalog`.

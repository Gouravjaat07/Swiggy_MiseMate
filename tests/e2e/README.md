# Browser E2E suite (Flows 1-9)

Playwright specs covering the full student commerce journey against a local stack.

## Prerequisites (machine running the specs)

1. MongoDB replica set reachable by the API (transactions required).
2. Seeded demo catalog on the DEV database: `npm run seed:demo`.
3. Terminal A: `npm run dev:api` (default `http://localhost:3001`).
4. Terminal B: `npm run dev` (default `http://localhost:3000`, proxies `/api`).
5. Browsers: `npx playwright install chromium` (once).
6. Optional worker: `npm run dev:worker` (no spec requires it).
7. Optional admin spec: `E2E_ADMIN_EMAIL` / `E2E_ADMIN_PASSWORD` of an ADMIN user
   (create one with `npm run create-admin`); otherwise those tests skip.

## Run

```powershell
npm run test:e2e                    # all flows, headless chromium
npx playwright test tests/e2e/cart.spec.ts   # one file
npx playwright test --list          # enumerate without browsers
```

Override the frontend origin with `E2E_BASE_URL` (default `http://localhost:3000`).
The API is reached through the Vite `/api` proxy on the same origin.

## Coverage

| File | Flow | What it proves |
|---|---|---|
| `auth.spec.ts` | foundation | UI register → onboarding → session restore → logout → protected routes locked |
| `discovery.spec.ts` | 1 | home search → restaurant page → dish modal → category shortcut to catalog |
| `cart.spec.ts` | 2 | add/qty/totals/remove, reload persistence, mixed-restaurant conflict |
| `checkout.spec.ts` | 3 | full STANDARD checkout to `#/success/:id`; phone validation |
| `success.spec.ts` | 4 | persisted reference/amount, demo labels, chime fallback, mute persistence |
| `tracking.spec.ts` | 5 | demo-map label, backend timeline, stepper advance, reload persistence |
| `cancel-refund.spec.ts` | 6 | cancel confirmation → CANCELLED, no double-cancel |
| `mealplan.spec.ts` | 7 | dish → inline plan generate → slot → saved → visible in planner |
| `intelligence.spec.ts` | 8 | ordering adds no meal logs, no streak change; budget page intact |
| `admin.spec.ts` | 9 | student `#/admin` redirect + API 403; A/B order isolation; admin overview |
| `mandate.spec.ts` | mandate | create-once reuse across nav/refresh; other-method explanation; explicit revoke-and-switch |

Every spec registers isolated users with unique emails and cleans up nothing
shared; specs must run serially (`workers: 1`) because they share the demo catalog.

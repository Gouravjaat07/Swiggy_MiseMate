# Swiggy MiseMate — Complete Project Audit

**Audit date:** 2026-12-05 (Asia/Kolkata)  
**Repository inspected:** `D:\Downloadss\Swiggy-MiseMate\Swiggy-MiseMate`  
**Scope:** Read-only review of the existing project, plus its declared test, type-check, and build commands. No application source was edited. A build generated/updated the ignored `dist/` output.

## 1. Executive Summary

This repository is a polished, responsive React/Vite **interactive prototype** for meal planning, nutrition, campus slots, simulated orders, and streak/rewards. Most user-visible behavior is real client-side state and deterministic TypeScript logic, but the product workflows are not connected to a production backend, database, Swiggy, a payment provider, or an LLM.

The production Express file (`server.mjs`) is a static-file host with one `GET /healthz` route. It has no application API routes, authentication, database connection, job runner, order provider, or AI call. “Generate Plan” invokes `generateDeterministicPlan()` in the browser; orders, payment mandate, reconciliation, campus batches, rewards and history are simulated from seed data and React state.

**Checks run:** `npm test` passed 8/8; `npm run lint` (TypeScript `tsc --noEmit`) passed; `npm run build` succeeded. Vite emitted a warning that `vite.config.ts` uses `__dirname`, unsupported by its native config loader and likely to matter in a future Vite change. No API, browser end-to-end, database, payment or external integration tests exist in the repository.

The checkout already contained user modifications (`.env.example`, `index.html`, `src/App.tsx`, `src/components/HomeView.tsx`, `src/data/seedData.ts`) and an untracked `package-lock.json` at audit start. Those files were left untouched; this report does not attribute or interpret those changes.

## 2. Actual Project Overview

- Name in package: `swiggy-smartplan`; UI brand: Swiggy MiseMate.
- Type: Vite single-page web prototype, with optional Express static hosting.
- Front end: React 19 + TypeScript; a small set of screens selected by local tab state.
- Business logic: local deterministic planner, validation policies, nutrition metrics/recommendations and state-machine helpers.
- Data: hardcoded personas, menu catalog, order history, slot/order/streak seeds; no persistence.
- Database: none found (no ORM/ODM, SQL, schema migrations, connection/client code).
- AI: no model invocation or agent implementation found. `@google/genai` is declared but unused by source. The current “AI” affordances call deterministic local logic.
- External integrations: none found in application runtime. No Swiggy, payments, restaurant, maps, notifications, analytics or nutrition API client.
- Development server: Vite on port 3000 (`npm run dev`). Production server: Express on `$PORT` or port 3000 after build (`npm start`).

## 3. Repository Structure

```text
Swiggy-MiseMate/
├── package.json                 scripts and dependency declarations
├── package-lock.json            npm lockfile (untracked at audit start)
├── .node-version                Node version pin (22)
├── .env.example                 environment variable template; values not reproduced
├── index.html                   Vite HTML shell and metadata
├── vite.config.ts               Vite/React/Tailwind configuration and asset copy hook
├── tsconfig.json                TypeScript compiler configuration
├── server.mjs                   Express static host and health check
├── vercel.json                  Vercel static build, headers and SPA rewrite
├── render.yaml                  Render static-site blueprint
├── DEPLOYMENT.md                deployment notes
├── metadata.json                AI Studio project metadata/capability declaration
├── public/
│   ├── favicon.svg
│   └── assets/aistudio/*.pdf    project blueprint document
└── src/
    ├── main.tsx                 React mount point; imports app and global CSS
    ├── App.tsx                  screen switching, in-memory state and demo actions
    ├── index.css                Tailwind import, theme tokens, base styling
    ├── assets/images/           six dish JPEGs imported by shared visual components
    ├── data/seedData.ts         persona, catalog, history and demo state seed data
    ├── domain/
    │   ├── types.ts             TypeScript domain types only (not database schemas)
    │   ├── planner.ts           diet/allergy/budget/repeat validation and deterministic planner
    │   ├── nutrition.ts         deterministic diversity metrics and rule recommendations
    │   ├── stateMachines.ts     order/batch transition tables, streak and economics helpers
    │   └── smartplan.test.ts    unit tests for domain logic
    └── components/
        ├── HomeView.tsx         home dashboard
        ├── PlanView.tsx         weekly plan editor/review
        ├── OrdersAndSlotsView.tsx mandate, order and campus-slot demo
        ├── NutritionAndStreaksView.tsx nutrition, recommendation, streak/reward demo
        └── SwiggyVisuals.tsx    brand/food marks, thumbnails, simulated banner
```

No separate backend source tree, routes/controllers/services/models, database files, CI workflows, Docker files, migrations, workers, or screenshot collection were found. `dist/` is build output and excluded from this source tree. The broad domain types include roadmap/economics types, but they do not constitute runtime backend modules. `metadata.json` says `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API`; that declaration is not supported by an implementation in this repository.

## 4. Technology Stack

| Area | Actual technology | Evidence / use | Status |
|---|---|---|---|
| UI | React `^19.0.1`, TypeScript | `src/main.tsx`, `src/App.tsx`, `src/components/*` | Implemented client UI |
| Build/dev | Vite `^8.3.0` declared; lock resolves `8.4.1` | `vite.config.ts`, npm scripts | Implemented |
| Styling | Tailwind CSS 4 (`^4.3.3`), `@tailwindcss/vite`; CSS variables/theme | `src/index.css`, Vite plugin | Implemented |
| Icons | `lucide-react ^0.546.0` | Screens use imported icons | Implemented |
| Animation | `motion ^12.23.24` declared | No source import found | Declared; apparently unused |
| Backend runtime | Node 22; Express `^4.21.2` | `server.mjs` static serving | Minimal static host only |
| Environment | dotenv `^17.2.3` declared | No dotenv import/use found | Declared; apparently unused |
| AI SDK | `@google/genai ^2.4.0` | No source import/call found | Declared but no integration |
| Routing | None; `activeTab` React state | `src/App.tsx` | Four conditional views; no URL routes/history |
| Client state | React `useState`/`useMemo` | `src/App.tsx` and component-local state | In-memory only; lost on reload |
| Server state/forms/charts | None found | No query/form/chart package or API client | Not implemented; HTML forms are local interactions |
| Database/ORM | None | No schema, driver or database connection | Not implemented |
| Tests | Node test runner via `tsx` | `src/domain/smartplan.test.ts` | Domain unit tests only |
| Hosting | Vercel static; Render static; optional Express web service | `vercel.json`, `render.yaml`, `DEPLOYMENT.md` | Configuration present; deployments unverified |

The lockfile was present and dependencies available for commands at audit time; no dependency installation was performed during the audit. Package version ranges are declared in `package.json`; actual resolved versions vary by lockfile.

## 5. Frontend Architecture and Screen Inventory

### Navigation and state

`src/main.tsx` mounts `<App />`. `App.tsx` chooses among Home, Plan, Orders and Nutrition using `activeTab`; this is not a URL router, so refreshable/deep links, browser back/forward semantics and route guards are absent. The app owns persona, draft/approved meals, mandate/order state, slots, recommendation state, streak days and redeemed coupons. Child screens receive data and callbacks as props. No global store, context provider, persistence, network client or loading/error boundary was found.

### Screens

| Screen | Route | Main file(s) | Evidence of behavior | Data / API status |
|---|---|---|---|---|
| Home dashboard | No URL route (`home` tab) | `src/components/HomeView.tsx` | Persona selector, meal summary, spend, order/plan actions, streak/diversity overview | Seed/local props; no API |
| Student profile | None | `HomeView.tsx`, `seedData.ts` | Demo persona selector; persona has name, program, residence, campus, diet, allergens, budget and goal | Hardcoded persona; no onboarding/profile editing or account |
| Preferences/allergies | None | `seedData.ts`, `planner.ts` | Persona diet/allergens constrain candidates and plan validation | No editable preference form; client-only rules |
| Weekly meal plan | No URL route (`plan` tab) | `PlanView.tsx`, `App.tsx` | Weekly grid, generate/review/approve/discard, replace/skip/restore, Monday copy, pause | Local state; deterministic planner |
| Monthly meal plan | None | — | Not found | Not implemented |
| Meal replacement | In Plan view | `PlanView.tsx`, `App.tsx` | Menu selection calls `handleReplaceMeal` and writes local draft | No suggestion API; validation occurs at approval |
| Budget tracker | Home/Plan view | `HomeView.tsx`, `PlanView.tsx`, `planner.ts` | Weekly and per-meal caps; local validation, paise-based formatting | Seeded prices, no actual-versus-planned ledger or monthly enforcement |
| Nutrition insights | No URL route (`nutrition` tab) | `NutritionAndStreaksView.tsx`, `nutrition.ts` | Variety, cuisine entropy, fried share, macro coverage, suggested swaps | Calculated from 12 seeded history records/catalog; no order DB |
| Auto-Pay / Auto-Order | Plan/Orders screens | `App.tsx`, `OrdersAndSlotsView.tsx` | Toggle mandate states; simulate order; explicit simulated-mode labels | No payment provider or actual scheduler/order endpoint |
| Scheduled orders/history/tracking | Orders screen | `OrdersAndSlotsView.tsx`, `seedData.ts` | Seeded simulated order and local timeline advancement | No persisted or provider-backed order |
| Campus delivery slots / group delivery | Orders screen | `OrdersAndSlotsView.tsx`, `App.tsx` | Join/leave, counts, deterministic pickup code, simulated close and verify | No capacity service, batch jobs or real participants |
| Streaks/rewards | Nutrition screen | `NutritionAndStreaksView.tsx`, `stateMachines.ts`, `App.tsx` | Seeded days; pause/redeem local actions | No event store, coupon service or persisted redemption |
| Restaurant/menu management | None | — | Catalog is a constant in `seedData.ts` | No management UI/API |
| Admin/campus/batch management | None | — | No admin role or views; demo slot actions only | Not implemented |
| Support/refunds | None | — | No ticket/refund workflow | Not implemented |

**Loading/empty/error behavior:** no network-driven loading states exist. Some empty states exist for nutrition recommendations and low macro coverage. The image component falls back to an icon on image error. User actions generally show transient status toasts; there is no shared API error handling or error boundary.

**Styling/accessibility:** Tailwind utility classes and inline palette tokens define a coherent orange/navy theme. Responsive breakpoints, a mobile fixed bottom tab bar, desktop top navigation, semantic buttons/sections, some labels/ARIA and reduced-motion CSS are present. No dedicated accessibility audit/tests exist. Navigation buttons do not appear to expose `aria-current`/tab semantics; visual affordances are mostly keyboard-focus defaults. Google Fonts are loaded from Google at runtime. No screenshots supplied/found in the workspace, so screenshot mapping cannot be done.

## 6. Backend Architecture and API Inventory

`server.mjs` creates Express, disables the `X-Powered-By` header, adds `X-Content-Type-Options: nosniff` and `Referrer-Policy: strict-origin-when-cross-origin`, returns JSON `{status:"ok"}` from `GET /healthz`, serves `dist/assets` and other `dist` static files, then serves `index.html` for all other paths. If no build exists it returns 503 for SPA fallback. It binds to `HOST || 0.0.0.0` and `PORT || 3000`.

The catch-all route is an SPA fallback, **not an API**. It can return HTML for otherwise unknown paths. No authentication, authorization, request validation, rate limiting, body parsing, CORS policy, controller/service/model layers, background jobs or database access exist.

| Method | Endpoint | Purpose | Implementation | Auth | Status |
|---|---|---|---|---|---|
| GET | `/healthz` | Liveness response `{status:"ok"}` | Inline in `server.mjs` | None | Implemented; does not check dependencies |
| GET | `/assets/*` | Static immutable build assets | Express static middleware | None | Implemented |
| GET | `/*` | Serve `dist/index.html` SPA shell | Express fallback | None | Implemented |

No frontend code calls `fetch`, XHR or a network API. No application endpoint is consumed by the UI. There are no duplicate business endpoints or API response schemas to compare.

## 7. Database and Data Model

**No database or persistence layer exists.** `src/domain/types.ts` defines compile-time interfaces/unions only. These include `StudentPersona`, `MenuItem`, `NutritionFact`, `PlannedMeal`, `ScheduleVersion`, `SimulatedOrder`, `CampusSlot`, `HistoricalMealRecord`, `NutritionRecommendation`, `StreakDay`, reward and economics types. They are not runtime validated or stored in collections/tables. There are no actual table/collection names, required DB fields, indexes, migrations, references, transactions or database APIs.

`src/data/seedData.ts` provides in-memory demo records: personas, menu catalog, a fixed seven-day schedule builder, 12 historical meals, two campus slots, one simulated order, seven streak days and reward milestones. App changes live in React state and reset on refresh. No user production records were accessed.

Conceptual relationship in the type model only: persona is used to build planned meals and filter menu items; meal references a menu item by ID and optionally a campus slot ID; simulated order references a planned meal ID and optional slot ID; historical meal records reference menu item IDs; streak/recommendation/reward state is held separately. There are no foreign-key constraints or persisted relationships.

## 8. Feature Implementation Audit

Legend: **Local** means implemented as in-browser deterministic/demo behavior, not a service-backed product feature. “Missing” refers to production integration/persistence, even where a UI simulation exists.

| Feature | Frontend | Backend | DB | AI | API / status | Key files |
|---|---|---|---|---|---|---|
| Home/student dashboard | Local | Missing | Missing | N/A | Seeded/local | `App.tsx`, `HomeView.tsx`, `seedData.ts` |
| Profile/preferences/allergies | Partial (persona switch) | Missing | Missing | N/A | Local policy logic | `seedData.ts`, `planner.ts` |
| Weekly meal plan | Local | Missing | Missing | Simulated | Deterministic local generation | `PlanView.tsx`, `planner.ts`, `App.tsx` |
| Monthly plan | Missing | Missing | Missing | Missing | Not implemented | — |
| Meal replacement | Local | Missing | Missing | N/A | Local draft edit | `PlanView.tsx`, `App.tsx` |
| Budget checks | Local | Missing | Missing | N/A | Local paise calculations | `planner.ts` |
| Nutrition/diversity | Local | Missing | Missing | Rules called “agent” in UI copy | Seeded history/calculations | `nutrition.ts`, `NutritionAndStreaksView.tsx` |
| Auto-pay mandate | Local state demo | Missing | Missing | N/A | Simulated; no payment | `App.tsx`, `OrdersAndSlotsView.tsx` |
| Auto-order/scheduling | Local simulation | Missing | Missing | N/A | Simulated; no job/provider | `App.tsx`, `OrdersAndSlotsView.tsx` |
| Reconciliation/idempotency | Local state/timeline text | Missing | Missing | N/A | Simulated; no provider lookup | `App.tsx`, `stateMachines.ts` |
| Order status/history | Local | Missing | Missing | N/A | Seeded/simulated | `OrdersAndSlotsView.tsx`, `seedData.ts` |
| Campus/group slots | Local | Missing | Missing | N/A | Local counters/codes | `App.tsx`, `OrdersAndSlotsView.tsx` |
| Pickup verification | Local exact string compare | Missing | Missing | N/A | Demo only; no one-time security | `App.tsx`, `OrdersAndSlotsView.tsx` |
| Streaks | Local seeded calculation | Missing | Missing | N/A | Local state only | `stateMachines.ts`, `App.tsx` |
| Rewards/coupons | Local claim flag | Missing | Missing | N/A | No actual coupon issuance/redemption | `App.tsx`, `NutritionAndStreaksView.tsx` |
| Admin, restaurant, menu, refunds, support | Missing | Missing | Missing | N/A | Not implemented | — |

### Specific policy and correctness notes

- `planner.ts` filters unavailable items, meal type, diet, allergen safety and per-meal price; `validatePlan` checks diet, known allergen declarations, per-meal and weekly caps, availability and a maximum of two instances of a dish. These are deterministic client-side policy checks, not a trusted server boundary.
- Unknown allergen data fails closed only when the persona has declared allergens. Matching lowercases strings but otherwise requires exact equality; aliases/synonyms are not normalized.
- The generator is a weighted deterministic ranking/repair heuristic; it is not a trained model or LLM. Existing monthly budget field is not enforced by weekly validation. Delivery fees are not included in planner budget totals.
- Recommendation approval chooses up to two planned meals based on a condition that also matches any dinner, then sets a draft. It does not run validation until separate plan approval and the UI wording “AI recommendation/Nutrition Agent” should be read as product copy around deterministic rules.
- Order demo sets the initial generated order to CONFIRMED or SUBMISSION_UNKNOWN after checking only local mandate state. There is no real price/availability verification, atomic compare-and-set, actual idempotency store, scheduled job, payment authorization or reconciliation query; those are timeline descriptions.
- Campus pickup codes are generated deterministically from the current joined count and a constant. They are not random/secret, user-specific in a secure service, single-use enforced, or expiry-controlled. Slot close directly changes state to `AT_DROP_POINT`; batch transitions are not enforced by `canTransitionBatch` in the shown UI handler.
- `handleToggleAutoOrder` in `App.tsx` can toggle `autoOrderActive` independent of the mandate state, while the separate mandate actions update both. Thus demo controls can represent contradictory states.
- `handleAdvanceOrderState` adds a streak day on delivery inside a state updater. Repeated real-world-safe processing/idempotency is not demonstrated; all state is ephemeral.

## 9. End-to-End Workflows

All listed workflows are client-side demonstrations and have no application APIs, database entities or background jobs.

### 9.1 Onboarding

There is no registration or onboarding flow. The app starts with persona `aarav`; a selector swaps among hardcoded personas, and resets meals/version/recommendations. Persona fields stand in for profile, preference, allergy, campus and budget inputs. Nothing is submitted or persisted.

### 9.2 Plan generation and approval

1. User clicks Generate Plan.
2. `App.tsx` increments a seed offset and calls `generateDeterministicPlan(approvedMeals, MENU_CATALOG, persona, offset)`.
3. `planner.ts` filters candidate items and scores them for repetition, restaurant/cuisine spread, budget alignment, protein and fried flag; a repair pass may replace costly items.
4. The draft becomes local state and is shown in Plan.
5. User can edit/skip/restore/discard. Approval calls `validatePlan`; a passing result replaces approved state and increments version.
6. There is no AI call, persistence, approval API, audit record, plan version table, or monthly-plan operation.

### 9.3 Meal replacement

Plan UI chooses a catalog item and updates draft state with a student-selected reason. The handler does not immediately validate budget/allergy/diet; final approval validation is the guard. No alternatives service or persisted diff exists.

### 9.4 Auto-order / recovery

1. User toggles demo mandate state to ACTIVE.
2. User selects simulate-next-order; local handler uses first planned meal, seeded catalog item, local fees and generated mock IDs.
3. Without ACTIVE mandate it inserts a simulated PAYMENT_FAILED order. With ACTIVE mandate it inserts CONFIRMED or SUBMISSION_UNKNOWN based on the “simulate timeout” control and marks the meal ORDERED.
4. A UI action manually advances the state. SUBMISSION_UNKNOWN can be manually moved to CONFIRMED with explanatory text; subsequent states advance through preparation, ready, pickup and delivered.
5. No order processor, transaction, scheduler, provider status query, retry queue, refund, notification or persistent idempotency record exists. The recovery path is scripted, not operational.

### 9.5 Campus delivery

1. User joins a pre-seeded slot; local count is incremented and code computed.
2. User can leave, simulated-close the slot, enter code and compare it to local slot state.
3. Correct code marks the slot COMPLETED. No batch membership table, min-order enforcement, restaurant aggregation, capacity race protection, rider, secure pickup verification or order coupling exists.

### 9.6 Nutrition / streak / reward

Nutrition metrics and recommendations are computed from fixed history and menu data. A low-coverage control alters display behavior. Accepting recommendation writes a local draft; dismissing marks a local status. Streak days are seeded, derived by helper, and manually appended for pause/delivery simulation. Claiming a coupon updates a local array only. No events, order-history sync, fulfillment, coupon service or medical-grade nutrition source is present.

### Workflow diagrams

```mermaid
sequenceDiagram
  actor Student
  participant UI as React UI (App.tsx)
  participant Planner as planner.ts
  participant Seed as seedData.ts
  Student->>UI: Generate Plan
  UI->>Seed: read local persona/catalog/meals
  UI->>Planner: generateDeterministicPlan(...)
  Planner-->>UI: local draft + policy validation
  UI-->>Student: render draft
  Student->>UI: Approve
  UI->>Planner: validatePlan(draft,...)
  Planner-->>UI: ok / violations
  UI-->>Student: local approved state or warning
```

```mermaid
sequenceDiagram
  actor Student
  participant UI as OrdersAndSlotsView
  participant State as App.tsx React state
  Student->>UI: Authorize demo mandate
  UI->>State: set mandate ACTIVE
  Student->>UI: Simulate next order
  UI->>State: create SIMULATED order (mock ref/key)
  State-->>UI: CONFIRMED or SUBMISSION_UNKNOWN
  Student->>UI: Manually advance / reconcile
  UI->>State: update local timeline and streak
  Note over UI,State: No payment, order API, job, DB, or provider query
```

## 10. AI System and External Integrations

No AI agent definitions, prompts, model calls, tool calling, RAG, embeddings, vector store, orchestration graph, external nutrition data source or structured LLM output validation were found. The actual planning/recommendation functions are local TypeScript heuristics (`planner.ts`, `nutrition.ts`). The package has `@google/genai`, `.env.example` has a `GEMINI_API_KEY` name/placeholder and `metadata.json` advertises a server-side Gemini capability, but source has no SDK import and the Express app has no Gemini endpoint. Therefore availability/configuration of Gemini is **not verified and no live AI integration is implemented**. No secret values are reproduced here.

External integrations found in executable source: none. Google Fonts are a browser-loaded stylesheet resource, not a business integration. No Swiggy API/MCP, restaurant provider, payment gateway, maps, push/email/SMS, cloud storage, analytics or monitoring client exists. No live/sandbox credentials or status can be verified.

LLMs cannot trigger actions because there is no LLM call. Nevertheless, the simulated UI should not be treated as enforcing consent/payment/order controls. In a real implementation, server-side deterministic authorization and policy enforcement must gate all payment/order actions.

## 11. Authentication, Security and Privacy

Authentication, sessions, JWTs, role checks, passwords and student accounts are absent. There is no student/admin authorization boundary or user data API to test for cross-account access. Payment information is not collected/stored because payments are simulated. No logging/audit trail, rate limiting, validation middleware, request-size policy or CORS configuration exists. The two response security headers are useful but minimal; CSP, HSTS and a hardened deployment configuration were not identified. `GET /healthz` is public and reports only process-level readiness.

**Risk observations:**

- **High for any production use:** no trusted backend/authentication or persistence; client state and policy decisions can be modified by the client. Do not connect real payment/order operations to these handlers as-is.
- **High for allergy safety:** allergy/diet enforcement is browser-only and depends on demo catalog metadata; catalog source/reliability is not externally verified.
- **Medium:** deterministic pickup code and client-side code comparison are not secure verification; no one-time use/expiry/server authority.
- **Medium:** dependency/config declarations imply Gemini support but do not implement it; exposing a real API key in a browser would be unsafe. No such exposure was observed in source.
- **Low:** application has a narrow static-server security-header set and no CSP; assess before public production deployment.

No exploit attempts or external production access were performed.

## 12. Testing and QA

| Check | Result | Scope |
|---|---|---|
| `npm test` | **Passed: 8, failed: 0, skipped: 0** | Domain unit tests in `src/domain/smartplan.test.ts` |
| `npm run lint` | **Passed** | Script runs `tsc --noEmit`; it is a typecheck, not ESLint |
| `npm run build` | **Succeeded** | Vite production bundle; one `__dirname` config-loader warning |

Tests cover currency formatting, allergen/diet/budget plan rules, initial/generated plans for personas, nutrition metrics and low-coverage guard, order/batch transition helper, streak calculation, and unit-economics calculations. They do not cover React rendering/interactions, Express route behavior, frontend/backend integration, persistence, security/auth, browser workflows, payment, Swiggy/restaurant APIs, scheduler, pickup service or AI. Coverage percentage was not measured. Build output showed a ~320 kB JS bundle before gzip (~93.58 kB gzip) and six large source dish images emitted at roughly 0.8–1.0 MB each; no performance/load test was run.

## 13. Error Handling and Failure Scenarios

- **API/network/database failure:** no business API/database exists; no corresponding recovery path. Image load has icon fallback. Toasts are local and transient.
- **AI failure/invalid output:** no LLM request exists. Deterministic planner returns local validation, but if candidate pool is empty it preserves old meal; validation then reports unavailable item.
- **Budget/diet/allergy conflict:** local `validatePlan` emits violations and blocks approval. UI can still hold an unapproved invalid draft. Protection is not server-enforced.
- **Restaurant outage/price change:** no live availability/pricing checks. Seed catalog `available` values are fixed. Price tolerance appears in demo timeline text only.
- **Duplicate order/timeout/payment failure:** UI has scripted SUBMISSION_UNKNOWN/PAYMENT_FAILED and mock idempotency key, but no persistent claim lock, provider query, idempotency store or retry. Failure cannot be reliably reconciled across reloads/concurrent clients.
- **Slot full/cutoff/batch failure:** join handler checks local `joinedCount >= maxOrders`; no cutoff/minimum order enforcement or atomic server capacity reservation. Verification compares local code only.
- **Cancellation/refunds/reward failure:** type enums describe some states; no corresponding operational services or recovery handling were found.
- **Scheduled-job failure:** no scheduler/queue exists. “Queued job” strings are simulated copy only.

## 14. Performance and Scalability

There are no database queries, API calls, pagination, queues, caching layer or concurrent-order backend to profile. Local arrays/catalog are small and domain operations are linear scans and maps appropriate for demo-scale data. At 100 through 100,000 students the current architecture does not support multiple users or shared state: each browser has an isolated demo copy, and there is no backend to scale. No load test was performed.

Frontend bundle is modest at ~94 kB gzip JS from this build, but dish images are each around 0.8–1.0 MB. `DishThumb` uses lazy loading; responsive code exists, but images could benefit from optimized formats/size variants. A future safe scale validation should first establish server APIs, DB schema/indexes, queue semantics and external-provider contracts, then run isolated load tests with synthetic data and sandbox providers; do not use real payment/order traffic for load tests.

## 15. Deployment and Environment Setup

Requirements: Node 22 (`.node-version` and `package.json` engines). No database or external service is required for the current demo.

```powershell
cd D:\Downloadss\Swiggy-MiseMate\Swiggy-MiseMate
npm install
npm run dev
```

Vite reports the local URL; configured dev port is 3000. Production/static build:

```powershell
npm run build
npm run preview
```

The `preview` script is written with POSIX-style `${PORT:-4173}` syntax; this may not work under PowerShell, so use the Vite default preview port or set an appropriate environment variable in the shell. Express static host:

```powershell
npm run build
npm start
```

Then browse to `http://localhost:3000`; `GET /healthz` gives a basic health response. `npm test` and `npm run lint` execute the checks described above. Vercel configuration publishes `dist` with SPA rewrites. Render blueprint is a static site; `DEPLOYMENT.md` also documents an optional Express service with health path `/healthz`. No Docker/Compose, CI pipeline, DB startup or migration command exists.

`.env.example` includes names `GEMINI_API_KEY` and `APP_URL`; deployment documentation says no env values are required for current app. No runtime call to these variables was found apart from Express `PORT`/`HOST` and Vite preview/HMR settings. Do not treat the presence of a key name as evidence of an active AI integration.

## 16. Current Development Status

| Module | Frontend | Backend | Database | AI | Integration | Overall |
|---|---|---|---|---|---|---|
| Demo dashboard/profile | Functional local UI | Missing | Missing | N/A | Seeded | Prototype functional |
| Weekly planning | Functional local editor | Missing | Missing | Simulated label; deterministic rules | None | Prototype functional; product integration pending |
| Diet/allergen/budget policy | Local deterministic checks | Missing trusted enforcement | Missing | N/A | Seed data | Prototype functional; production safety missing |
| Nutrition/recommendations | Functional local view | Missing | Missing | Rule-based, not LLM | Seeded history | Prototype functional |
| Mandate/orders/reconciliation | Simulated controls | Missing | Missing | N/A | Mock order refs | Simulated |
| Campus slots/pickup | Simulated controls | Missing | Missing | N/A | Local code/count | Simulated |
| Streak/rewards | Simulated/local | Missing | Missing | N/A | No coupon service | Simulated |
| Admin/restaurant/support/refund | Missing | Missing | Missing | N/A | Missing | Not implemented |
| Express server | No separate UI | Static files + health only | Missing | Missing | None | Functional static host |
| Test/build toolchain | N/A | N/A | N/A | N/A | Local | Tests/typecheck/build pass |

## 17. Known Issues and Technical Debt

1. Product text uses “AI”, “agent”, “atomic”, “scheduled job”, “idempotency”, and “reconcile” for local deterministic/demo logic; this can overstate actual guarantees unless demo labeling remains clear.
2. `metadata.json` and `.env.example` imply Gemini/server AI capability without a server implementation.
3. Payment mandate and auto-order booleans can diverge via independent plan-screen toggle.
4. Demo date data is fixed to 2026-11-30 through 2026-12-06 and handler-generated streak dates use arithmetic tied to day count; dates drift/stale outside demo context.
5. The nutrition average divides macro totals by number of days represented in `groupsByDay`, while records without resolved catalog items or food groups may not contribute. Inputs are curated/demo values, not verified food measurements.
6. `npm run preview` uses shell expansion syntax not portable to PowerShell.
7. Vite native config loader warns about `__dirname` in `vite.config.ts`.
8. `motion` and `dotenv` appear unused; `@google/genai` is currently unused. Verify lockfile and intended platform before removing any dependency.
9. No frontend component, Express, auth, API, persistence, concurrency or end-to-end tests.
10. Seed labels repeatedly prefix restaurants with “Mock”, appropriately signalling data is not live.

Search found no TODO/FIXME/HACK markers in source. No evidence was gathered for hidden screenshots or externally deployed behavior. Package metadata includes `clean` command `rm -rf`, which is POSIX-specific; it was not run.

## 18. Screenshot-to-Code Mapping

No screenshot/image attachments or screenshot files corresponding to prior designs were found in the repository. The project includes dish image assets and a blueprint PDF only. Therefore screenshot-to-page/data mapping is **unverified** and intentionally not inferred.

## 19. Architecture Diagrams

### Actual system architecture

```mermaid
flowchart LR
  Browser[Browser: React UI + local state]
  Vite[Vite dev server]
  Express[Express static host]
  Dist[dist build assets]
  Seeds[seedData.ts]
  Domain[planner.ts / nutrition.ts / stateMachines.ts]
  Browser --> Seeds
  Browser --> Domain
  Browser -. dev asset serving .-> Vite
  Browser -->|production GET| Express
  Express --> Dist
  Express -->|GET /healthz| Health[health JSON]
```

### Frontend and “backend” module map

```mermaid
flowchart TD
  Main[src/main.tsx] --> App[src/App.tsx]
  App --> Home[HomeView]
  App --> Plan[PlanView]
  App --> Orders[OrdersAndSlotsView]
  App --> Nutrition[NutritionAndStreaksView]
  App --> Visuals[SwiggyVisuals]
  App --> Seeds[data/seedData.ts]
  App --> Planner[domain/planner.ts]
  App --> Nutri[domain/nutrition.ts]
  App --> State[domain/stateMachines.ts]
  Server[server.mjs] --> Static[dist static files]
  Server --> Health[GET /healthz]
  Missing[No business API, DB, auth, workers, or provider clients]
```

### Data relationships (TypeScript-only, not persisted)

```mermaid
erDiagram
  PERSONA ||--o{ PLANNED_MEAL : informs_demo_schedule
  PLANNED_MEAL }o--|| MENU_ITEM : menuItemId
  PLANNED_MEAL }o--o| CAMPUS_SLOT : optional_slotId
  SIMULATED_ORDER }o--|| PLANNED_MEAL : plannedMealId
  SIMULATED_ORDER }o--o| CAMPUS_SLOT : optional_slotId
  HISTORICAL_MEAL }o--|| MENU_ITEM : menuItemId
  STREAK_DAY ||--o{ REWARD_MILESTONE : threshold_calculation
```

### Unimplemented product workflows

```mermaid
flowchart LR
  Plan[Approved local plan] -. would require .-> Scheduler[Scheduled job: absent]
  Scheduler -. absent .-> Validate[Live availability/price/payment validation]
  Validate -. absent .-> Provider[Swiggy/restaurant/payment providers]
  Provider -. absent .-> Persist[Order DB + event/reconciliation store]
  Slot[Campus slot demo state] -. absent .-> Batch[Batch coordinator / rider service]
  Batch -. absent .-> Pickup[Secure pickup verification]
```

Deployment configurations offer two supported shapes: Vercel/Render static hosting of Vite `dist`, or a Node/Express host serving `dist` and `/healthz`. No separate runtime backend service is required for the existing client-side demo.

## 20. Prioritised Recommendations

Effort is a rough engineering estimate for future work, not work performed in this audit.

### P0 — Critical before real orders or payments

1. **Define and implement a trusted server boundary for identity, consent, plan policy and ordering.** Evidence: all app state and validation are in `App.tsx`/`planner.ts`; Express only serves files. Expected improvement: enforce tenant identity and safety server-side. Dependencies: product requirements, auth and deployment decisions. Risk: high architectural scope. **Large**.
2. **Do not connect real payment or food ordering to simulated controls.** Design a provider-backed mandate/order lifecycle with explicit consent, server-side authorization, idempotency persistence, reconciliation and safe cancellation/refund paths before enabling actual transactions. Evidence: mock IDs/timeline in `App.tsx`; no provider client. **Large**.
3. **Make allergy/diet rules authoritative and improve ingredient-data provenance.** Evidence: catalog declarations in `seedData.ts`, checks only in browser. Include conservative handling, synonyms/cross-contact policy and auditable source/version. **Large**.

### P1 — Core product workflows

4. Implement persistent account/profile/preferences/budget and approved schedule APIs/schema. Current state resets on refresh. Dependencies: DB selection and auth. **Large**.
5. Implement real restaurant/menu availability/pricing integration and server validation; include fees in budget policy. Current catalog and prices are static. **Large**.
6. Build actual campus-slot capacity, cutoff, batch coordination, restaurant acceptance, delivery status and secure pickup verification. Current code is local counters/code. **Large**.
7. Replace implied AI capability with either a genuine server-side Gemini integration plus deterministic output validation/guardrails, or accurately label the deterministic local planner as demo behavior. SDK/key declaration alone is not implementation. **Medium/Large**.

### P2 — Quality and operational readiness

8. Add API/integration/component/browser tests for consent, validation, error cases, race/duplicate handling and order recovery. Existing 8 tests cover only domain helpers. **Medium**.
9. Add runtime input/schema validation, centralized errors/logging, health/readiness checks, rate limits and deployment headers appropriate to selected host. **Medium**.
10. Correct independent auto-order/mandate state semantics and time handling; introduce real timezone-aware dates and tests. Evidence: separate toggle and fixed 2026 demo dates. **Small/Medium**.
11. Review UI accessibility (focus states, tab semantics/current state, contrast and screen-reader flow) and optimize dish images. **Medium**.

### P3 — Later scale and product expansion

12. Add admin, restaurant/menu management, support/refund and operations monitoring only after core service boundaries and permission model are established. **Large**.
13. Add queues/events and load tests after measuring a real API/DB workload; none can be meaningfully load tested now. **Large**.
14. Add analytics and nutrition sources with data provenance and careful health claims. Current numbers are demo values. **Medium/Large**.

## 21. Unverified Areas and Information Gaps

- Deployed Vercel/Render status, real API keys, production database/account, external service access and real Swiggy partnership/API availability were not verified.
- No screenshots or prior design reference files were present for mapping.
- No browser visual/manual interaction run, security penetration test, accessibility scan or load test was performed.
- AI Studio metadata and configuration suggest intended Gemini hosting, but no runnable AI server module is present in repository source.
- Dependency vulnerabilities/license compliance were not audited.
- The checkout had pre-existing modifications and an untracked lockfile; those were preserved and their origin/content beyond code inspection is not asserted.

## 22. Complete File Reference Index

- `package.json`, `package-lock.json`, `.node-version`: scripts, declared/resolved dependencies and runtime version.
- `.env.example`: variable names/documentation (values intentionally omitted).
- `index.html`: HTML entry and metadata.
- `vite.config.ts`, `tsconfig.json`: build, dev server, aliases, compiler settings.
- `src/main.tsx`, `src/App.tsx`: React entry; top-level tabs/state/workflow callbacks.
- `src/index.css`: Tailwind/theme/base/reduced-motion styling.
- `src/components/HomeView.tsx`: home dashboard.
- `src/components/PlanView.tsx`: meal plan view/editor.
- `src/components/OrdersAndSlotsView.tsx`: mandate/order/slot simulation.
- `src/components/NutritionAndStreaksView.tsx`: metrics/recommendations/streak/rewards.
- `src/components/SwiggyVisuals.tsx`: visual primitives and image fallback.
- `src/data/seedData.ts`: all demo catalog/persona/history/order/slot/reward seed data.
- `src/domain/types.ts`: TypeScript domain interfaces/unions.
- `src/domain/planner.ts`: deterministic selection, diet/allergy/budget/repeat validation.
- `src/domain/nutrition.ts`: nutrition metrics and deterministic recommendations.
- `src/domain/stateMachines.ts`: transition maps, streak and unit economics helpers.
- `src/domain/smartplan.test.ts`: eight domain unit tests.
- `server.mjs`: Express static host and health endpoint.
- `vercel.json`, `render.yaml`, `DEPLOYMENT.md`: deployment configuration and notes.
- `metadata.json`: AI Studio metadata; capability declaration not backed by code.
- `public/favicon.svg`, `public/assets/aistudio/SmartPlan_Blueprint_edcf17dd.pdf`, `src/assets/images/*.jpg`: visual/document assets.

## 23. Handoff for the Next Engineer

### A. Project identity and architecture

Swiggy MiseMate is a React/TypeScript Vite prototype. Four screens share top-level React state. Deterministic domain helpers implement useful demo rules. Express is only a static host plus health route. There is no production backend or database.

### B. How to run

Use Node 22. In the nested repository directory: `npm install`, `npm run dev` (Vite on port 3000). For production static files: `npm run build`; for local Express host: `npm start` (port 3000 by default). `npm test` runs 8 domain tests; `npm run lint` is TypeScript checking. No services beyond Node/npm are required for the demo.

### C. Important entry points

- Frontend: `src/main.tsx` → `src/App.tsx`.
- Screens: `src/components/*View.tsx`.
- Domain logic: `src/domain/planner.ts`, `nutrition.ts`, `stateMachines.ts`.
- Seed data: `src/data/seedData.ts`.
- Express static entry: `server.mjs`.
- API routes: only `GET /healthz`; no DB initialization, AI route or background worker.

### D. Core feature map

| Feature | Frontend / logic | Persistence/integration | Status |
|---|---|---|---|
| Weekly planning and safety checks | `PlanView.tsx`, `planner.ts`, `App.tsx` | None | Local deterministic prototype |
| Nutrition and swaps | `NutritionAndStreaksView.tsx`, `nutrition.ts` | Seeded history only | Local rule-based prototype |
| Orders/payments/reconciliation | `OrdersAndSlotsView.tsx`, `App.tsx` | No provider/DB/job | Simulated |
| Campus batches/pickup | `OrdersAndSlotsView.tsx`, `App.tsx` | No service/DB | Simulated |
| Streaks/rewards | `NutritionAndStreaksView.tsx`, `stateMachines.ts` | No event/coupon service | Simulated |

### E. Critical implementation knowledge

- Diet, allergy, budget and repeat validation lives in browser-only `planner.ts`; move authoritative checks to a trusted server before any real order flow.
- “AI plan” and “Nutrition Agent” are deterministic local logic; there is no Gemini SDK call despite package/config metadata.
- Mandate, auto-order, mock provider, reconciliation, schedule and campus delivery are React state and display copy, not external operations.
- No state survives reload. Do not interpret mock idempotency keys, “atomic” language or pickup codes as concurrency/security guarantees.
- Nutrition facts include demo/curated and restaurant-declared values; they are not verified medical advice.

### F. Current problems

No backend API/database/auth; no true provider/AI integration; simulated payment/order and pickup workflows; fixed demo dates; independent auto-order/mandate toggles; limited tests (8 domain only); Vite `__dirname` warning; PowerShell portability issue in preview script.

### G. Ten next tasks in priority order

1. Define product boundaries, threat model, auth and trusted service architecture.
2. Choose persistent database and define validated models/migrations for profiles/plans/orders/slots/events.
3. Implement server-side profile and schedule persistence with tenant authorization.
4. Implement server-enforced diet/allergy/budget checks with vetted ingredient data.
5. Specify and integrate order provider; establish idempotent create/query/reconcile/cancel behavior.
6. Integrate payments through a provider mandate/tokenization flow; never store raw payment credentials.
7. Implement campus slot capacity/batching and secure pickup verification.
8. Decide genuine AI service versus local heuristic and align metadata/UI wording; validate model outputs server-side.
9. Add API, integration, UI and end-to-end tests for safety and recovery paths.
10. Add observability/security hardening and test the deployment shape in a sandbox before any live operations.

### H. Warnings for future changes

Preserve the existing user changes in the working tree. Treat all demo “atomic/idempotent/scheduled/agent” claims as non-operational until backed by backend implementations. Do not put Gemini or payment secrets in browser code. Do not enable real payments/orders until server-side authorization, idempotency, provider reconciliation, cancellation/refunds, and allergy policy safeguards are implemented and tested.

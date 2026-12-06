# Swiggy MiseMate — Backend Architecture and Implementation Blueprint

**Purpose:** analysis-only implementation handoff for Muse.  
**Repository inspected:** current working tree at `D:\Downloadss\Swiggy-MiseMate\Swiggy-MiseMate`.  
**Scope:** proposed backend design; this report did not alter application source, install packages, connect a database, seed data, or deploy services.  
**Product boundary:** all ordering and payment flows described here are simulations. No real Swiggy, restaurant, payment, SMS, email, or delivery-provider integration exists in this repository.

---

## 1. Executive summary

The current application is a React/Vite prototype with four screens. `src/App.tsx` owns the demo’s business state in React hooks, and `src/data/seedData.ts` supplies three example student personas, a 19-item mock menu, plan/history/order/slot/streak examples, and rewards. Domain rules for deterministic planning, dietary filtering, nutrition summaries, and order/batch transitions exist in TypeScript, but the browser is currently the authority for those rules and state changes. No student account, persistent application database, business API, payment ledger, job worker, or admin interface exists.

The only existing backend functions are Express health and custom-language translation endpoints. A Vercel function exposes the same translation service. The OpenAI key is server-side by design; custom packs are cached in the browser and process memory, not associated with authenticated users or persisted in a shared service. Six built-in dictionaries exist, but their coverage is uneven: the current English catalogue has 261 keys; Hindi has 233; Hinglish, Punjabi, Bengali, and Tamil each have 153. The provider fills missing built-in entries from English. Consequently, the current system is operational localization scaffolding, not complete translation coverage.

### Recommended destination

1. **Backend:** extend the existing Express server into a modular monolith. Do not migrate to Fastify or run Express and Fastify together. Keep route handlers thin and split domain modules into route, schema, service, and repository layers.
2. **Database:** MongoDB Atlas replica-set cluster with Mongoose, aligned with the project’s existing product blueprint and document-shaped plan snapshots. Use strict schemas, compound unique indexes, transactions for order/payment and slot membership consistency, and optimistic concurrency for plan versions. If MongoDB is not a fixed project requirement, re-evaluate PostgreSQL before implementation; the orders, payment ledger, memberships, and uniqueness constraints are relational workloads.
3. **Background work:** begin with durable `scheduledJobs` and `outboxEvents` documents plus one separately runnable worker process that atomically leases jobs from MongoDB. Do not use browser timers. Defer Redis/BullMQ until measured queue throughput, latency, or multi-worker coordination requires it. If BullMQ is later adopted, MongoDB remains the durable source of job intent and reconciliation recovers missing queue jobs.
4. **Deployment:** use Render for the API/static web service and a separate Render background worker from the same repository when scheduled orders are implemented. Vercel can continue to host a static frontend, but its serverless function is not the durable scheduler. For the first full-stack staging system, one Render web service plus MongoDB Atlas is the lowest-change path.
5. **Payments:** implement a `MockPaymentProvider` interface only. Persist explicitly simulated methods, mandates, payment attempts, and refunds. Never collect card numbers, CVVs, UPI PINs, bank passwords, or call a real payment provider.
6. **Frontend integration:** keep the four existing screens and visual design. Replace the App-owned source of truth with typed API calls and screen-specific loading/error/empty states; retain local component state only for transient UI state.

### Immediate implementation blockers

- The repository needs a product decision on allowed student sign-in identifiers and email verification/reset delivery before production auth can be completed.
- The real restaurant/menu data, allergen verification process, campus list, slot policy, refund rules, and delivery responsibility are not present. Seed only clearly labelled demo records until those sources are approved.
- The API must not claim allergy safety based on the current mock `known` flag; verified ingredient and cross-contact information is absent.
- The existing custom-language dictionaries do not cover the full current catalogue and browser storage is not a cross-device account preference.
- Existing fixed demo dates and simulated user interactions need migration to persisted, server-authoritative records before becoming multi-user.

---

## 2. Repository safety and current inventory

### Working-tree state

`git status --short` was inspected first. Existing modifications and untracked files were left intact. In particular, the pre-existing `index.html`, `.env.example`, branding, package/lockfile, deployment, and UI changes, plus `SWIGGY_MISEMATE_COMPLETE_PROJECT_AUDIT.md`, `api/`, `server/`, and `src/i18n/`, were not overwritten. This task added only this report.

### Current source tree

```text
src/main.tsx                         React entry; wraps App in I18nProvider
src/App.tsx                          all business demo state and screen orchestration
src/data/seedData.ts                 personas, mock menu, plans, history, orders, slots, streaks, rewards
src/domain/types.ts                  front-end entities and state unions
src/domain/planner.ts                deterministic plan generation/validation and paise formatting
src/domain/nutrition.ts              deterministic nutrition/diversity metrics and recommendations
src/domain/stateMachines.ts          order/batch transition tables, streak and unit-economics functions
src/components/HomeView.tsx          Home screen; receives all data/actions as props
src/components/PlanView.tsx          Plan screen; receives all data/actions as props
src/components/OrdersAndSlotsView.tsx Orders/slots screen; receives all data/actions as props
src/components/NutritionAndStreaksView.tsx Nutrition/rewards screen; receives all data/actions as props
src/components/SwiggyVisuals.tsx     brand/demo/food visual components
src/i18n/                            dictionaries, language selector, provider, local cache
server.mjs                           Express static server + health + translation route
server/translationService.mjs        server-side OpenAI Responses API translation
server/translationValidation.mjs     language and translation result validation
api/i18n/translate.mjs               Vercel serverless translation handler
vite.config.ts                       Vite development server; /api proxy to 127.0.0.1:3001
render.yaml                          Render Node web-service Blueprint
vercel.json                          Vite static output and translation function config
DEPLOYMENT.md                        current local/deployment guidance
package.json                         Node 22, React/Vite/Express/OpenAI dependencies and scripts
```

No admin screens, auth components, API client, database models, migrations, persistence adapter, job worker, payment provider adapter, queue, or application integration test suite exists.

### Existing runtime dependencies

Production dependencies currently include React 19, Vite 8, Express 4, OpenAI SDK, `dotenv`, Tailwind Vite integration, Lucide, and Motion. No database driver/ODM, auth/session library, schema-validation library, API query cache, logger, or queue library is declared. Do not add all prospective packages up front; add only those required by the phase being implemented and lock versions then.

### Existing routes and server behavior

| Route | Current behavior | Persistence/auth |
|---|---|---|
| `GET /healthz` | Returns `{ status: "ok" }` | None |
| `POST /api/i18n/translate` | Validates a one-field JSON body, rate-limits in process, calls shared translator | No user auth; no database |
| Other paths | Express static serving / SPA fallback | No business API; unknown `/api/*` paths can fall through to SPA HTML |
| Vercel `POST /api/i18n/translate` | Same translation service with in-process limiter | Serverless-instance memory only |

The local Vite dev server on port 3000 proxies `/api` to Express on 3001. The Render Blueprint currently runs one Node web service, builds Vite, and serves `dist` using Express. Vercel builds `dist` and exposes the translation function; it has no persistent worker. No database URL is currently configured. `.env.example` names `OPENAI_API_KEY`, `OPENAI_MODEL`, and optional `PORT`; no secret values are included here.

---

## 3. Current multilingual implementation status

| Capability | Actual state |
|---|---|
| English/Hindi/Hinglish/Punjabi/Bengali/Tamil | Local JSON dictionaries exist. English has 261 keys; Hindi 233; each other built-in dictionary has 153. Missing keys fall back to English in `I18nProvider`. |
| Screen integration | Translation hook is wired into `App` and the four major screen components; some visible strings remain hardcoded or data-derived in English. Full localization is not verified. |
| Custom language | Selector submits a Unicode language name to `/api/i18n/translate`; result metadata and a complete pack are checked before switching. |
| OpenAI | Server-side `OpenAI.responses.create`, model pinned to `gpt-6-luna`, `reasoning.effort: "none"`, `max_output_tokens: 5000`, SDK retries disabled, 25-second timeout, structured JSON schema. |
| API key | Read from server `process.env.OPENAI_API_KEY`; no `VITE_` key. Prior browser-bundle scan passed. Never move the key to client config. |
| Cache | LocalStorage preference and custom packs, plus process memory cache/in-flight dedupe. Server cache is per process and not durable/shared. Client stores packs by catalogue version. |
| Built-in spend guard | Built-in aliases are handled in the selector/provider and rejected server-side before model use. |
| RTL | `dir` is set from locale for common RTL language prefixes. Needs RTL layout validation. |
| Account preference | Not associated with a user; no auth or profile API exists. |
| Error/rate controls | Safe public error mapping, JSON body limit on Express, 3/IP/minute in-process limits. The maps are per process and not a production-wide limiter. |

### Integration design

Keep canonical English and built-in dictionaries as build assets. Persist only the user’s `localeId`, selected custom pack version, and optional custom-language metadata on the profile. Do not copy the full pack into each user record. Store shared custom packs in a `languagePacks` collection (or immutable object storage plus metadata) keyed by normalized language identifier, BCP-47 locale, model/catalogue version, and pack version. A custom pack is public UI text and should contain no user data. Continue to allow local pack cache for offline rendering, with server version as the source of truth when authenticated.

The translation endpoint remains `/api/i18n/translate` for compatibility. Keep it unauthenticated only if the product intentionally supports pre-login language creation, and protect spend with shared IP/device/account quotas, bounded global concurrency, provider budget alerts, dedupe, and durable successful cache. Do not translate on navigation, render, or language switching when a valid pack is already cached. Future authenticated preference save is `PUT /api/v1/users/me/preferences/language` and stores only the pack ID/version.

---

## 4. Frontend-to-backend migration inventory

### Global app state in `src/App.tsx`

`App` creates `personaId`, approved/draft plan, plan version, plan pause, mandate state, auto-order flag, simulated order list, slot list, low-coverage demo toggle, recommendations, streak days, redeemed coupons, toast, and active tab with React `useState`. Initial values come from `seedData.ts` and deterministic domain functions. These values disappear on refresh and are shared only inside one browser tab. The only intentional browser persistence found is language preference/custom packs in `I18nProvider`.

### Existing screen-to-data trace

| Screen/component | Current inputs and logic | Future API source/actions |
|---|---|---|
| Home — `HomeView` | Persona, menu map, weekly computed spend, plan meals, mandate/auto-order booleans, streak count, static nutrition metrics, campus slots. No fetch. | `GET /api/v1/dashboard`; actions call meal skip, campus slot join/leave, plan generation, auto-order settings. Dashboard aggregates current approved plan, budget, next meal, streak, and next eligible slot. |
| Plan — `PlanView` | `approvedMeals`/`draftMeals`, `approvedVersion`, static 19-item catalogue, deterministic validation in `planner.ts`; child state for selected day/edit/filter. | `GET /meal-plans/current`, `POST /meal-plans/:id/versions`, `POST /versions/:version/validate`, `POST /versions/:version/approve`, meal replace/skip/restore/copy, pause/resume. Backend returns validation issues and immutable version number. |
| Orders & Slots — `OrdersAndSlotsView` | Local mandate, `autoOrderActive`, order timeline, simulated timeout toggle, local slots, deterministic pickup code. | Payment-method and mandate demo endpoints, `POST /orders`, order timeline/cancel, auto-order settings, slots/joins/batches, one-time pickup verification. UI should display “SIMULATED” on all payments/orders. |
| Nutrition & Rewards — `NutritionAndStreaksView` | `INITIAL_ORDER_HISTORY` and menu produce computed metrics/recommendations; streaks/reward milestones local; coupon codes marked redeemed in React. | Nutrition summary/history/recommendations, approve/dismiss swap to draft, verified meal events/streak projection, reward eligibility/claim history, advance pause command. |
| Header / language selector | `I18nProvider` local selection and custom packs. | Authenticated profile language preference when signed in; preserve local pre-login choice, merge on login. |

### Misleading demo semantics that Muse must not treat as implemented

- `handleSimulateNextOrder` assigns a local order ID and `MOCK-*` reference; it does not call a provider or persist anything. Its notes mention atomic claims, price tolerance, and a reconcile job, but no CAS, provider, queue, or reconciliation endpoint exists.
- The timeout checkbox directly creates a `SUBMISSION_UNKNOWN` local order. There is no actual uncertain request.
- `handleAdvanceOrderState` locally advances an order; delivery and streak changes are not verified server events. It also schedules a state setter from inside another state updater, which should not be copied to server logic.
- Mandate “authorization” is a state setter. There is no payment method, mandate authorization, cap enforcement, transaction, refund, or consent record. The Plan screen can toggle auto-order independently, so current flags may diverge.
- Campus pickup code is a predictable six-digit formula from current local member count. It is not random, per-order, expiring, or one-time. `handleVerifyPickupCode` compares client state only.
- Joining a slot increments a local count without multi-user concurrency. Closing a batch sets state directly to `AT_DROP_POINT`; it does not walk the existing `BATCH_TRANSITIONS` table.
- Coupon redemption accepts a code supplied by the UI and only adds it to an array; it does not evaluate eligibility, expiry, one-time claims, or order redemption.
- Skipping/restoring meals can mutate the approved array directly and does not create a plan version or event log.
- Plan dates are fixed to 30 Nov–6 Dec 2026 in `seedData.ts`. Streak date generation is hardcoded around 5 Dec 2026. These must become timezone-aware server dates and cannot be copied as production clock logic.

---

## 5. Target architecture and stack decision

### Decision: extend Express as a modular monolith

**Select Option A: extend existing Express.** It is already the Node 22 runtime in local development and Render production configuration, and currently owns static serving and the translation API. A route/module refactor is smaller and safer than migrating a working prototype to Fastify. Fastify offers useful schema-first routing and encapsulation, but would add a framework migration without a current throughput problem. A separate API service (Option C) would require cross-origin configuration, multiple deployment/env contracts, duplicated health/observability, and frontend URL configuration before there is a team or scale need.

Keep the browser app, Express API, and worker as **separate runtime processes/deployables from one repository** once jobs exist. Do not put a long-running scheduler in a Vercel function or in the frontend server process. Express routes should validate/authorize, invoke a domain service, and serialize a response; services own business rules; repositories own Mongoose calls. Modules communicate through exported service contracts or events, never by importing each other’s model internals.

### Options

| Option | Benefits | Costs/risks | Decision |
|---|---|---|---|
| A. Extend Express | Lowest code/deploy migration; same local proxy, package, Render Node server; existing translation route stays | Must add route schemas, error model, service boundaries, worker separation; Express 4 async/error patterns need deliberate wrapper | **Recommended** |
| B. Migrate to Fastify | Strong schema-first design, encapsulated plugins, good request typing | Rebuild server, static serving and translation route; update hosting and tests; migration is unrelated to first data persistence need | Reject for current phase |
| C. Separate API service | Independent deployments/scaling and isolation | CORS/API base URL changes; duplicate ops; more moving pieces; Vercel cannot run persistent jobs | Revisit only with team/org scaling need |

### Database decision: MongoDB Atlas + Mongoose, with transaction safeguards

Use MongoDB Atlas/Mongoose in line with the repository’s 117-page SmartPlan blueprint and its naturally document-shaped menu, preference, nutrition facts, and immutable plan-version snapshots. Mongo supports replica-set multi-document transactions and unique compound indexes; require an Atlas replica-set environment and exercise these transaction paths in tests. Do not use standalone Mongo for order/payment consistency tests.

**Trade-off:** orders, payment ledger entries, slot membership, and account relations are relational. PostgreSQL would be a strong alternative and may be simpler for cross-entity constraints/reporting. The project blueprint already selects Mongo, so the low-disruption recommendation is to retain it, but Muse must not model all records as one giant embedded document. If product ownership does not require Mongo, conduct a short PostgreSQL-vs-Mongo decision before creating any schema; changing later is expensive.

### Proposed package families (add only in implementation phase)

- `mongoose` for schemas, indexes, sessions, and transactions.
- `zod` (or another one chosen validator) for external request/query validation and typed parsing; do not rely only on Mongoose validation for HTTP input.
- `argon2` for password hashes; choose and test parameters on the target Render runtime. Never use a fast general hash or reversible encryption for passwords.
- A maintained Mongo-backed session store or a purpose-built hashed opaque session collection. Prefer opaque cookie sessions over browser-accessible JWTs for this first-party same-site web app.
- `pino`/`pino-http` for structured logs with redaction.
- `express-rate-limit` with a shared Mongo store for the first scale, or a shared Redis limiter later. Existing in-memory Maps are not fleet-wide protection.
- `@tanstack/react-query` is a reasonable frontend option for server cache/invalidation, but may be deferred in favor of a small typed API layer if only four screens remain.
- Defer BullMQ/Redis until durable Mongo lease-worker throughput is inadequate or queue scheduling/operations justify it.

---

## 6. Full backend/module architecture

Suggested target source layout (not present today):

```text
server/
  app.mjs, index.mjs, config/, middleware/, http/{routes,schemas,errors}/
  modules/{auth,users,campuses,catalog,preferences,plans,budget,nutrition,
           orders,payments,autoOrder,delivery,rewards,notifications,support,admin}/
    *.routes.mjs, *.schema.mjs, *.service.mjs, *.repository.mjs, *.model.mjs
  jobs/{worker.mjs,registry.mjs,scheduledOrder.worker.mjs,reconcile.worker.mjs,sweeper.mjs}
  shared/{db,clock,ids,idempotency,outbox,logger,errors}/
  translation/ (existing service retained and moved only with compatibility tests)
```

Do not implement every candidate module in one commit. Create a module when its roadmap phase begins. `server.mjs` should become bootstrap/wiring only; keep current translation route working while route registration is refactored.

### Module responsibilities

| Module | Owns |
|---|---|
| Auth/users | Registration, login/logout, sessions, profile, consent records, export/deletion request |
| Campus/catalog | Campus, pickup points, demo restaurants/menu, availability and menu provenance |
| Preferences/restrictions | Diet, cuisine, dislikes, declared allergies, language preference, consent/version |
| Plans | Draft/approved versions, planned meal identity, deterministic generation, server-side validation, pause/skip/replace |
| Budget | Budget config, paise calculations, price quotes, ledger projection and alerts |
| Nutrition | History inputs, quality/provenance, deterministic diversity metrics, grounded recommendation rules |
| Payments | Mock methods/mandates, simulated attempts, refunds, immutable transaction log |
| Orders/auto-order | Order creation/state transition, idempotency, scheduled intent, reconciliation simulation |
| Delivery | Slot capacity/membership, batches, pickup-code hash, verification attempts |
| Streak/rewards | Verified meal events, day projection, milestones, coupons and claims |
| Notifications | In-app records and read state; no SMS/push requirement in MVP |
| Admin/support | Campus/catalog/slot operations, support tickets, audit trail; needs a new admin UI |
| Translation | Existing OpenAI translation service; language catalogue/cache lifecycle, quota and usage reporting |

---

## 7. Database model, indexes, and retention

Use ObjectId references across independently queried/owned entities. Embed bounded values that are read/written as one aggregate (allergy/preferences settings; menu nutrition facts; immutable version meal snapshots). Avoid unbounded arrays of orders, notifications, sessions, or audit events inside user documents. Every user-owned read/update must include `userId` in the repository filter; do not fetch by arbitrary `_id` and authorize afterward.

All document shapes below are proposed. Use Mongoose timestamps, strict mode, enums, and input-level Zod schemas. Use `Date` in UTC for instants; store an explicit IANA `timeZone` (default campus/student `Asia/Kolkata`) and local service date where business grouping requires it. Store INR as integer paise and validate `Number.isSafeInteger(value) && value >= 0`.

| Collection | Purpose / fields (types) | Relationships / indexes / controls |
|---|---|---|
| `users` | `_id:ObjectId`, `emailNormalized:String`, `passwordHash:String`, `role:STUDENT\|ADMIN`, `status`, `emailVerifiedAt:Date|null`, `createdAt`, `deletedAt` | Unique `emailNormalized`; do not expose hash. Role assignment server-controlled; no self-service admin registration. |
| `sessions` | `_id`, `userId`, `tokenHash`, `createdAt`, `expiresAt`, `lastSeenAt`, `revokedAt`, coarse device label | Unique `tokenHash`; index `{userId,revokedAt}`; TTL on `expiresAt` only after expiry; raw session token only in Secure HttpOnly cookie. |
| `passwordResetTokens` | `userId`, `tokenHash`, `expiresAt`, `usedAt` | Unique token hash; TTL `expiresAt`; never log token. Email delivery vendor remains undecided. |
| `studentProfiles` | `userId`, name, college/program, `campusId`, residence type/label, `timeZone`, locale preference, `profileVersion` | Unique `userId`; address/drop point should be optional and visibility-limited; do not seed fabricated students as real. |
| `userPreferences` | `userId`, diet enum, cuisine include/exclude, disliked ingredient keys, spice preference, meal-time settings, declared allergens, consent/version references | Unique `userId`; validate vocabularies. Allergy changes invalidate/revalidate future drafts and jobs. |
| `consents` | `userId`, purpose, noticeVersion, granted/withdrawn timestamps, source, locale | Index `{userId,purpose,createdAt}`; append-only history. Separate purposes (profile, personalization, analytics, custom language, scheduled ordering). |
| `campuses` | name, slug, timezone, status, configurable slot policies, demo flag | Unique slug; admin only. No universal min batch size assumption. |
| `pickupPoints` | `campusId`, name, address/instructions, geospatial point only if genuinely needed, status | Index `{campusId,status}`; parent campus reference; expose only eligible campus points. |
| `restaurants` | campus/serviceability refs, name, demo/partner source, status, opening windows, declared license metadata where needed | Index `{campusIds,status}`; seeded records marked `DEMO`; no private Swiggy API assumption. |
| `menuItems` | restaurant, name, cuisines, meal types, integer `pricePaise`, diet labels, availability, serving windows, ingredient/allergen declaration with source/review date, nutrition fact `{values,quality,source,datasetVersion}`, demo flag | Index `{restaurantId,available,mealTypes}` and `{campusIds,available}`; strict server policy. Allergen unknown is not “safe” for a student with declared allergens. |
| `mealPlans` | `userId`, period type, `periodStart`, `periodEnd`, timezone, state, `currentApprovedVersion`, `__v` | Index `{userId,periodStart,periodType}`; at most one active plan for user/period via unique partial index. |
| `mealPlanVersions` | `planId`, version number, state, source (USER/DETERMINISTIC/AI_SUGGESTION), createdBy, immutable embedded meal snapshots, validation summary, notes | Unique `{planId,version}`; one approved version per plan via unique partial index; compare-and-swap `__v`. Snapshots retain item price/name/nutrition provenance used at approval. |
| `plannedMeals` | `userId`, `planId`, logical `mealSlotId`, approved version ref, date, meal type/time, menu item ref + quoted snapshot, status/outcome, slot ref | Unique `{userId,mealSlotId}` for logical slot; index `{status,targetAt}` for worker; index `{userId,istDate}`. Stable slot identity prevents one meal from ordering twice across plan versions. |
| `userBudgets` | `userId`, currency `INR`, daily/weekly/monthly/per-meal caps in paise, effective date, version | Unique `{userId,effectiveFrom}`; integer validation; only current effective budget used for new approval/order. |
| `budgetLedgerEntries` | `userId`, order/payment refs, type (simulated debit/refund/adjustment), amountPaise signed integer, source, occurredAt, idempotency key | Unique idempotency key; append-only; order snapshots remain source of transaction amount. Avoid floating-point aggregation. |
| `orders` | `userId`, `plannedMealId`, immutable item/restaurant/fee/discount/total snapshot in paise, delivery slot, simulated flag, state, payment ref, idempotency key, timestamps | Unique `{userId,idempotencyKey}` and unique `{userId,plannedMealId}` where one order per logical planned meal; indexes `{userId,createdAt}`, `{state,updatedAt}`. `simulated:true` required for this scope. |
| `orderEvents` | `orderId`, from/to state, actor/system, event key, safe note, `at` | Unique `{orderId,eventKey}`; index `{orderId,at}`; append-only. Never record secrets or raw pickup codes. |
| `paymentMethods` | `userId`, method type `DEMO_WALLET\|DEMO_UPI`, nickname, masked fake suffix, status, `simulated:true` | No actual bank/card/UPI identifiers or credentials. Unique user + demo method alias as needed. |
| `mockMandates` | `userId`, payment method ref, status, caps in paise, consent version/time, next eligible time, revokedAt | Unique one current active mandate per user; every mutation audited. Copy “demo only” into API/UI response. |
| `mockPayments` | `userId`, `orderId`, mandate, `provider=MOCK`, reference, status, amountPaise, idempotency key, requested/settled timestamps, simulation scenario | Unique provider reference and idempotency key; index `{userId,createdAt}`. Do not use real payment credentials or payment APIs. |
| `mockRefunds` | payment/order refs, amountPaise, reason, state, idempotency key, created/settled time | Unique idempotency key; bounded amount `<=` refundable successful simulated amount; append event. |
| `deliverySlots` | campus/pickup point, date, local start/end/cutoff, timezone, fee and individual fee paise, min/max config, eligible restaurant IDs, state | Index `{campusId,serviceDate,state}`; settings configurable. |
| `campusBatches` | slot, restaurant, state, capacity, memberCount, timestamps, version | Unique `{slotId,restaurantId}` for one batch per group; conditional atomic capacity update; transactions protect membership + counter. |
| `batchMemberships` | batch/slot/user/planned meal, status, joined/left time | Unique active `{batchId,userId,plannedMealId}`; query indexes; slot join must be idempotent. |
| `pickupVerifications` | order/membership ref, hash of random code, expiry, attempts, verifiedAt, invalidatedAt | Unique order/code hash; TTL on expiry (retain non-secret event separately); one-time atomic consume; only return raw code once to entitled student. |
| `nutritionRecords` | user, meal/order refs, fact snapshot, quality/source, recordedAt | Unique source meal/record key; indexes `{userId,recordedAt}`. Preserve `MEASURED/ESTIMATED/RESTAURANT_DECLARED/UNKNOWN`; never imply medical verification. |
| `nutritionRecommendations` | user, trigger facts, source facts, proposed item, cost/protein deltas, quality, status, generatedAt, plan version | Index `{userId,status,generatedAt}`; approve only after revalidation and create plan draft/version, never mutate an approved plan silently. |
| `mealEvents` | user, planned meal/order refs, event type, service date, evidence/source, idempotency key | Unique `{userId,idempotencyKey}`; only verified completion or explicit supported exceptions affect streak. |
| `streaks` | user, current/best, last processed date, version, computedAt | Unique `userId`; derive from events/pauses; transactional or deterministic recompute. Avoid date arithmetic in client. |
| `streakPauses` | user, date range, reason category, createdAt, state | Unique `{userId,date}` as appropriate; policy-controlled limits; do not store free-text reason unless needed. |
| `coupons` | code, milestone, discountPaise, minOrderPaise, valid dates, terms/version, status | Unique code; admin-configured. |
| `rewardClaims` | user, coupon/reward, eligibility event, claim state, expiry, redeemed order | Unique `{userId,couponId}`; transaction with eligibility record prevents duplicate claim. |
| `notifications` | user, type, safe payload refs, locale key/params, createdAt, readAt | Index `{userId,createdAt}` and unread view; cap/retention policy; store translation key/parameters, not duplicated localized prose. |
| `supportTickets` | user, category, subject, status, safe messages, admin assignment, timestamps | Index `{userId,createdAt}`, `{status,updatedAt}`; redact sensitive food/payment data from logs. |
| `languagePacks` | normalized language key, BCP-47 code, native name, catalogue version, model, pack version, translation map, token usage, createdAt | Unique `{languageKey,catalogueVersion,model}`; cache only validated pack; never embed into each profile. Bound retention/version cleanup. |
| `idempotencyRecords` | user/scope/key hash, request hash, response ref/status, createdAt, expiresAt | Unique `{scope,userId,keyHash}`; reject same key with different request hash; TTL after retry horizon. Durable order/payment natural keys remain independently unique. |
| `outboxEvents` | aggregate type/id, event type, payload refs, createdAt, publishedAt, attempts | Unique `{aggregateId,eventKey}`; worker scan `{publishedAt,createdAt}`; payload avoids personal data. |
| `scheduledJobs` | job type, dueAt UTC, business timezone/date, aggregate ref, state, lease owner/until, attempts, nextAttemptAt | Index `{state,dueAt}`, unique `{jobType,aggregateId,revision}`; atomic lease; retain completed jobs per audit policy. Do not TTL unprocessed jobs. |
| `auditLogs` | actor, role, action, target type/id, timestamp, request/correlation ID, redacted metadata | Index `{targetType,targetId,createdAt}` and `{actorId,createdAt}`; append-only access-controlled; define retention before production. |
| `systemSettings` | versioned campus fee/slot policies, demo mode, feature flags | Unique key; admin-only, audited; no secrets in database. |

### Integrity, transaction, and concurrency rules

- MongoDB Atlas must be replica-set capable for multi-document transactions. Use short transactions; never hold one open while calling OpenAI, sending email, or waiting for user interaction.
- Plan approval: validate outside/inside transaction against a catalog snapshot, update plan with expected `__v`, insert immutable approved version and update current pointer in one transaction. Unique partial index prevents two approved versions.
- Order creation/payment simulation: reserve the logical planned meal with a conditional status/version update; insert order and payment intent; append outbox event in the same transaction. Unique keys are the final duplicate defense, not only app checks.
- Slot join: transactionally conditionally increment a batch only while `memberCount < capacity`, insert membership with unique key, and create a pickup-code hash. A duplicate join returns the existing membership; full capacity returns 409.
- State transitions use conditional update filter `{_id,userId,state:expected,__v:expectedVersion}` and append event in transaction. Return 409 for stale/illegal transitions.
- Refund/claim/streak use unique event or idempotency indexes so retries cannot double-credit or double-claim.
- References are not foreign-key enforced by Mongo. Validate owner and parent state in services; use transactions for cross-document writes and periodic integrity checks for orphaned references.

### Data retention / deletion

Set an explicit retention table with product/privacy review before real student launch. Expire sessions/reset tokens, pickup-code hashes, and short-lived idempotency responses through TTL where appropriate. Do not expire legal/audit/financial simulation records until their purpose and retention are approved. Account deletion should revoke sessions/jobs, prevent future orders, remove or pseudonymize profile/preferences, handle support records and personal data in event snapshots, and preserve only records that an approved retention basis requires. Provide export and deletion-request workflows. Do not assume a seed cleanup operation is safe in production.

---

## 8. Authentication, authorization, profiles, and safety policy

### Authentication baseline

- Start with Student and Admin roles only. Restaurant Partner and Support Staff are future roles unless a current operational owner exists. Do not allow public role selection to create Admin.
- Use verified email + Argon2id password for initial account implementation if the product owner approves email as the identity. Phone/OTP requires an SMS vendor, costs, abuse protection, and privacy review; it is not configured today.
- Use random opaque session IDs in `Secure; HttpOnly; SameSite=Lax` cookies. Persist only a cryptographic hash of the session token, rotate on login/privilege changes, revoke at logout/password reset, and enforce absolute/idle expiry. Keep bearer tokens out of localStorage.
- For cookie-authenticated writes, validate Origin/Host and use CSRF protection. Add rate limits to registration/login/reset and do not reveal whether a specific email exists.
- Keep Admin assignment invite/seed-only with mandatory audit, ideally MFA before production admin operations. Do not add admin accounts to public demo seed.
- Require an adult-account policy for the MVP or implement legally reviewed child onboarding/parental consent before supporting under-18 users; the target college audience does not prove every account holder is an adult.

### Student profile/data boundaries

Required minimum: normalized email, password hash, account status, display name, campus association, consent and session records. Optional: program, residence type, delivery preference, budget, food preferences, allergy declarations, language, timezone. Do not ask age, room-level address, phone, or detailed health information unless there is a clear approved purpose. Use campus pickup point as the default instead of retaining room number. Another student can never read another user’s profile, declared allergies, order/payment history, pickup code, reward, or tickets.

### Allergy and diet policy

Backend is final authority. The current deterministic rule in `planner.ts` blocks unknown item allergen data only when the user has declared allergens; preserve that conservative behavior and add source/version/time to item declarations. At approval and again immediately before order submission, evaluate diet, ingredient exclusions, declared allergens, may-contain/cross-contact status, current item availability, and price limits. Unknown/unverified data for a declared allergen blocks order. For no declared allergy, unknown data should be presented as unknown, not represented as safe. Never claim guaranteed allergy safety without verified ingredient and cross-contact controls from the restaurant. Keep any recommendation non-medical and label estimated/declaration quality.

---

## 9. API contract conventions

Prefix business endpoints with `/api/v1`. Keep existing `/api/i18n/translate` for compatibility during migration, then optionally mount it under `/api/v1/i18n/translate` with a temporary alias. JSON request and response, ISO-8601 UTC timestamps, paise integers, opaque IDs, and explicit `simulated: true` on mock payment/order responses.

Success envelope:

```json
{ "data": { "id": "..." }, "meta": { "requestId": "..." } }
```

Error envelope:

```json
{ "error": { "code": "PLAN_VERSION_CONFLICT", "message": "Refresh the plan and try again.", "retryable": false, "details": [] }, "meta": { "requestId": "..." } }
```

Standard codes: `VALIDATION_ERROR` 400; `UNAUTHENTICATED` 401; `FORBIDDEN` 403; `NOT_FOUND` 404; `CONFLICT`/`IDEMPOTENCY_KEY_REUSED`/`STATE_CONFLICT` 409; `POLICY_VIOLATION`/`ALLERGEN_DATA_UNKNOWN`/`BUDGET_EXCEEDED` 422; `RATE_LIMITED` 429; `INTERNAL_ERROR` 500; `DEPENDENCY_UNAVAILABLE` 503. Never return provider stack traces, password/session hashes, or raw database errors. Validate body, params, and query via a single schema library; reject unknown fields on sensitive operations. All mutating order/payment/slot/claim routes require `Idempotency-Key` (UUID/random opaque, request-hash-bound). State-changing routes accept `If-Match` version/ETag where edit conflicts matter.

### Endpoint catalogue

`S` = authenticated Student; `A` = Admin; `Public` = no account; all admin APIs require role and audit. This is the first useful contract set, not a command to implement every theoretical endpoint. Response columns name the stable shape in `data`.

| Method + route | Role | Request | Response | Rules / side effects |
|---|---|---|---|---|
| `POST /api/v1/auth/register` | Public | `{email,password,displayName,campusInvite?}` | `{user:{id,email,displayName},verificationRequired}` | Normalize email; password policy; create user/profile/consent transactionally; duplicate -> 409; rate-limited. No demo persona switching. |
| `POST /api/v1/auth/login` | Public | `{email,password}` | `{user,csrfToken}` + session cookie | Verify Argon2id; generic invalid-credential error; rotate session; rate-limit. |
| `POST /api/v1/auth/logout` | S | empty | `{loggedOut:true}` | Revoke session and clear cookie; idempotent. |
| `GET /api/v1/auth/me` | S | — | `{user,profile,preferences}` | Session-authenticated; only own record. |
| `POST /api/v1/auth/password-reset-requests` | Public | `{email}` | `{accepted:true}` | Same response regardless of account existence; rate-limited; provider not selected yet. |
| `POST /api/v1/auth/password-resets` | Public | `{token,newPassword}` | `{reset:true}` | One-time expiring token; revoke all sessions; token never logged. |
| `GET /api/v1/users/me/profile` | S | — | `{profile}` | Owner-only. |
| `PATCH /api/v1/users/me/profile` | S | `{displayName,program,residenceType,campusId,timeZone}` | `{profile,version}` | Allowlist fields; campus membership validation; no role/email change here. |
| `PUT /api/v1/users/me/preferences` | S | `{diet,cuisines,dislikes,allergens,mealTimes,budget?}` | `{preferences,version}` | Revalidate future drafts/jobs; audit allergy changes; unknown allergen source blocks unsafe orders. |
| `PUT /api/v1/users/me/preferences/language` | S | `{localeId,languagePackVersion?}` | `{localeId,languagePackVersion}` | Store preference pointer only; verify pack exists; no model call for switch. |
| `POST /api/v1/users/me/consents` | S | `{purpose,noticeVersion,granted}` | `{consent}` | Append grant/withdraw event; withdrawal disables associated purpose. |
| `GET /api/v1/users/me/export` | S | — | `{exportId,status}` | Async export if large; never expose other user IDs. |
| `DELETE /api/v1/users/me` | S | `{confirmation}` | `{deletionRequestId,status}` | Re-authenticate; revoke sessions/jobs, cancel eligible future actions, privacy-reviewed erasure workflow. |
| `GET /api/v1/campuses` | Public/S | `?search=` | `{items:[campus]}` | Return active campus records; demo labels visible. |
| `GET /api/v1/campuses/:campusId/pickup-points` | Public/S | — | `{items:[pickupPoint]}` | Active points only; expose only operational instructions intended for students. |
| `GET /api/v1/restaurants` | S | `?campusId&mealType&date` | `{items:[restaurant]}` | Active/serviceable list; demo/partner source explicit. |
| `GET /api/v1/restaurants/:id/menu` | S | `?mealType&date` | `{items:[menuItem]}` | Price, availability, diet, allergen provenance and nutrition quality returned. |
| `GET /api/v1/dashboard` | S | — | `{profile,planSummary,budget,nextMeal,streak,nextSlots}` | Aggregation from owner-scoped repos; no source-of-truth client math. |
| `GET /api/v1/meal-plans/current` | S | `?period=week|month&date=` | `{plan,approvedVersion,meals,validation}` | Create nothing on GET; no unnecessary regeneration. |
| `GET /api/v1/meal-plans` | S | `?from&to&status` | `{items:[planSummary]}` | Paginated, owner-scoped. |
| `POST /api/v1/meal-plans/generate` | S | `{periodType,startDate,source:"DETERMINISTIC",constraints?}` | `{draft,validation}` | Deterministic rules first; never allow AI to bypass policy. Does not approve/order. Idempotency optional if generation creates a version; preferably required. |
| `GET /api/v1/meal-plans/:planId` | S | — | `{plan,versions,meals}` | Owner filter. |
| `PATCH /api/v1/meal-plans/:planId/draft` | S | `{baseVersion,changes:[{mealSlotId,menuItemId,status,useCampusSlot}]}` | `{draft,validation}` | Optimistic concurrency; validate shape and ownership. |
| `POST /api/v1/meal-plans/:planId/draft/replace-meal` | S | `{mealSlotId,menuItemId,baseVersion}` | `{draft,validation,candidates?}` | Revalidate diet/allergens/price/repeat after replacement. |
| `POST /api/v1/meal-plans/:planId/draft/copy-day` | S | `{fromDate,toDate,mealTypes,baseVersion}` | `{draft,validation}` | Preserve excluded mess/paused slots; validate all copied meals. |
| `POST /api/v1/meal-plans/:planId/draft/validate` | S | `{baseVersion}` | `{ok,violations,totalPlannedPaise}` | Server calculation is authoritative. |
| `POST /api/v1/meal-plans/:planId/approve` | S | `{draftVersion,expectedPlanVersion}` | `{plan,approvedVersion,validation}` | Only valid draft; transactionally supersede prior version, persist snapshots, enqueue permitted schedule intents. |
| `POST /api/v1/meal-plans/:planId/meals/:mealSlotId/skip` | S | `{reasonCode?}` | `{meal,planVersion}` | Server checks status/cutoff; event log; cannot silently mutate history. |
| `POST /api/v1/meal-plans/:planId/meals/:mealSlotId/restore` | S | `{baseVersion}` | `{meal,validation}` | Only eligible skipped future meal; revalidate. |
| `POST /api/v1/meal-plans/:planId/pause` | S | `{from,to,reasonCode}` | `{plan,pause}` | Pause date range; invalidate relevant jobs; no free-text reason by default. |
| `GET /api/v1/budget` | S | `?period=` | `{settings,plannedPaise,simulatedActualPaise,ledgerSummary}` | All values integer paise; explicit treatment of fees/refunds. |
| `PUT /api/v1/budget` | S | `{dailyPaise,weeklyPaise,monthlyPaise,perMealPaise}` | `{settings,version}` | Bounds and integer validation; revalidate draft and scheduled actions; no retroactive charge. |
| `GET /api/v1/nutrition/summary` | S | `?from&to` | `{metrics,coverage,qualitySummary}` | Deterministic server calculation; report provenance and missing-data coverage. |
| `GET /api/v1/nutrition/history` | S | `?cursor&limit` | `{items,nextCursor}` | Owner-scoped, paginated. |
| `GET /api/v1/nutrition/recommendations` | S | `?status` | `{items:[recommendation]}` | Rule-based local generation; no paid LLM required. |
| `POST /api/v1/nutrition/recommendations/:id/approve` | S | `{planId,baseVersion}` | `{draft,validation,recommendation}` | Changes a draft only; server rechecks policy/budget. |
| `POST /api/v1/nutrition/recommendations/:id/dismiss` | S | `{}` | `{recommendation}` | Idempotent state transition. |
| `GET /api/v1/orders` | S | `?from&to&state&cursor` | `{items,nextCursor}` | Owner-scoped; demo flag and fee breakdown. |
| `POST /api/v1/orders` | S | `{plannedMealId,deliveryMode,paymentMethodId?}` + idempotency header | `{order,payment,simulated:true}` | Must refer to an approved future meal; rerun allergy, diet, availability, price tolerance, budget, mandate. Transaction/reservation. Never calls real commerce/payment service. |
| `GET /api/v1/orders/:orderId` | S | — | `{order,items,fees,paymentSummary,simulated:true}` | Filter by owner. |
| `GET /api/v1/orders/:orderId/timeline` | S | — | `{events}` | Only safe event notes. |
| `POST /api/v1/orders/:orderId/cancel` | S | `{reasonCode}` + idempotency header | `{order,refund?}` | Check cutoff/current state; state transition table; create simulated refund only if policy says applicable. |
| `GET /api/v1/payments/methods` | S | — | `{items:[demoMethod]}` | Only fake demo aliases; no actual credentials. |
| `POST /api/v1/payments/methods` | S | `{type:"DEMO_WALLET"|"DEMO_UPI",nickname}` | `{method,simulated:true}` | Does not accept account/card/UPI secret fields; reject unknown fields. |
| `GET /api/v1/payments/history` | S | `?cursor&limit` | `{items:[mockPayment],nextCursor}` | Owner-scoped, label DEMO. |
| `POST /api/v1/payments/:paymentId/simulate` | S | `{scenario:"SUCCESS"|"FAILURE"|"PENDING"}` + idempotency header | `{payment,order,simulated:true}` | Allowed only on owned pending mock payment; scenario chosen for demo/test; transactional consistency. |
| `POST /api/v1/payments/:paymentId/refund-simulate` | S/A | `{amountPaise?,reasonCode}` + idempotency header | `{refund,payment,order,simulated:true}` | No real refund; success payment only; cap amount; admin approval threshold may be configured. |
| `GET /api/v1/auto-order/settings` | S | — | `{enabled,mandate,caps,consent,scheduledCount}` | Single source of truth; don't maintain two independent enable booleans. |
| `POST /api/v1/auto-order/enable` | S | `{mandateId,consentVersion,caps}` + idempotency header | `{settings,mandate,simulated:true}` | Require active mock mandate and explicit consent; enforce user limits. |
| `POST /api/v1/auto-order/disable` | S | `{cancelPendingJobs:boolean}` | `{settings,cancelledJobCount}` | Prevent future claims; explicit handling for already reserved/payment-pending jobs. |
| `GET /api/v1/campus-slots` | S | `?campusId&date&mealType` | `{items:[slot]}` | Current availability/cutoff, campus timezone, fee and capacity. |
| `POST /api/v1/campus-slots/:slotId/join` | S | `{plannedMealId}` + idempotency header | `{membership,batch,feePaise,pickupCode?}` | Validate approved meal, cutoff/capacity/campus; atomic join. Return raw code only to this user and only when issued. |
| `POST /api/v1/campus-slots/:slotId/leave` | S | `{plannedMealId}` + idempotency header | `{membership,batch}` | Before cutoff/lock only; adjust capacity atomically; invalidate code. |
| `GET /api/v1/batches/:batchId` | S | — | `{batch,ownMembership}` | Return no other student's personal details or codes. |
| `POST /api/v1/batches/:batchId/verify-pickup` | S or authorized staff | `{orderId,code}` + idempotency header | `{verification,order}` | Constant-time hash comparison, rate-limit attempts, expire and consume once, authorized batch/order membership. Never expose stored code. |
| `GET /api/v1/streaks` | S | `?from&to` | `{current,best,days,asOf}` | Projection from verified events, exceptions and pauses. |
| `POST /api/v1/streaks/pauses` | S | `{date,reasonCode}` + idempotency header | `{pause,streak}` | Enforce pause policy and date window; idempotent. |
| `GET /api/v1/rewards` | S | — | `{available,claimed,history}` | Compute eligibility server-side. |
| `POST /api/v1/rewards/:rewardId/claim` | S | `{}` + idempotency header | `{claim,coupon}` | Require eligibility; unique claim; server decides coupon. |
| `GET /api/v1/notifications` | S | `?unread&cursor` | `{items,nextCursor}` | Owner-only. |
| `PATCH /api/v1/notifications/:id/read` | S | `{read:true}` | `{notification}` | Owner-only and idempotent. |
| `POST /api/v1/support-tickets` | S | `{category,subject,message}` | `{ticket}` | Strict length/category; do not include payment secrets. |
| `GET /api/v1/support-tickets` | S | `?cursor` | `{items,nextCursor}` | Owner-only. |
| `POST /api/v1/i18n/translate` (existing alias) | Public or S | `{languageName}` | `{id,nativeName,locale,dir,translations,usage,estimate,cached}` | Preserve current validation/model/timeout; global shared quota/cache; built-ins never billed. |
| `GET /api/v1/admin/campuses` / `POST` / `PATCH /:id` | A | Campus fields | `{items}` / `{campus}` | Full validation, audit. |
| `GET /api/v1/admin/restaurants` / `POST` / `PATCH /:id` | A | Demo/partner metadata | `{items}` / `{restaurant}` | Mark demo source; partner credentials not applicable. |
| `POST /api/v1/admin/restaurants/:id/menu-items` / `PATCH /api/v1/admin/menu-items/:id` | A | Item, paise, ingredient/allergen/nutrition provenance | `{menuItem}` | Require source/review metadata for allergen/nutrition facts; version changes invalidate pending order quote. |
| `GET /api/v1/admin/orders` / `GET /api/v1/admin/batches` | A | Filters/cursor | `{items,nextCursor}` | Redact contact info by default; all reads audited if needed by policy. |
| `POST /api/v1/admin/delivery-slots` / `PATCH /:id` | A | Slot schedule/capacity/fees | `{slot}` | Configurable policy, no hard-coded universal batch count. |
| `POST /api/v1/admin/orders/:id/refund-simulate` | A | `{amountPaise,reasonCode}` + idempotency | `{refund,order,simulated:true}` | Admin-only simulated refund; audit. |
| `GET /api/v1/admin/reports/overview` | A | `?from&to&campusId` | Aggregated demo metrics | Role checked; aggregate/minimize student-level data. |
| `GET /api/v1/admin/support-tickets` / `PATCH /:id` | A | filters / `{status,assigneeId}` | `{items}` / `{ticket}` | Role and audit; messages access restricted. |

### Pagination, caching, and public catalog rules

Use cursor pagination for event-like collections (`orders`, notifications, tickets). Cap page size (e.g. 50); never accept arbitrary Mongo sort/projection objects. Public/read catalog can use short server cache keyed by campus/date/meal type and invalidated by admin version. Student-private responses use `Cache-Control: no-store` unless carefully scoped. Add `ETag`/version for plans/preferences; don't cache auth data in shared CDN.

---

## 10. State machines and money/order consistency

The existing `ORDER_TRANSITIONS` is a useful starting point but is frontend-only and mixes commerce submission, payment, refund, and delivery state. Keep separate canonical state machines and link them by IDs/events:

**Mock payment:** `INITIATED -> PENDING -> SUCCEEDED | FAILED | CANCELLED`; only `SUCCEEDED -> PARTIALLY_REFUNDED -> REFUNDED` (or direct `REFUNDED` for full refund). No transition from failed to success for the same attempt; a retry creates a new attempt with a new idempotency key. Pending simulation is resolved by an explicit safe demo action/reconciliation, not a real provider poll.

**Order:** `CREATED -> VALIDATING -> PAYMENT_PENDING -> CONFIRMED -> PREPARING -> READY -> PICKED_UP -> DELIVERED`; alternate terminal paths: `VALIDATION_FAILED`, `PAYMENT_FAILED`, `CANCELLED`, `RESTAURANT_UNAVAILABLE`, `ITEM_UNAVAILABLE`, `SUBMISSION_UNKNOWN`. Cancellation/refund are linked payment/order subflows: `CANCEL_REQUESTED -> CANCELLED` or rejected/continues; successful simulated payment requires a separate simulated refund result. `SUBMISSION_UNKNOWN` is only used to demonstrate uncertain mock service outcome; reconcile by mock idempotency/reference without blindly creating another order.

**Plan:** `DRAFT -> VALIDATED -> APPROVED -> ACTIVE -> COMPLETED`, with `SUPERSEDED`, `REJECTED`, `PAUSED`, `CANCELLED`. Revalidation creates validation metadata; editing an approved plan creates a draft version rather than editing history.

**Batch:** `OPEN -> CLOSING -> LOCKED -> PREPARING -> READY -> AT_DROP_POINT -> COMPLETED`; `PARTIAL`, `FAILED`, `CANCELLED` paths depend on actual operating policy. Use `CLOSING` only as a claim/transition under cutoff; final states must be table-driven and audited.

```mermaid
stateDiagram-v2
  [*] --> CREATED
  CREATED --> VALIDATING
  VALIDATING --> VALIDATION_FAILED
  VALIDATING --> PAYMENT_PENDING
  VALIDATING --> ITEM_UNAVAILABLE
  VALIDATING --> RESTAURANT_UNAVAILABLE
  PAYMENT_PENDING --> PAYMENT_FAILED
  PAYMENT_PENDING --> CONFIRMED
  PAYMENT_PENDING --> SUBMISSION_UNKNOWN
  CONFIRMED --> PREPARING
  PREPARING --> READY
  READY --> PICKED_UP
  PICKED_UP --> DELIVERED
  CONFIRMED --> CANCEL_REQUESTED
  PREPARING --> CANCEL_REQUESTED
  CANCEL_REQUESTED --> CANCELLED
  CANCEL_REQUESTED --> PREPARING
  SUBMISSION_UNKNOWN --> CONFIRMED
  SUBMISSION_UNKNOWN --> EXPIRED
  CANCELLED --> REFUND_PENDING
  PAYMENT_FAILED --> REFUND_PENDING
  REFUND_PENDING --> REFUNDED
```

Every transition is a server command checking actor, expected prior state, ownership, policy/cutoff, and optimistic version. Insert an immutable event in the same transaction. Invalid transitions return 409. UI cannot send arbitrary target states.

---

## 11. Core end-to-end workflows

### A. Registration and account session

```mermaid
sequenceDiagram
  autonumber
  actor Student
  participant Web as Existing React app (proposed API client)
  participant API as Proposed Express Auth routes
  participant Auth as Auth service
  participant DB as Proposed MongoDB
  participant Mail as Future email verification provider
  Student->>Web: Submit email, password, name, campus
  Web->>API: POST /api/v1/auth/register
  API->>Auth: Validate + rate-limit
  Auth->>DB: Transaction: user + profile + consent
  Auth-->>Mail: Enqueue verification through outbox (future provider)
  API-->>Web: 201 user + verificationRequired
  Student->>Web: Verify email, then login
  Web->>API: POST /api/v1/auth/login
  API->>DB: Verify Argon2id hash; persist opaque session hash
  API-->>Web: HttpOnly Secure session cookie + CSRF token
  Web->>API: GET /api/v1/auth/me
  API->>DB: Resolve session and owner-scoped profile
  API-->>Web: user/profile/preferences
```

If email provider is not chosen, local development can use seeded demo accounts only in a non-production environment. Never ship a predictable demo password or an Admin seed to production.

### B. Meal plan draft, validation, and approval

```mermaid
sequenceDiagram
  autonumber
  actor Student
  participant Web as PlanView (existing UI)
  participant API as Express plan routes
  participant Plan as Plan service
  participant Policy as Deterministic policy services
  participant DB as MongoDB Atlas
  Student->>Web: Generate or edit draft
  Web->>API: POST generate / PATCH draft (baseVersion)
  API->>Plan: Authenticate, validate request and owner
  Plan->>DB: Read preferences, budget, catalog and approved plan
  Plan->>Policy: Generate deterministic candidates; check diet/allergens/repeats/paise
  Policy-->>Plan: Draft + violations + item provenance
  Plan->>DB: Save DRAFT version (optimistic version)
  API-->>Web: Draft and validation result
  Student->>Web: Approve draft
  Web->>API: POST /meal-plans/:id/approve (draftVersion)
  API->>Plan: Re-read current restrictions and price snapshots
  Plan->>Policy: Revalidate; reject if any hard violation
  Plan->>DB: Transaction: supersede previous, approve version, update plan pointer, create durable job intents
  API-->>Web: Approved version + schedule summary
```

If menu price or allergy data changed since draft, return updated violations and require a new approval. Approval must never automatically create/charge an order unless the user separately enabled the explicitly simulated auto-order setting.

### C. Simulated payment and order creation

```mermaid
sequenceDiagram
  autonumber
  actor Student
  participant Web as OrdersAndSlotsView
  participant API as Express order/payment routes
  participant Order as Order service
  participant Policy as Plan/budget/allergen rules
  participant Pay as MockPaymentProvider (SIMULATED)
  participant DB as MongoDB Atlas
  Student->>Web: Place demo order with scenario
  Web->>API: POST /orders + Idempotency-Key
  API->>Order: Authenticate, scope meal, check idempotency
  Order->>DB: Read approved meal, mandate, item, budget
  Order->>Policy: Revalidate availability, allergies, price, caps
  Policy-->>Order: Valid order snapshot or policy error
  Order->>DB: Transaction: reserve planned meal; create order + payment intent + outbox
  Order->>Pay: Simulate SUCCESS / FAILURE / PENDING (no network call)
  Pay-->>Order: Mock reference + chosen result
  Order->>DB: Transaction: payment result + order state + event + budget ledger
  API-->>Web: SIMULATED order/payment status and fees
```

The scenario must be a test/demo choice; persist `provider=MOCK` and `simulated=true`. A repeat request with the same idempotency key returns the original result. A changed request with a reused key returns 409. No actual charge can occur.

### D. Order lifecycle and reconciliation

```mermaid
sequenceDiagram
  participant UI as Existing order timeline
  participant API as Proposed order API
  participant Svc as OrderStateService
  participant DB as MongoDB
  participant Worker as Proposed reconciliation worker
  UI->>API: POST simulate / PATCH command (never arbitrary state)
  API->>Svc: Validate command, owner, expected version
  Svc->>DB: Conditional state update + order event + outbox transaction
  DB-->>Svc: committed version
  Svc-->>UI: authoritative order/timeline
  Worker->>DB: Lease reconciliation intent
  Worker->>Svc: Resolve only mock pending/unknown attempt by stable idempotency ref
  Svc->>DB: Conditional transition + event (no blind duplicate order)
```

### E. Auto-Order scheduler

```mermaid
sequenceDiagram
  participant Plan as Plan approval service
  participant DB as Mongo durable scheduledJobs/outbox
  participant Sweep as Worker sweeper
  participant Worker as Scheduled-order worker
  participant Policy as Order policy service
  participant MockPay as Mock payment service
  participant Ops as Admin alert/notification
  Plan->>DB: Insert due intent keyed by plannedMealId + plan revision
  Sweep->>DB: Find due/unleased intents; atomically lease
  Sweep->>Worker: Execute claimed job
  Worker->>Policy: Check enabled consent, active mock mandate, allergies, budget, price, item, cutoff
  alt checks pass
    Worker->>DB: Transactionally create idempotent order/payment intent
    Worker->>MockPay: Run configured mock scenario only
    MockPay-->>Worker: SUCCESS/FAILURE/PENDING (simulated)
  else checks fail
    Worker->>DB: Mark job blocked/cancelled; record safe reason; notify
  end
  Worker->>DB: Save terminal/retry state; release lease; outbox notification
  Sweep->>DB: Startup/recurrent recovery re-enqueues due intents missing execution
  Ops-->>Worker: Alert on repeated failure/dead-letter threshold
```

Persist `dueAt` UTC plus campus/user timezone and service date. Worker uses a renewable lease and atomic claim, bounded attempts, exponential backoff only for transient internal failures, dead-letter status, and an admin replay action. Never retry an ambiguous order submission blindly. Sweep after restart for due unprocessed jobs. Disable auto-order cancels unclaimed future intents; a claimed/payment-pending job follows explicit cancellation policy.

### F. Campus slot/batch/pickup

```mermaid
sequenceDiagram
  actor Student
  participant UI as OrdersAndSlotsView
  participant API as Delivery routes
  participant Delivery as Delivery service
  participant DB as MongoDB
  participant Staff as Authorized pickup operator (future UI)
  Student->>UI: Join campus slot for approved meal
  UI->>API: POST /campus-slots/:id/join + idempotency
  API->>Delivery: Check campus, meal, cutoff, capacity
  Delivery->>DB: Transaction: conditional capacity increment + unique membership + random expiring code hash
  API-->>UI: Membership and own pickup code (one-time display)
  Delivery->>DB: Batch transition when scheduled/configured threshold/cutoff reached
  Staff->>API: Verify order + code
  API->>Delivery: Authenticate staff/student entitlement; rate-limit
  Delivery->>DB: Atomic consume unexpired code; mark order/membership handed over once
  API-->>Staff: Success or generic invalid/expired/reused response
```

For a pure student demo, the student may see the code and explicitly simulate staff verification, but the backend still must generate, hash, expire, rate-limit and consume it once. Do not expose other students’ codes or membership details.

### G. Nutrition, streak, and reward events

```mermaid
sequenceDiagram
  participant Order as Order service
  participant Events as Transactional outbox
  participant Worker as Event/streak worker
  participant Nutrition as Deterministic nutrition service
  participant Rewards as Streak/rewards service
  participant DB as MongoDB
  Order->>Events: Add verified simulated delivery event in same transaction
  Events->>Worker: Lease meal.completed event
  Worker->>DB: Insert unique mealEvent (user + source + event key)
  Worker->>Nutrition: Load versioned menu fact snapshots
  Nutrition-->>Worker: Metrics/recommendations with quality and coverage
  Worker->>Rewards: Recompute streak/milestone from unique eligible events + pauses
  Rewards->>DB: Transactionally update streak and unique eligible claim/notification intents
  Worker->>DB: Mark outbox event processed
```

Streak outcomes should be based on policy-eligible verified simulated orders or clearly defined mess/exception events. A UI button alone cannot create completion or reward eligibility. Make event processing idempotent and support deterministic recomputation from immutable events.

### H. OpenAI translation

```mermaid
sequenceDiagram
  actor Student
  participant UI as Existing LanguageSelector
  participant API as Express/Vercel translation route
  participant Cache as Proposed shared languagePacks cache
  participant OpenAI as OpenAI Responses API (external, paid)
  UI->>API: POST languageName only (only for new custom language)
  API->>Cache: Lookup normalized name + model + catalogue version
  alt validated cache hit
    Cache-->>API: Existing full pack and usage metadata
  else cache miss
    API->>OpenAI: Single bounded request, gpt-6-luna, reasoning none
    OpenAI-->>API: Structured full-catalogue response + usage
    API->>API: Validate keys, placeholders, locale, safe values
    API->>Cache: Save successful validated pack; dedupe concurrent calls
  end
  API-->>UI: Pack, cached flag, estimate and actual usage if supplied
  UI->>UI: Save local pack and switch; ordinary switch/navigation makes no request
```

This diagram reflects existing functionality plus the proposed shared cache/quota. OpenAI does not validate meal safety, approve plans, authorize orders, or process payments.

### I. Registration / account deletion / consent

```mermaid
sequenceDiagram
  actor User
  participant UI as React app
  participant API as Express
  participant Auth as Auth/privacy services
  participant DB as MongoDB
  participant Worker as Future privacy worker
  User->>UI: Read purpose-specific notice; grant/decline optional purposes
  UI->>API: POST consent event + registration/profile data
  API->>Auth: Validate and create session/profile
  Auth->>DB: Transaction user/profile/consent record
  Auth-->>UI: Session cookie and own profile
  User->>UI: Request export/delete
  UI->>API: GET export / DELETE own account
  API->>DB: Create scoped request, revoke session/future jobs
  Worker->>DB: Produce export or execute reviewed deletion/pseudonymization policy
  Worker-->>UI: Status/notification; no access to another user’s data
```

### J. Architecture / deployment diagrams

```mermaid
flowchart LR
  subgraph Existing[Existing]
    Browser[React 19 + Vite screens]
    Dict[Local built-in dictionaries + local custom cache]
    Vite[Vite dev proxy]
  end
  subgraph Proposed[Proposed Render modular monolith]
    Web[Express API + static frontend]
    Modules[Auth / plans / catalog / budget / nutrition / orders / mock payments / delivery / rewards]
    Worker[Separate Node job worker]
    Db[(MongoDB Atlas replica set)]
  end
  OpenAI[External OpenAI Responses API<br/>translation only]:::external
  Browser --> Web
  Browser -. local dev /api proxy .-> Vite
  Vite --> Web
  Web --> Modules
  Modules --> Db
  Worker --> Modules
  Modules --> OpenAI
  classDef external fill:#fff2e8,stroke:#f80,color:#111
```

```mermaid
flowchart TB
  Internet[Student/Admin browser]
  subgraph Render[Proposed Render environment]
    StaticAPI[Node Web Service<br/>Express + Vite dist + REST API]
    WorkerSvc[Background Worker<br/>scheduled orders / outbox]
  end
  Atlas[(MongoDB Atlas)]
  OpenAI[OpenAI API<br/>custom translation only]
  SecretStore[Render environment secrets]
  Internet --> StaticAPI
  StaticAPI <--> Atlas
  WorkerSvc <--> Atlas
  StaticAPI --> OpenAI
  SecretStore -. server env only .-> StaticAPI
  SecretStore -. server env only .-> WorkerSvc
```

### K. Backend module boundaries

```mermaid
flowchart TB
  HTTP[Express routes + auth/validation/error middleware]
  HTTP --> Auth[Auth & users]
  HTTP --> Plans[Plans & policy]
  HTTP --> Catalog[Campus & catalog]
  HTTP --> Budget[Budget ledger]
  HTTP --> Orders[Orders & Auto-Order]
  HTTP --> Payments[Mock payment adapter]
  HTTP --> Delivery[Slots/batches/pickup]
  HTTP --> Nutrition[Nutrition/recommendations]
  HTTP --> Rewards[Events/streak/rewards]
  HTTP --> I18n[Existing translation service]
  Orders --> Outbox[Transactional outbox]
  Delivery --> Outbox
  Orders --> Payments
  Outbox --> Worker[Worker registry]
  Worker --> Jobs[Scheduled-order/reconcile/event jobs]
  Auth --> DB[(MongoDB repositories)]
  Plans --> DB
  Catalog --> DB
  Budget --> DB
  Orders --> DB
  Payments --> DB
  Delivery --> DB
  Nutrition --> DB
  Rewards --> DB
  I18n --> DB
```

---

## 12. Campus, restaurants, menus, and dummy commerce boundary

Create development seed records as `DEMO` and deterministic upserts by stable `seedKey`. Do not create fake real student accounts or claim that mock restaurants are partners. Keep a clear `sourceType`/`isDemo` on campus, restaurant, menu, order, payment, and report DTOs. Admin UI must show source/provenance.

### Menu/food data requirements

Each item needs stable restaurant/campus ownership, price paise, serving schedule, availability, diet labels, ingredients, `allergenDataStatus`, declared allergens, may-contain/cross-contact status, source and last-reviewed timestamp. Nutrition facts include values, `quality`, `sourceLabel`, `datasetVersion`, and per-fact confidence/unknown markers. Price/availability updates have a version so the backend detects changes between plan approval and simulated order submission.

### Mock payment adapter

Define a domain interface:

```ts
interface PaymentProvider {
  createMandate(input: MockMandateInput): Promise<MockMandateResult>;
  authorize(input: MockPaymentInput): Promise<MockPaymentResult>;
  refund(input: MockRefundInput): Promise<MockRefundResult>;
  reconcile(input: MockReconcileInput): Promise<MockPaymentResult | null>;
}
```

The only registered implementation is `MockPaymentProvider`. It must never make a network call. Outcomes are chosen by a demo scenario/fixture or deterministic test rule, recorded with a `MOCK-*` reference, and explicitly labelled `SIMULATED`. Never add a hidden real-provider fallback. Refund is an event/record, not a claim that money moved. Keep mandate caps and user consent in DB; mock `ACTIVE` means “demo authorization active,” not RBI/UPI e-mandate.

---

## 13. AI, nutrition, and language service policy

### AI boundaries

- Meal plan generation can initially move `generateDeterministicPlan` and `validatePlan` to a server domain service. This is cheaper, testable, and consistent with the existing deterministic prototype.
- Nutrition metrics and recommendation rules in `nutrition.ts` are deterministic and do not need an LLM. Preserve the source/quality and under-60%-coverage guard.
- Future LLM meal suggestions are optional, must use only approved catalog entries and structured output, and must pass server diet/allergen/budget/availability validation. No LLM output is directly persisted as approved or used to authorize payment.
- No vector DB, RAG, LangGraph, agent framework, or LLM call is necessary for the first persistent backend. Add only after a specific evaluated requirement.

### Translation service safeguards to retain/improve

Retain the exact allowed model `gpt-6-luna`, `reasoning.effort: "none"`, Responses API, no retries, 25-second server timeout, 5,000 output-token ceiling, full catalogue request, strict JSON schema, placeholder/key validation, safe error mapping, and built-in language short-circuit. Add shared quotas and bounded cache; one-process maps do not protect multiple Render/Vercel instances. Record token usage, model, catalogue version, cache hit, and safe request ID without logging full prompts unnecessarily. Never store API key in user config/database or send it to the client. Do not regenerate a valid pack for an ordinary language switch.

---

## 14. Frontend integration plan

Keep existing component tree and layout. Add one typed `apiClient` with credentials included, CSRF header handling, response parsing, and normalized errors. Add per-screen hooks (or TanStack Query) to load data and mutation hooks to call commands. Use server state as source of truth; optimistic updates only for reversible, low-risk actions and always roll back on failure. Never optimistically declare payment success, order delivery, pickup verification, reward claim, or plan approval.

| Existing file | Minimal future change |
|---|---|
| `src/main.tsx` | Add API/auth providers only if needed; retain `I18nProvider`. |
| `src/App.tsx` | Remove fixture-backed business `useState`; bootstrap `/auth/me` and dashboard; move navigation/toast state local; persona switch becomes profile select only if product retains it as a clearly demo-only scenario. |
| `src/components/HomeView.tsx` | Keep presentational props/layout; provide dashboard DTO, loading/error/empty state, server mutations for skip/join/generate. |
| `src/components/PlanView.tsx` | Use plan/version DTO; actions call draft commands; require server validation; render stale-version conflict and policy codes in current locale. |
| `src/components/OrdersAndSlotsView.tsx` | Use server orders/mandates/slots; explicit demo payment scenario; show returned `SIMULATED`; no arbitrary state advance. Pickup value is per order. |
| `src/components/NutritionAndStreaksView.tsx` | Load nutrition/recommendation/streak/rewards DTOs; recommend creates a draft; claim uses server eligibility. |
| `src/domain/*.ts` | Reuse pure deterministic functions in server shared domain package or port with parity tests; browser can still preview but backend revalidates. Avoid separate divergent rules. |
| `src/data/seedData.ts` | Keep only a development seed source; production frontend loads API catalog. Use idempotent seed script on backend, never import demo customer records into prod startup. |
| `src/i18n/*` | Preserve provider/catalog; set current preference from profile after login; cache server-approved pack version; fill missing built-in translations before declaring all six complete. |
| `vite.config.ts` | Retain `/api` proxy for local dev; add environment-configured API origin only if frontend and API are split. |

Every screen needs: initial loading skeleton, non-sensitive retry error, empty-state guidance, and mutation pending/disabled state. For stale ETags/versions show conflict and reload rather than overwriting another tab’s approved plan. Refresh dashboard summary after mutations or update normalized query cache by returned server DTO.

---

## 15. Security, privacy, and operational controls

### Security requirements

- Enforce HTTPS in hosted deployments; secure cookies only behind trusted proxy config. If split origins, configure exact allowlisted origins and credentials; never wildcard CORS with cookies.
- Add request ID, structured error handler, strict JSON size caps per route, schema validation, secure headers, content-type checks, rate limits, and trust-proxy configuration based on the known host topology. Do not trust arbitrary `X-Forwarded-For` from the public internet.
- Apply owner filters in every user-data query and test IDOR on every `:id` route. Use RBAC middleware and service-level policy on admin mutations.
- Redact password, session, reset token, OpenAI key, custom language input if sensitive, pickup code, and full profile/allergen content from logs. Log event IDs and safe failure codes.
- Use unique indexes + transactions for idempotency; client-side disabled buttons are not a duplicate defense.
- Pickup codes use cryptographically secure random bytes, sufficient entropy, short expiry, attempt limits, hashed storage, atomic one-use consume, and no code in logs. Return code only to the eligible member; never put it in admin list by default.
- Payment collection fields must reject card/UPI secrets; keep only fake demo IDs and labels.
- Admin actions (catalog/allergen facts, refunds, slot capacity, roles) have audit actor, target, request ID, timestamp, changed fields, and reason code.
- Backups encrypted, least-privilege database user, rotation, restore test, production/development cluster separation, no production credentials in repo.
- Add dependency audit/SBOM and secret scanning in CI when repository CI is chosen. Current repository has no CI workflow found.

### India privacy/regulatory dependencies (not legal advice)

Design for clear purpose-specific notice, minimization, consent/withdrawal where consent is the chosen basis, user access/correction/deletion handling, security safeguards, incident workflow, and defined retention now. The Ministry of Electronics and IT’s November 2025 Gazette notified phased commencement: some DPDP Act provisions commenced on publication; several core provisions are scheduled eighteen months later (13 May 2027); Rule 4 is scheduled one year from the 13 Nov 2025 Rules publication (13 Nov 2026), and Rules 3, 5–16, 22–23 eighteen months later (13 May 2027). Confirm exact provisions and amendments with counsel before launch; do not make product claims solely from this engineering note. [Official DPDP Act commencement notification](https://www.meity.gov.in/static/uploads/2025/11/c56ceae6c383460ca69577428d36828b.pdf), [Official DPDP Rules 2025](https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf).

The Consumer Protection (E-Commerce) Rules, 2020 may be relevant if the eventual product is operating an e-commerce entity/marketplace or facilitating commercial transactions; applicability depends on the actual business model and should be reviewed before real commercial launch. [Department of Consumer Affairs official rules](https://consumeraffairs.nic.in/sites/default/files/E%20commerce%20rules.pdf).

FSSAI has published guidance and updated 2026 material describing obligations for e-commerce food business operators; whether MiseMate, campus operators, restaurants, or an intermediary falls into a regulated category depends on who lists, sells, facilitates, invoices, stores, or delivers food. Obtain current FSSAI classification/licensing advice before real food commerce. [FSSAI 2026 e-commerce FBO compliance order](https://www.fssai.gov.in/upload/advisories/2026/03/69baca7e9787aCompliance%20Obligation%20ONDC%20Model.pdf), [FSSAI regulations portal](https://fssai.gov.in/food-law/regulations).

Never store raw payment credentials. Since this is simulated only, do not enable payment gateway, recurring e-mandate, or bank integrations. If payment behavior later becomes real, conduct a fresh legal/provider/security design review rather than swapping the mock adapter by configuration.

---

## 16. Background processing and scheduling decision

### MVP recommendation: Mongo durable job intents + one worker, no Redis yet

The prototype has no volume evidence to justify Redis/BullMQ. At the same time, unattended auto-order cannot be reliably run inside an HTTP handler, Vercel function, browser timer, or ephemeral static host. For first staging, persist `scheduledJobs` and `outboxEvents` in Mongo, run a separate Node worker command under Render Background Worker, and poll/lease due work at a modest interval. Add a sweeper on boot and periodically. Use atomic `findOneAndUpdate` leases, lease expiration, attempt cap, retry schedule, terminal/dead-letter state, and idempotent job key. A job lost from process memory is rediscovered from Mongo.

This is appropriate only for pilot-scale volumes and moderate schedule precision. Define an operational SLO for lateness before launch. If the worker’s scan load or timing precision fails that SLO, add Redis/BullMQ for dispatch while retaining Mongo durable job/outbox intent and reconciliation. Redis loss must not erase intent. Never use Redis distributed locks as the only order-duplication defense.

### Job types

- `AUTO_ORDER_DUE`: per logical planned meal/approved plan revision.
- `MOCK_PAYMENT_RESOLVE`: only demo PENDING outcomes; internal simulation.
- `ORDER_RECONCILE`: resolve mock unknown state by unique idempotency reference.
- `BATCH_CLOSE`: campus cutoff/threshold operation.
- `PICKUP_CODE_EXPIRE`: may rely on TTL plus validation; no separate job needed unless status event required.
- `MEAL_EVENT_PROCESS`: outbox consumer for completed demo orders.
- `NOTIFICATION_CREATE`: in-app record creation, not external push.
- `PRIVACY_EXPORT/DELETE`: future async jobs.

Retries: bounded exponential backoff with jitter for transient internal DB/worker errors. No retry on policy failures or hard-invalid data. Unknown order creation is reconciled before any retry. Dead-letter requires alert, safe admin replay, and audit. All jobs use UTC due time plus campus IANA timezone and stable idempotency identity.

---

## 17. Deployment architecture and environments

### Local Windows PowerShell

1. Node.js 22; `npm install`.
2. Mongo local replica set or isolated Atlas development cluster; set server-only `MONGODB_URI` in ignored `.env`.
3. Configure `OPENAI_API_KEY` only if testing a new custom language; `OPENAI_MODEL=gpt-6-luna`. Built-in dictionaries require no OpenAI call.
4. Terminal A: `npm run dev:api` (Express, Mongo required after DB phase; `/healthz`).
5. Terminal B: `npm run dev` (Vite port 3000 proxies `/api` to port 3001).
6. Terminal C only after job phase: `npm run worker` (separate process).
7. Run local idempotent demo seed command explicitly, with environment guard.

### Staging

- Separate Render web service and worker; separate Atlas staging cluster/database/user; no production student data. Exact allowed frontend origins, TLS, request IDs, log redaction, backups/restore smoke test.
- Use demo-only payment/order provider and clearly watermarked UI.
- Keep OpenAI key only in Render secret environment; fixed allowed model. Add provider spend/budget alerts and durable translation cache/quota.
- Run database/index initialization as a controlled release/migration step; never destructive startup synchronization.

### Production (only after business/legal readiness)

- Render Express web service plus worker from same codebase, Atlas production cluster with backups/PITR and least-privilege credentials. Configure health/liveness/readiness separately; readiness checks DB reachability without exposing connection details.
- Static frontend may be served by Express initially. Vercel can host it later only with an explicit API origin, exact CORS/cookie plan, and no expectation of serverless job durability.
- Secret store values (names only): `NODE_ENV`, `PORT`, `HOST`, `MONGODB_URI`, `SESSION_SECRET`/key material, `OPENAI_API_KEY`, `OPENAI_MODEL`, `APP_ORIGIN`, `COOKIE_DOMAIN` if necessary, `LOG_LEVEL`, rate-limit/worker settings. Do not put secrets in Vite-prefixed variables or frontend bundle.
- Production cannot use demo seed accounts/orders as real data. Keep demo collections/data logically marked and report filters exclude demos where relevant.
- Metrics: request latency/status by route, DB connection pool, job lag/attempts, order/payment simulated state counts, translation cache hits/token usage, rate-limit denials, auth failures. No PII labels. Add alert thresholds and runbook before pilot.

Static-only Vercel hosting cannot run an always-on durable scheduler. If Vercel is retained for the front end, route API to Render and keep Render worker separate. Current `vercel.json` SPA rewrite must not swallow the API function; verify precedence with deployment smoke test.

---

## 18. Test strategy and acceptance criteria

### Recommended test layers

- **Unit:** Node built-in test runner/tsx already exists. Test pure shared planner/nutrition/state functions and request schemas. Use fixed injected clock and deterministic RNG.
- **Service/integration:** Vitest or Node test runner with a disposable Mongo replica-set test database (e.g. Testcontainers or a dedicated CI Mongo replica set). Exercise real indexes/transactions; do not mock uniqueness/concurrency behavior away.
- **HTTP:** Supertest against Express test app with isolated DB, fake session clock, rate limiter reset, and mock OpenAI/payment adapters.
- **Frontend:** Vitest + React Testing Library for loading/error/empty/pending states, auth, language preference merge, and returned DTO wiring. Playwright for primary desktop/mobile journey and demo workflow.
- **Security:** dependency/secret scan; IDOR matrix; RBAC; CSRF/origin; rate limits; request-size/unknown-field validation; logs redaction; malicious pickup attempts.
- **Regression:** preserve current deterministic plan/nutrition/state-machine tests and test parity after moving logic server-side.

### Minimum measurable acceptance

1. New student can register/login/logout; session survives refresh, revokes on logout/reset; password hash and raw token never appear in API/log/localStorage.
2. Student A cannot read or mutate any Student B profile, plan, order, payment, slot, nutrition, notification, or reward by changing IDs.
3. Two concurrent approvals with same base version: exactly one succeeds; other receives 409 and history has no duplicate approved version.
4. Allergy conflict or unknown allergen data for a student with a declared allergen blocks plan approval and order creation server-side.
5. Paise rounding/caps/fees are integer-only; overspend rejected with stable code.
6. Same order/slot/payment/claim request retried with same idempotency key creates one record/effect; key reused with different payload returns 409.
7. Payment scenario success/failure/pending updates only simulated payment/order records transactionally; no network call or real secret field exists; simulated refund is bounded and repeat-safe.
8. Concurrent joins never exceed slot capacity; duplicate join yields one membership; pickup code expires, rate-limits and succeeds once only.
9. Worker restart recovers due unprocessed jobs; duplicate job execution creates no duplicate order; ambiguous outcomes reconcile before retry.
10. Event replay yields identical streak/reward projection and only one claim.
11. OpenAI custom language route is the only feature that can call OpenAI; six built-ins and switching cached languages make zero model requests; exact model/reasoning/no retry behavior is asserted with mocked SDK.
12. Existing four screens load API data and display loading, error, empty, and mutation outcomes without redesign; refresh retains server state.
13. Production build, TS, unit, DB integration, HTTP, frontend and Playwright smoke tests pass; staging seed is idempotent and production seed command refuses to run.

### Test fixtures

Create isolated campuses, pickup points, demo restaurants/menu, student accounts, preferences, allergies, plan, slot capacity 1/2 cases, pending/failed/success mock payments, expired/reused pickup codes, and test clock. Do not use real phone numbers, email addresses, payment references, or student personal records. Include a menu item with unknown allergen provenance and assert conservative behavior.

---

## 19. Migration and idempotent seed plan

There is no existing database to migrate. Keep frontend `seedData.ts` as a temporary source fixture; port approved demo records into a backend seed manifest with stable natural `seedKey`s. `npm run seed:demo` must require `NODE_ENV=development|test` or an explicit `ALLOW_DEMO_SEED=true`, refuse production, use `updateOne(...,{upsert:true})`, and never delete unknown documents. Make every seeded restaurant/menu/slot/coupon explicitly `isDemo:true` and use fake demo users isolated from real account registrations.

Suggested seed contents: one “Demo Institute of Technology” campus, its pickup points, mock restaurants, 19 current mock menu items, slot policy fixtures, coupon/milestone definitions, and optionally a non-production demo user and order history. Review/anonymize persona names, age, room labels, goals/fears before persistence; these are illustrative personas, not customers. Build the current initial weekly plan at runtime with the injected demo date, not by preserving fixed 2026 dates. Seed should never create a real ACTIVE auto-order mandate by default.

`INITIAL_ORDER_HISTORY`, `INITIAL_SIMULATED_ORDERS`, `INITIAL_STREAK_DAYS`, and `INITIAL_CAMPUS_SLOTS` are demo fixtures. Insert records only in development/staging; no production history import is authorized or available.

---

## 20. Implementation roadmap for Muse

Complexity: S = small, M = medium, L = large. All phases begin only after decisions in prerequisites are resolved. Files are proposed targets.

| Phase | Prerequisites / files | APIs / DB dependencies | Tests / exit outcome | Complexity |
|---|---|---|---|---|
| 0. Requirements lock | Confirm email identity, adult policy, campus scope, demo-only commerce, Mongo decision, privacy notice owner. No code changes yet. | None | Signed decision register; no fabricated integrations. | M |
| 1. Server foundation | `server.mjs`, proposed `server/app.mjs`, config, middleware, error/validation, shared logger/db; package/env/docs | `GET /healthz`, DB readiness; Mongo connect/index policy | HTTP error/schema tests; no secret leaks; current i18n route regression. | M |
| 2. Database and demo catalog | Models/repos/migrations(or index scripts), idempotent `scripts/seed-demo.mjs`, port approved seed | Public campus/menu endpoints; Atlas dev replica set | Index, seed twice, validation/provenance tests; no prod seed. | M |
| 3. Auth/profile/privacy baseline | auth/users/preferences modules, session cookies, consent/profile screens, API client | Register/login/logout/me; profile/preferences/language/consent | Hash/session/CSRF/IDOR tests; user isolation works. | L |
| 4. Plan and budget | planner domain shared, plans/version/budget modules; integrate `PlanView`, `App` | current/generate/draft/validate/approve/skip/restore/copy/pause; budget APIs | concurrency/duplicate/paise/allergy tests; plan survives refresh. | L |
| 5. Nutrition/history/rewards | nutrition/events/streak/reward modules; integrate `NutritionAndStreaksView` | summaries, history, recommendations, pauses, claims | replay/idempotency/quality tests; UI no longer derives authority from seed arrays. | L |
| 6. Mock payment and orders | provider interface, payment/order repos, transaction/outbox; integrate Orders screen | methods, mandate, simulate payment, order/timeline/cancel/refund | success/fail/pending/refund/retry tests; all clearly simulated and consistent. | L |
| 7. Campus slots and pickup | delivery schemas/service and Admin slot config; integrate slot UI | slot list/join/leave, batch, verify pickup | concurrent capacity, code expiry/reuse/attempt tests. | L |
| 8. Persistent scheduler | `scheduledJobs`, outbox, worker bootstrap, Render worker config | enable/disable, internal job handlers, reconcile admin action | crash/restart/lease/retry/no-duplicate tests; no browser scheduling. | L |
| 9. Notifications/support/admin | Admin and support route modules; build new admin screens | notifications/read, support tickets, CRUD campus/catalog/slots/reports | RBAC, audit, filtering/redaction, admin journeys. | L |
| 10. Localization/account integration | Update provider/profile bootstrap; shared language pack store/version | language preference, existing translation endpoint/cache metadata | all 6 dictionary completeness; built-in zero API calls; custom cross-device pack. | M |
| 11. Full frontend integration | typed client/hooks, change `App` as state coordinator; keep presentational screen layout | all consumed routes | loading/error/empty states; Playwright journeys and refresh persistence. | L |
| 12. Staging/readiness | Render API+worker, Atlas staging, secrets, monitoring/runbooks/restore drill | readiness/admin diagnostics | acceptance matrix above; privacy/food/legal review; no real payment provider. | L |

**Dependency order:** DB/error/request foundation before business endpoints; auth before student-owned data; catalog/preferences before plans; plan/budget before order; payment/order before scheduled auto-order; order events before streak/reward; campus membership before pickup; API before screen integration. Start with one end-to-end vertical slice (account → catalog → plan save/refresh) before building all module shells.

---

## 21. Risks, open decisions, and technical limits

| Risk / decision | Why it matters | Required action |
|---|---|---|
| Mongo versus SQL | Mongo matches blueprint/document snapshots; relational constraints/reporting would favor Postgres | Confirm Mongo as project requirement before schemas; do not silently implement a hybrid. |
| Identity/verification provider | Password reset and verified student status need an email or institutional identity integration | Product owner selects email domain policy/provider; until then local fake accounts only. |
| Adult/child accounts | College students may be under 18 | Decide 18+ gate or counsel-approved child process before registration launch. |
| Allergy data truth | Current mock `known` fields are not verified cross-contact guarantees | Define restaurant declaration/review/provenance; block unknown for declared allergies; UI disclaimer. |
| Demo vs commerce | No licensed partner, official Swiggy integration, or food fulfillment contract | Keep all restaurant/order/batch data DEMO; no scraping/private APIs or real order claims. |
| Mock money | Simulated success is easy to misread | Watermark screens/receipts/API values; no real payment fields/provider; preserve mock-only adapter. |
| Scheduler reliability | Autoscheduling is high-impact and not currently real | Worker, durable intent, leases, reconciliation, tests, alerts, opt-in consent before enabling. |
| Frontend localization | dictionary count mismatch and hardcoded strings | Complete built-ins and test screen coverage before claiming feature complete. |
| Translation cache scale/spend | Current per-process map/rate limits reset and do not coordinate | Shared durable cache/quotas, bounded memory, spend alerts, model allowlist. |
| Time correctness | Fixed 2026 seed dates, local clock strings | Inject clock, UTC instants, IANA timezone, service date, cutoff tests. |
| Multi-deploy API routing | Current Vercel/Render configurations expose different runtime behavior | Pick Render full stack initially; if split, design origin/CORS/cookie and API URL explicitly. |
| Privacy/legal applicability | Product purpose and operator role determine compliance scope | Counsel reviews DPDP phased provisions, e-commerce, FSSAI, retention, notices before launch. |
| Admin UI gap | APIs alone cannot manage campuses/catalog/cases safely | Build minimal role-protected admin screens before operating real pilot data. |

---

## 22. Complete file reference index

| Path | Current role / planned use |
|---|---|
| [`src/App.tsx`](src/App.tsx) | Current React state owner and action coordinator; largest frontend/backend integration change. |
| [`src/main.tsx`](src/main.tsx) | React bootstrap and localization provider. |
| [`src/data/seedData.ts`](src/data/seedData.ts) | Demo personas/catalog/history/order/slot/streak/rewards; port to idempotent backend dev seed. |
| [`src/domain/types.ts`](src/domain/types.ts) | Existing TS DTO/domain types; split API DTO from persistence schemas, do not equate these with DB models. |
| [`src/domain/planner.ts`](src/domain/planner.ts) | Existing deterministic candidate, allergen, budget, plan validation and generation rules. |
| [`src/domain/nutrition.ts`](src/domain/nutrition.ts) | Existing deterministic metrics and recommendation rules. |
| [`src/domain/stateMachines.ts`](src/domain/stateMachines.ts) | Existing order/batch/streak/unit-economics helpers; reuse/refine server-side. |
| [`src/domain/smartplan.test.ts`](src/domain/smartplan.test.ts) | Current pure-domain regression tests. |
| [`src/components/HomeView.tsx`](src/components/HomeView.tsx) | Current dashboard presentation; receives `App` props. |
| [`src/components/PlanView.tsx`](src/components/PlanView.tsx) | Plan presentation and transient selection/edit/filter state. |
| [`src/components/OrdersAndSlotsView.tsx`](src/components/OrdersAndSlotsView.tsx) | Order/slot presentation, pickup form, mock action controls. |
| [`src/components/NutritionAndStreaksView.tsx`](src/components/NutritionAndStreaksView.tsx) | Nutrition/recommendation/streak/reward presentation. |
| [`src/i18n/I18nProvider.tsx`](src/i18n/I18nProvider.tsx) | Current language preference, local custom-pack storage, switching. |
| [`src/i18n/locales/en.json`](src/i18n/locales/en.json) | Canonical 261-key English catalogue. |
| [`src/i18n/locales/hi.json`](src/i18n/locales/hi.json) | Hindi local dictionary (233 current keys). |
| [`src/i18n/locales/hinglish.json`](src/i18n/locales/hinglish.json) | Hinglish dictionary (153 current keys). |
| [`src/i18n/locales/pa.json`](src/i18n/locales/pa.json) | Punjabi dictionary (153 current keys). |
| [`src/i18n/locales/bn.json`](src/i18n/locales/bn.json) | Bengali dictionary (153 current keys). |
| [`src/i18n/locales/ta.json`](src/i18n/locales/ta.json) | Tamil dictionary (153 current keys). |
| [`src/i18n/LanguageSelector.tsx`](src/i18n/LanguageSelector.tsx) | Global language/custom language UI. |
| [`server.mjs`](server.mjs) | Current Express bootstrap, health, translation, static serving; refactor into app/wiring. |
| [`server/translationService.mjs`](server/translationService.mjs) | Current server-side OpenAI translation/caching/in-flight service. |
| [`server/translationValidation.mjs`](server/translationValidation.mjs) | Current language name and structured translation pack validation. |
| [`api/i18n/translate.mjs`](api/i18n/translate.mjs) | Vercel serverless translation endpoint; no worker/database today. |
| [`vite.config.ts`](vite.config.ts) | Local frontend `/api` proxy and build behavior. |
| [`package.json`](package.json) | Current runtime/scripts; future API/worker scripts and DB deps are proposed only. |
| [`.env.example`](.env.example) | Server env names only; add DB/session/log settings in implementation, never actual values. |
| [`render.yaml`](render.yaml) | Existing Render Node web-service config; future separate worker service needed. |
| [`vercel.json`](vercel.json) | Current static build + translation function; no durable job support. |
| [`DEPLOYMENT.md`](DEPLOYMENT.md) | Current i18n local/deployment guide; extend when database/backend exists. |
| [`public/assets/aistudio/SmartPlan_Blueprint_edcf17dd.pdf`](public/assets/aistudio/SmartPlan_Blueprint_edcf17dd.pdf) | Existing product/architecture concept blueprint, dated 24 Nov 2026; explicitly labels product proposed and figures as assumptions. |

---

## 23. Final decision table

| Decision | Recommendation | Reason | Alternatives | Risks |
|---|---|---|---|---|
| Backend framework | Existing Express 4, modular monolith | Smallest migration, already hosted and used by i18n | Fastify migration; separate service | Express needs disciplined schemas/error boundaries; async errors must be handled. |
| Database | MongoDB Atlas replica set | Matches existing blueprint and versioned/document-shaped plan/catalog data | PostgreSQL is technically strong for relational order/payment/member constraints | Transactions/indexes required; Mongo refs do not enforce FK integrity. Revisit before schema if not mandated. |
| ODM | Mongoose | Fits selected MongoDB and provides strict schema/index/version support | Native driver | Middleware/hooks can obscure business rules; keep important commands explicit in services. |
| Authentication | Opaque server-side sessions in Secure HttpOnly cookies | First-party web app, revocable sessions, no localStorage bearer tokens | Managed OIDC/Auth provider; JWT | Email verification provider and CSRF handling need setup. |
| Validation | Zod at HTTP boundary + Mongoose schema | Clear request contract plus persistent-document validation | Fastify JSON schema; Joi | Avoid duplicate inconsistent rules; share constants/domain validators. |
| Background jobs | Mongo durable jobs/outbox + Render worker initially | Durable enough at pilot scale without Redis; restart recovery via sweep | BullMQ/Redis; managed scheduler | Polling latency and DB load; define SLO and upgrade trigger. |
| Payment simulation | Internal `MockPaymentProvider` only | Safe demo success/failure/pending/refund with no financial calls | Real provider is explicitly prohibited for this phase | UI may be mistaken for real; watermark every representation. |
| API structure | `/api/v1`, module routes → services → repos | Explicit versioning and clear domain boundaries | GraphQL; one route file | Maintain DTO contract and avoid cross-module model imports. |
| Logging | Pino structured logs + request IDs/redaction | Useful operational trace without sensitive data | Cloud vendor logger | Redaction tests and retention policy required. |
| Deployment | Render Express web + separate worker; Mongo Atlas | Existing Render Node setup; worker is persistent | Vercel static frontend + Render API/worker | Split origin introduces CORS/cookie/env complexity. |
| Testing | Node/tsx unit + replica-set integration + Supertest + RTL/Playwright | Existing test stack plus real transaction/concurrency verification | Vitest-only | In-memory Mongo mocks do not validate transaction/index semantics. |

---

## 24. Muse handoff: exact implementation rules

### Current facts Muse must rely on

1. This is a React/Vite single-page prototype, not a backend-connected app.
2. `App.tsx` owns all current meal/order/slot/payment/streak/reward business state in memory.
3. `seedData.ts` is fixture data; fixed dates and personas are not registered accounts.
4. `planner.ts`, `nutrition.ts`, and `stateMachines.ts` contain useful deterministic rules but do not persist or enforce server authority.
5. Only `/healthz` and custom-language translate route exist in Express. Vercel exposes translate separately.
6. The translation endpoint uses OpenAI server-side with pinned model/cost settings. Preserve it and its local cache behavior; do not switch providers/models.
7. Payments, refunds, auto-order, reconciliation, campus membership, pickup, rewards and admin functions are currently simulations in React only.
8. Four student-facing screens exist; there is no admin screen.

### Create in dependency order

1. `server/app.mjs`, `server/config/*`, `server/shared/{db,logger,errors,validation,clock}/*`.
2. `server/modules/auth`, users/profile/preferences/consents and `sessions` model.
3. Campus/catalog/menu models and explicitly guarded idempotent demo seed.
4. Plan/version/planned meal and budget models/services; port pure domain rules with parity tests.
5. Nutrition, meal-event, streak, reward, notification services.
6. `MockPaymentProvider`, mock payment/mandate/refund, order model/state service, outbox/idempotency.
7. Slot/batch/membership/pickup verification and concurrency controls.
8. Durable `scheduledJobs`/worker/sweeper/reconciliation; wire Render worker only at this phase.
9. Admin/support endpoints and minimal Admin UI.
10. Typed frontend API client and screen mutations; retain design and localization provider.

### Prohibitions

- Do not add real payment SDKs, card/UPI secrets, Swiggy APIs, scraping, or claims of real fulfillment.
- Do not create an “AI agent” architecture or spend OpenAI tokens for deterministic plan/nutrition calculations.
- Do not let the model approve a plan, bypass allergen checks, or initiate payment.
- Do not put credentials in Vite variables, browser bundles, localStorage, demo fixtures, responses, screenshots, or logs.
- Do not use browser timers for Auto-Order or client state as authorization for a student, admin, slot, pickup, reward, or payment action.
- Do not rewrite the four screens or redesign the app unnecessarily; replace their data/actions behind existing props and layout.
- Do not run destructive seed/reset/cleanup commands, seed production with fake users, or alter the current localization model settings.
- Do not mark an integration complete from route/UI scaffolding alone. Demonstrate persistence across restart, auth isolation, transaction/idempotency, worker recovery, and mock-only payment tests.

### Definition of implementation-ready

Muse should deliver vertical slices with API contracts and database tests, not only model files. First proof: register/login, load the seeded demo catalog, create and approve a plan, reload the browser and see that exact approved version. Then prove order/payment consistency with mock outcomes, then concurrency/restart behavior for slot and scheduled jobs. The system remains demo-only until operational/legal/product dependencies in Section 21 are resolved.


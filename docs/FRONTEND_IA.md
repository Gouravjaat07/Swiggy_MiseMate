# Swiggy MiseMate — Frontend Information Architecture & Route→Endpoint Matrix

Date: 2026-12-06. Reflects the post-restructuring frontend plus the food-commerce
upgrade (`src/App.tsx` hash router + `src/pages/` + `src/components/commerce.tsx`).

## Route model

- Hash router (`src/app/router.ts`): `#/home`, `#/onboarding`, `#/plan`, `#/catalog`,
  `#/orders`, `#/auto-order`, `#/budget`, `#/nutrition`, `#/rewards`, `#/notifications`,
  `#/support`, `#/profile`, `#/admin`, plus hidden commerce routes `#/restaurant/:id`,
  `#/checkout`, `#/track/:orderId`, `#/success/:orderId` (hidden from nav chrome;
  params via `useRouteParam()`). Unknown hashes fall back to `#/home`.
  Back/forward buttons work natively.
- Plan sub-routes `#/plan/ai` and `#/plan/manual` select the PlanningPage workflow
  tab via the same hash-param mechanism; both are bookmarkable and refresh-safe.
  AI uses `POST /api/v1/meal-plans/generate` (deterministic engine); manual starts
  from `POST /api/v1/meal-plans/blank` (empty USER-source draft, same lifecycle).
- Pages are code-split with `React.lazy`; the two monolithic views render inside pages via `sections` props.
- Auth gate: unauthenticated users see the landing/auth screens; `admin` route additionally requires `role === 'ADMIN'` and redirects others home.
- Commerce state: `CartProvider` (`src/app/cart.tsx`, pure logic in `src/app/cartStore.ts`)
  holds non-sensitive cart lines per authenticated user with localStorage persistence;
  the server revalidates price/availability at checkout. Cart drawer opens from the
  header cart button on every page.

## Route → hook/API matrix

| Route | Page | Primary data source (hook / endpoint) | Student API endpoints used |
|---|---|---|---|
| `#/home` | HomePage | `useBackend.dashboard` | `GET /api/v1/dashboard`; deep-link targets below |
| `#/onboarding` | OnboardingPage | `backend.dashboard` persisted state | read-only checklist; links to profile/planning/budget/orders/notifications; progress in localStorage |
| `#/plan/ai` | PlanningPage | `useBackend.plans` | plan generate/draft/replace/skip/restore/validate/approve/version-history endpoints |
| `#/plan/manual` | PlanningPage (manual mode) | `useBackend.plans` + `useBackend.catalog` | same plan endpoints; manual mode edits the same server draft (no separate model) |
| `#/catalog` | CatalogPage | `useBackend.catalog` | `GET /api/v1/restaurants`, `GET /api/v1/restaurants/:id/menu`; functional search/filters over real data |
| `#/orders` | OrdersPage | `usePhase2` (orders/slots/batches/pickup) | `GET/POST /api/v1/orders…`, `…/cancel`, campus-slot join/leave, pickup verify |
| `#/payments` | PaymentsPage | `usePhase2` (payments/mandates) | payment methods, mock mandates (suspend/reactivate/revoke), payment + refund history |
| `#/auto-order` | AutoOrderPage | `usePhase2` (settings/mandate/caps) | `GET /api/v1/auto-order/settings`, `…/enable`, `…/disable` |
| `#/budget` | BudgetPage | `useBackend.budget` + orders | `GET/PUT /api/v1/budget`; spend split into planned vs completed orders |
| `#/nutrition` | NutritionPage | `useBackend` (nutrition) | nutrition summary/history/recommendations/meal-log endpoints |
| `#/rewards` | RewardsPage | `usePhase2` (streaks/rewards) | `GET /api/v1/streaks`, `POST …/pauses`, `GET /api/v1/rewards`, `POST …/:id/claim` |
| `#/notifications` | MiscPages.NotificationsPage | `usePhase2` (notifications) | `GET /api/v1/notifications`, `PATCH …/:id/read`, `PATCH …/read-all` |
| `#/support` | MiscPages.SupportPage | `usePhase2` (support) | `POST/GET /api/v1/support-tickets…` |
| `#/profile` | ProfilePage | `useBackend` (auth/profile/preferences/consents/budget) | profile, preferences, language, consent endpoints |
| `#/admin` | AdminPage (ADMIN only) | `usePhase2` (admin section) | `/api/v1/admin/*` catalog/slot/order/payment/refund/coupon/support/audit/jobs endpoints |

No new backend endpoints were invented; no frontend-only authorization was added.

## Backend capabilities newly exposed in the UI

Previously backend-only or buried functionality now has a dedicated surface: menu catalog discovery
(new page), persisted onboarding checklist (new page), budget workspace with planned-vs-actual
breakdown (new page), manual plan builder inside Planning, DEMO-mode banners + mandate
suspend/reactivate/revoke controls + refund visibility in Orders/Payments, pickup display rules in
Orders, and confirmations for order cancel / refund request / mandate revoke / auto-order disable /
slot leave / logout-with-draft.

## Commerce upgrade (2026-12-06)

New hidden routes and their endpoints:

| Route | Page | Endpoints used |
|---|---|---|
| `#/restaurant/:id` | RestaurantPage | `GET /api/v1/restaurants/:id/menu` (+ `category`, `q`, `mealType`, `diet`, `maxPricePaise`) |
| `#/checkout` | CheckoutPage | `GET /api/v1/menu-items` (revalidation), `GET /api/v1/payments/methods`, `POST …/methods`, `GET /api/v1/payments/mandates/current`, `POST …/mandates`, `GET /api/v1/campus-slots`, `POST /api/v1/orders` with `orderKind: 'DIRECT'` |
| `#/track/:orderId` | TrackingPage | `GET /api/v1/orders/:id`, `GET …/timeline`, `POST …/cancel`, `POST …/advance` (demo stepper) |
| `#/success/:orderId` | SuccessPage | `GET /api/v1/orders/:id` (confirmed data + one-shot chime) |

Home gained a discovery section (`src/components/Discovery.tsx`): server search
(`GET /api/v1/restaurants?q=`), sort/cost/rating filters over demo metadata, category
shortcuts (via one-shot catalog preset), restaurant grid, and top dishes with dish-detail
and add-to-plan modals. The catalog page adds category/sort/reset actions, server-side
search (`q`), empty-state distinctions (no seed data vs filtered vs all-unavailable),
and per-dish add-to-cart / add-to-plan. Dish → plan uses
`GET /api/v1/meal-plans/current`, `POST …/generate`, `POST …/:id/draft/replace-meal`.

Backend extensions (all additive, plan-order path untouched):

- `MenuItem.category` (+ index) and `Restaurant.demoRating/demoEtaMinutes/priceBand`.
- `menuQuerySchema`: `q` (text search), `category`; honored by `/menu-items` and
  `/restaurants/:id/menu`.
- `POST /api/v1/orders` accepts `orderKind: 'DIRECT'` with `lines[]`, `contact`,
  and address (required for `STANDARD`); `createDirectOrder` reuses the plan-order
  policy checks (availability, restaurant, diet, allergens, ingredients, budget,
  mandate caps, coupon, slot fee) and the same payment/slot-join/outbox/audit flow.
  DIRECT orders carry `lines[]`, `contactSnapshot`, `addressSnapshot` snapshots.
- `scripts/demo-catalog.mjs`: 10 fictional demo restaurants, 71 items across every
  meal type and discovery category; `scripts/seed-guards.mjs` refuses production,
  `NODE_ENV=test`, and test-named databases.

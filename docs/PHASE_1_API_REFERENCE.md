# Phase 1 API Reference

Base: `/api/v1` (JSON). Legacy `/api/i18n/translate` is preserved; a versioned
alias exists at `/api/v1/i18n/translate`.

## Envelopes

Success: `{ "data": {...}, "meta": { "requestId": "..." } }`.
Error: `{ "error": { "code": "...", "message": "...", "retryable": bool,
"details": [{ "path", "message" }] }, "meta": { "requestId": "..." } }`.

Stable codes: `VALIDATION_ERROR` (400), `UNAUTHENTICATED` (401), `FORBIDDEN`
(403), `NOT_FOUND` (404), `CONFLICT`/`STATE_CONFLICT`/`PLAN_VERSION_CONFLICT`
(409), `POLICY_VIOLATION`/`ALLERGEN_DATA_UNKNOWN`/`BUDGET_EXCEEDED` (422),
`RATE_LIMITED` (429), `INTERNAL_ERROR` (500), `DEPENDENCY_UNAVAILABLE` (503).

Auth: cookie session + `X-CSRF-Token` header on POST/PUT/PATCH/DELETE.

## System

- `GET /healthz` — liveness `{ status: "ok" }`.
- `GET /readyz` — readiness `{ status, db, translation }` (503 when DB down).
- `POST /api/i18n/translate` — `{ languageName }` (legacy contract unchanged).

## Auth (`/auth`)

- `POST /auth/register` — `{ email, password, displayName, campusId?,
  adultConfirmed: true, noticeVersion?, personalizationConsent? }` → 201
  `{ user, profile, preferences, csrfToken, consents }`. Always `STUDENT`.
- `POST /auth/login` — `{ email, password }` → session + CSRF rotation.
- `POST /auth/logout` — revokes current session, clears cookies.
- `GET /auth/me` — restores session after refresh; rotates CSRF.
- `POST /auth/csrf-rotate`, `POST /auth/password` (revokes all sessions).

## Users (`/users`, auth)

- `GET /users/me/profile`, `PATCH /users/me/profile` (allowlisted fields).
- `GET /users/me/preferences`, `PUT /users/me/preferences` (marks drafts stale).
- `PUT /users/me/preferences/language` — `{ localeId, languagePackVersion? }`.
- `POST /users/me/consents`, `GET /users/me/consents` (append-only history).

## Catalog (auth; `GET /campuses` is public for registration)

- `GET /campuses`, `GET /campuses/:id/pickup-points` (own campus only).
- `GET /restaurants?campusId=&mealType=&q=` (paginated).
- `GET /restaurants/:id/menu?mealType=&diet=&maxPricePaise=`.
- `GET /menu-items?...` — campus-scoped eligible items.

Admin (`/admin`, `ADMIN` + CSRF): list/create/patch campuses, pickup-point
create, restaurant create/patch, menu-item create/patch.

## Meal plans (`/meal-plans`, auth)

- `POST /meal-plans/generate` — `{ periodType: WEEK|MONTH, date?, slotMeals?,
  seedOffset? }` → 201 `{ plan, draft, validation }`.
- `GET /meal-plans/current?period=&date=`, `GET /meal-plans?from=&to=&status=`.
- `GET /meal-plans/:planId` — `{ plan, draft, approved, versions }`.
- `GET /meal-plans/:planId/versions/:version`.
- `PATCH /meal-plans/:planId/draft` — `{ expectedVersion, meals: [...] }`
  (forks a new draft when editing an approved plan).
- `POST .../draft/replace-meal`, `POST .../draft/copy-day`
  (`{ expectedVersion, fromDate, toDates }`), `POST .../draft/validate`,
  `POST .../draft/discard`.
- `POST /meal-plans/:planId/approve` — `{ expectedVersion }`; revalidates
  against live prefs/budget/catalog; 409 on stale version; 422 on violations.
- `POST .../meals/:mealSlotId/skip|restore`, `POST .../pause|resume`.

## Budget (`/budget`, auth)

- `GET /budget`, `PUT /budget` — integer-paise caps
  (`daily/weekly/monthly/perMealPaise`, null clears); marks drafts stale.

## Nutrition (`/nutrition`, auth)

- `GET /nutrition/summary?from=&to=`, `GET /nutrition/history` (paginated).
- `POST /nutrition/meal-logs` — `{ menuItemId?|customName, mealType,
  recordedAt?, dateLabel?, nutrition?, note? }` (always `SELF_REPORTED`).
- `PATCH /nutrition/meal-logs/:id` (→ `USER_CORRECTED`), `DELETE ...`.
- `GET /nutrition/recommendations?status=`.
- `POST /nutrition/recommendations/generate` — deterministic rules; expires
  old pending items.
- `POST .../:id/dismiss`, `POST .../:id/approve`
  (`{ planId, mealSlotId, expectedVersion }`; revalidates before touching
  the draft; never mutates approved versions directly).

## Dashboard (`/dashboard`, auth)

- `GET /dashboard` — `{ profile, has*, plan, upcomingMeals, budget, nutrition,
  alerts, orders: { connected: false }, streaks: { connected: false } }`.
  Phase 2 sections are honestly reported as unconnected.

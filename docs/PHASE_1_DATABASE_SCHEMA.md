# Phase 1 Database Schema

MongoDB via Mongoose (`server/modules/*/*.model.mjs`). Strict schemas,
timestamps, explicit `ObjectId` references, UTC dates, integer paise.

## Collections

- `users` — `emailNormalized` (unique), `passwordHash` (select:false), `role`
  (`STUDENT`|`ADMIN`), `status`, `emailVerifiedAt`, `adultAttestedAt`,
  notice versions. Indexes: unique email, status, role.
- `sessions` — `userId`, `tokenHash` (unique), `csrfTokenHash`, `lastSeenAt`,
  `expiresAt` (TTL), `absoluteExpiresAt`, `revokedAt`. Only hashes stored.
- `studentProfiles` — one per user (unique `userId`): displayName, program,
  `campusId`, residence, IANA `timeZone`, `localeId`, protein target, version.
- `userPreferences` — unique `userId`: dietType, cuisine in/exclusions,
  disliked ingredients, **declared allergens** (never medical advice), spice,
  meal times, restrictions, version.
- `consents` — append-only: `userId`, purpose (`TERMS_PRIVACY`,
  `MEAL_PERSONALIZATION`, `CUSTOM_LANGUAGE`), notice version, granted flag,
  source, locale. Latest event per purpose wins. No scheduled-order consent.
- `campuses` — name, unique `slug`, timezone, status, `isDemo`, `seedKey`.
- `pickupPoints` — `campusId`, name, instructions, status, `isDemo`, `seedKey`.
- `restaurants` — name, `campusIds`, cuisines, status, `sourceType`
  (`DEMO`|`PARTNER`), `isDemo`, `seedKey`. Demo kitchens are never presented
  as real Swiggy partners.
- `menuItems` — `restaurantId`, `campusIds`, name, cuisines, meal types,
  `pricePaise` (safe integer), diet labels, ingredients, declared/may-contain
  allergens + `allergenKnown` + `allergenSource` (VERIFIED /
  RESTAURANT_DECLARED / ESTIMATED / UNKNOWN), availability, nutrition facts +
  quality (MEASURED / ESTIMATED / RESTAURANT_DECLARED / UNKNOWN), `isDemo`,
  `seedKey`. Indexes: restaurant+availability, campus+availability,
  mealType+availability, text name.
- `mealPlans` — `userId`, `periodType` (WEEK|MONTH), `periodStart/End`,
  timezone, state, `currentDraftVersion`, `currentApprovedVersion`,
  `staleValidation`. Unique `(userId, periodType, periodStart)`.
- `mealPlanVersions` — immutable snapshots: `planId`, `version`
  (unique per plan), state, source, meals (name/price/nutrition/allergen
  provenance frozen), validation summary, totals. Approved versions are never
  mutated; edits fork a new draft.
- `plannedMeals` — stable approved slots: unique `(planId, mealSlotId)`
  (`YYYY-MM-DD:MEAL`), approved version refs, snapshot, status.
- `userBudgets` — unique `userId`, INR integer-paise daily/weekly/monthly/
  per-meal caps (null = no cap), version.
- `nutritionRecords` — explicit history only: `userId`, menu ref, snapshot,
  facts, quality, provenance (`SELF_REPORTED`|`USER_CORRECTED`), recordedAt.
  Planned meals are never auto-inserted. Indexes: user+recordedAt, user+date.
- `nutritionRecommendations` — `userId`, trigger facts, from/to items, reason,
  cost/protein deltas, quality, status (PENDING|APPLIED|DISMISSED|EXPIRED).
- `languagePacks` — unique `key` (model + catalog v2 + language): validated
  custom translation packs shared across processes.

## Transactions and concurrency

Multi-document writes (registration, plan generate/approve) use
`withTransaction()` — real transactions on replica sets, single-write fallback
on standalone dev DBs (Atlas/production always transactional). Approval adds an
atomic `currentDraftVersion` guard so concurrent approvers get exactly one
winner (409 for the loser). `scripts/create-indexes.mjs` creates indexes
without destructive syncs.

## Seeding

`npm run seed:demo` upserts the demo campus, pickup points, restaurants and
menu items from `src/data/seedData.ts` via stable `seedKey`s (idempotent,
never deletes, never creates users/mandates/payments). Refuses production.

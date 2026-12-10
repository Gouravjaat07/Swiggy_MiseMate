# Mobile feature-parity matrix

This matrix is based on the checked-out web source, not the broad catalogue counts stated in the task prompt. `Implemented` means the mobile path is present in this initial slice; `Partial` means only the named subset works; `Not implemented` is an explicit outstanding item.

| Existing web feature | Existing source | Existing logic/data reused | Native screen | Native repository | Test coverage | Status |
|---|---|---|---|---|---|---|
| Demo profile/personas | `src/data/seedData.ts`, `src/domain/types.ts` | `PERSONAS`, profile type | Settings | `demoRepository.ts` | domain tests | Partial: local persona switch; no registration, consent or full onboarding |
| Home/dashboard | `src/pages/HomePage.tsx`, `src/components/HomeView.tsx` | Persona, meal, order and budget data | Home tab | SQLite demo repository | Manual only | Partial: greeting, next meal, plan/budget summary |
| Restaurant/menu discovery | `src/pages/CatalogPage.tsx`, `src/pages/RestaurantPage.tsx`, `src/data/seedData.ts` | Existing 19 `MENU_CATALOG` items | Discover tab | SQLite-seeded catalogue via shared data | domain tests | Partial: search and vegetarian filter; no restaurant detail, cuisine/price/allergen filters or images |
| Cart and checkout | `src/app/cart.tsx`, `src/components/CartDrawer.tsx`, `src/pages/CheckoutPage.tsx` | Prices, item IDs, integer-paise rule | Cart route | SQLite `cart_lines`, local order insert | cart totals unit test | Partial: add/remove/quantity, summary and local confirmation; no coupons or grouped checkout |
| Meal planning | `src/domain/planner.ts`, `src/pages/PlanningPage.tsx`, `src/data/seedData.ts` | Plan generation, diet/allergen/budget validation, seeded schedule | Plan tab | SQLite `planned_meals`, metadata | planner tests | Partial: regenerate, skip/restore, validate and approve; no monthly plans, versioning, copy/replace workflow |
| Budget | `src/pages/BudgetPage.tsx`, `src/domain/planner.ts` | Paise formatter and weekly cap | Home and Plan | Persona + persisted meal data | planner tests | Partial: weekly cap and plan spend; no full daily/monthly tracker |
| Nutrition/diversity | `src/domain/nutrition.ts`, `src/pages/WellnessPages.tsx` | Coverage threshold, diversity metrics and suggestions | Insights tab | SQLite meal-history records | nutrition unit test | Partial: summary and existing recommendations; no editing history or applying/dismissing swaps |
| Orders/history | `src/pages/OrdersPage.tsx`, `src/domain/stateMachines.ts` | Existing seeded simulated orders | Orders tab | SQLite `orders`, `meal_history` | checkout flow code; no device integration test | Partial: local order list/details; no cancellation, payment outcomes or recovery |
| Auto-Order/scheduling | `src/pages/AutoOrderPage.tsx`, `server/modules/autoOrder/autoOrder.service.mjs`, worker handlers | No mobile worker reuse | — | — | — | Not implemented |
| Campus slots/batches/pickup | `src/components/OrdersAndSlotsView.tsx`, `server/modules/delivery/` | Seeded slot types exist; no native transition logic yet | — | — | — | Not implemented |
| Payments | `src/pages/PaymentsPage.tsx`, `server/modules/payments/` | UI disclosure only | Cart disclosure | — | — | Not implemented beyond no-real-payment notice |
| Rewards/streaks | `src/domain/stateMachines.ts`, `src/pages/WellnessPages.tsx`, `server/modules/rewards/` | None yet | — | — | — | Not implemented |
| Notifications | `src/features/notifications/`, `src/api/notifications.api.ts` | None yet | Settings shortcut only | — | — | Not implemented |
| Profile/settings/languages | `src/features/settings/`, `src/pages/ProfilePage.tsx`, `src/i18n/` | Demo persona data | Settings route | SQLite profile record | — | Partial: persona switching and reset; no languages/preferences/notification settings |
| Support | `src/features/support/SupportView.tsx`, `src/api/support.api.ts` | None yet | — | — | — | Not implemented |
| Admin | `src/features/admin/AdminView.tsx`, `src/api/admin.api.ts` | None yet | — | — | — | Not implemented |
| Maps/tracking | `src/components/DeliveryMap.tsx`, `src/app/mapModel.ts` | None yet | — | — | — | Not implemented |
| API auth/backend mode | `src/api/`, `src/hooks/useAuth.tsx`, `server/modules/auth/` | API URL documented only | — | — | — | Not implemented; mobile remains local demo only |
| Food-provider/MCP | `src/api/`, README integration docs | No live provider claimed | — | — | — | Not implemented; no endpoint/tool schema is available in this app |
| Offline persistence/reset | Existing web local cart helpers in `src/app/cartStore.ts`; backend domain seeds | Reuses the existing seed data and domain engines | All implemented tabs | Versioned SQLite tables in `mobile/src/repositories/demoRepository.ts` | SQLite device verification pending | Partial: seed idempotency and CRUD paths implemented; device persistence not run in this environment |

## Current audit facts

- The checked-out `src/data/seedData.ts` defines 19 menu items and 2 campus slots, not the 90 items/14 slots cited in the task prompt.
- The checkout contains no food-photo catalogue; `generated_images/` contains only a lock file, and `src/assets/` contains a generated landing illustration rather than reusable restaurant/menu photos.
- Core planning and nutrition rules are pure TypeScript and can be imported without changing the existing web application.

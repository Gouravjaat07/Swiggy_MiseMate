# Swiggy MiseMate

**AI-powered campus meal planning, nutrition insights, budget tracking and user-approved scheduled ordering.**

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Vercel-orange)](https://swiggy-misemate.vercel.app/)
[![Backend](https://img.shields.io/badge/API-Render-blue)](https://swiggy-misemate-api.onrender.com/healthz)
[![Built with React](https://img.shields.io/badge/Frontend-React%2019-149eca)](https://react.dev/)
[![Node](https://img.shields.io/badge/Runtime-Node.js%2022-339933)](https://nodejs.org/)

**Team:** PRIME  
**Challenge:** Food for Thought Challenge 2.0 — Swiggy  
**Institution:** Shri Vishwakarma Skill University (SVSU), Haryana  
**Repository:** <https://github.com/Gouravjaat07/Swiggy_MiseMate>  
**Live application:** <https://swiggy-misemate.vercel.app/>  
**Backend health:** <https://swiggy-misemate-api.onrender.com/healthz>

> **Project disclaimer:** Swiggy MiseMate is an independent student prototype/concept created for the Food for Thought Challenge 2.0. It is not an officially launched, endorsed or approved Swiggy product. Payment, mandate, order-provider and fulfilment outcomes in the current application are explicitly simulated. No real money is moved and no live Swiggy or restaurant ordering account is connected.

---

## Contents

- [Overview](#overview)
- [The problem](#the-problem)
- [Our solution](#our-solution)
- [Key features](#key-features)
- [User journey](#user-journey)
- [Technical architecture](#technical-architecture)
- [Technology stack](#technology-stack)
- [Application modules](#application-modules)
- [Background processing](#background-processing)
- [Data model and production catalogue](#data-model-and-production-catalogue)
- [Security and reliability](#security-and-reliability)
- [Research and business context](#research-and-business-context)
- [Execution roadmap](#execution-roadmap)
- [Getting started](#getting-started)
- [Environment configuration](#environment-configuration)
- [Useful commands](#useful-commands)
- [Deployment](#deployment)
- [API overview](#api-overview)
- [Repository structure](#repository-structure)
- [Limitations and future scope](#limitations-and-future-scope)
- [Contributing](#contributing)
- [Team](#team)

---

## Overview

Swiggy MiseMate is a campus-focused food intelligence platform designed to help students plan meals before they get hungry, stay aware of their food spending, improve dietary variety and coordinate convenient campus pickup or delivery.

The product brings meal planning, food discovery, nutrition insights, budget controls, scheduled-order workflows and campus delivery coordination into one experience. The broader product vision is to make everyday campus eating more planned, affordable, diverse and convenient—without taking away the student's ability to choose and approve meals.

## The problem

Students often make food decisions one meal at a time. This can lead to:

1. **Fixed or repetitive choices** — mess menus and limited nearby options may not suit every student's preferences.
2. **Unplanned spending** — individual orders make it harder to manage a daily or weekly food budget.
3. **Limited nutrition visibility** — students may not notice repeated dishes or a lack of variety across meals.
4. **Fragmented ordering and delivery** — separate orders and scattered pickup points can make campus fulfilment harder to coordinate.
5. **Dietary constraints** — vegetarian preferences, disliked ingredients and declared allergies need to be considered before a meal is approved.

### Team PRIME's campus research snapshot

The challenge presentation reports the following campus-survey insights:

| Finding | Reported result |
|---|---:|
| Students sensitive to additional food charges | **71%** |
| Students lacking consistent meal planning | **86%** |
| Students supporting AI-powered meal optimisation | **67%** |

The team also reported a campus study involving **232 respondents, including 159 hostel students**. These are team-collected campus findings, not nationwide estimates; use the original survey instrument and response data when publishing detailed methodology or segment-level claims.

## Our solution

MiseMate combines four connected ideas:

- **Plan first:** build a weekly or monthly meal schedule around food preferences, meal times and budget limits.
- **Understand food choices:** review meal history, nutrition-data coverage and food-group/cuisine variety to identify possible improvements.
- **Automate with approval:** prepare scheduled-order workflows only for meals the student has reviewed and approved.
- **Coordinate on campus:** group eligible orders into shared campus delivery windows and designated pickup points, with an individual-delivery fallback where applicable.

The product is intended to complement a food-delivery platform's restaurant and delivery ecosystem. A future Swiggy integration would require authorized partner/API access; the current demo does not place real Swiggy orders.

## Key features

### 1. Personalised weekly and monthly meal planning

- Create a meal schedule for a selected planning period.
- Choose meals, edit or replace items, skip a meal, restore a skipped meal and copy a day's choices.
- Consider dietary type, declared allergies, disliked ingredients, meal timings, menu availability and budget rules.
- Validate the draft before approval and keep approved plan versions.

### 2. Budget tracking

- Configure meal, daily, weekly or monthly budget limits.
- Calculate planned meal costs using integer paise values.
- Flag plans or meals that exceed configured limits.
- Review food spending alongside meal plans and orders.

### 3. Nutrition and food-diversity insights

- Summarise recorded meals and available nutrition facts.
- Review dish repetition, restaurant concentration, cuisine variety, food-group diversity and macro-data coverage.
- Generate deterministic, rule-based suggestions for alternative meals when enough source data is available.
- Show missing or incomplete nutrition data rather than treating unknown values as verified facts.

> Nutrition information is indicative product information, not medical advice. Food and allergen details depend on the accuracy and completeness of the underlying catalogue. Students with allergies should confirm ingredients and cross-contact information with the restaurant.

### 4. Cart, checkout and order lifecycle

- Discover restaurants and menu items.
- Add items to a cart and use checkout flows, including grouped checkout support.
- Persist orders and their lifecycle events.
- View order details and timelines, and use supported cancellation and recovery flows.
- Current payment and order-provider outcomes are simulated and marked as such in the application.

### 5. User-approved Auto-Order and scheduling

- Configure Auto-Order preferences and enable/disable the feature.
- Create durable scheduled work for eligible planned meals.
- Validate the current plan/menu/order state before processing a scheduled action.
- Use retries, leases and reconciliation states for recoverable work.
- Keep explicit user approval and simulation disclosures in the demo flow.

### 6. Campus slots, grouped delivery and pickup

- Browse available campus delivery slots.
- Join or leave eligible slots before cutoff.
- Group orders by campus slot and restaurant into campus batches.
- Support batch state transitions and pickup verification.
- Use secure random pickup codes, hashed storage, expiry and attempt limits in the backend workflow.

### 7. Streaks, milestones, coupons and rewards

- Record meal-plan events and streak progression.
- Evaluate reward eligibility and maintain claim records.
- Support coupon catalogue and reward workflows in the demo environment.

### 8. Accounts, preferences and multilingual experience

- Student registration, login, logout and session management.
- Student profile, campus and food preferences.
- Consent records and account-level settings.
- Built-in interface languages: **English, Hindi, Hinglish, Marathi, Punjabi, Bengali and Tamil**.
- Optional server-side custom-language translation using the configured OpenAI Responses API model.

### 9. Administration and operations

- Admin-protected catalogue and campus operations.
- Manage pickup points and delivery-slot configuration.
- Review batches, orders, simulated payment/refund records, support tickets and operational summaries.
- Maintain audit records for relevant administrative actions.

---

## User journey

```mermaid
flowchart TD
    A[Student registers / signs in] --> B[Set profile, campus and food preferences]
    B --> C[Browse restaurants and menu]
    C --> D[Create weekly or monthly meal plan]
    D --> E[Validate diet, allergens, availability and budget]
    E --> F{Plan valid?}
    F -- No --> G[Edit, replace or skip meals]
    G --> E
    F -- Yes --> H[Student reviews and approves plan]
    H --> I[Configure optional Auto-Order]
    I --> J[Scheduled worker processes eligible demo jobs]
    J --> K[Simulated order and payment lifecycle]
    K --> L[Campus slot and restaurant batch coordination]
    L --> M[Pickup verification / simulated fulfilment]
    M --> N[Meal history, nutrition insights and streaks]
    N --> O[Recommendations feed the next planning cycle]
    O --> D
```

## Technical architecture

The deployed application follows a **modular Node.js/Express backend** with a React single-page frontend and MongoDB Atlas as the persistent data store.

```mermaid
flowchart LR
    U[Student / Admin] --> FE[React + Vite Frontend]
    FE -->|HTTPS /api/v1| API[Node.js + Express REST API]
    API --> MW[Auth, CSRF, Zod Validation, Request ID]
    MW --> S[Domain Services]
    S --> DB[(MongoDB Atlas + Mongoose)]
    S --> OB[Transactional Outbox]
    OB --> W[Scheduled Worker]
    W --> DB
    W --> H[Order, Payment, Notification and Batch Handlers]
    FE --> MAP[Leaflet + OpenStreetMap]
    MAP --> ROUTE[OSRM Routing - best effort]
    API --> TR[OpenAI Translation Service]
```

### Architecture principles

- The Express API owns authentication, validation, business rules and persistence operations.
- The frontend calls versioned REST endpoints under `/api/v1`.
- MongoDB is the durable source of truth for users, profiles, plans, orders, payments, catalogue records, scheduled work and outbox events.
- Multi-document changes that require consistency use MongoDB transactions where supported by the Atlas replica-set deployment.
- Idempotency keys prevent duplicate processing of supported side-effecting requests.
- The background worker is a separate process/worker runtime; it is not run as a browser timer.
- Vercel serves the frontend and proxies application API routes to the Render backend. Render hosts the Node API and static application output.

## Technology stack

### Current application runtime

| Layer | Technology | Role |
|---|---|---|
| Frontend | React 19, TypeScript | Component-based student and admin experience |
| Build tooling | Vite 8 | Development server and production bundling |
| Styling | Tailwind CSS 4, CSS design tokens | Responsive interface and visual system |
| Icons and motion | Lucide React, Motion | Interface icons and UI animation |
| Maps | Leaflet, OpenStreetMap tiles | Campus and delivery-map presentation |
| Routing | OSRM public routing service | Best-effort route information with a labelled fallback |
| Backend runtime | Node.js 22, Express 4 | REST API and application server |
| Request validation | Zod | API input and configuration validation |
| Authentication security | Argon2, secure cookie sessions, CSRF/origin checks | Password hashing and session protection |
| Database | MongoDB Atlas, Mongoose 9 | Persistent application data and indexes |
| Logging | Pino | Structured application logs |
| HTTP security | Helmet, cookie-parser | Security headers and cookie handling |
| Translation | OpenAI SDK, `gpt-6-luna` | Optional server-side custom-language UI translation |
| Background processing | MongoDB scheduled jobs, leases and transactional outbox | Durable scheduled work and event processing |
| Testing | Node test runner/tsx, Supertest, Playwright | Unit, API, integration and browser tests |
| Hosting | Vercel, Render, MongoDB Atlas | Frontend, API/worker and production database |
| Automation | GitHub Actions | CI checks and scheduled worker-batch trigger |

### Broader architecture and future integration technologies

The challenge technical-approach material also describes a broader target ecosystem that includes **React Native, Fastify, Redis/BullMQ, LangGraph.js, Swiggy Food MCP, LLM/RAG, external payment APIs and nutrition datasets**. These should be treated as architecture direction or future integrations—not as dependencies of the current deployed codebase. The current API runtime is Express; background work is persisted in MongoDB; the active payment provider is a mock implementation; and no live Swiggy Food MCP, production payment gateway or LangGraph/RAG meal-planning pipeline is connected in the current deployment.

This distinction keeps the README accurate while preserving the wider project vision.

## Application modules

The backend is organised by domain. Main modules include:

| Module | Responsibilities |
|---|---|
| Auth | Student registration, login, logout, sessions and password changes |
| Users | Profile, preferences and consent records |
| Catalog | Campuses, pickup points, restaurants and menu items |
| Plans | Draft creation, weekly/monthly planning, validation, versioning, approval, pause/resume |
| Budget | Budget preferences and spending limits |
| Nutrition | Meal records, nutrition summaries and deterministic recommendations |
| Cart | Cart retrieval and updates |
| Orders | Direct/group orders, order state, timeline, cancellation and reconciliation simulation |
| Payments | Demo methods, mandates, simulated payments, payment resolution and simulated refunds |
| Auto-Order | Auto-Order settings and scheduled meal processing |
| Delivery | Campus slots, batch membership, batch state and pickup verification |
| Rewards | Streaks, coupons, reward eligibility and claims |
| Notifications | Persisted in-app notification workflows |
| Support | Support-ticket records and workflows |
| Admin | Operations overview, catalogue/slot/batch/order/payment/support administration |
| Audit and idempotency | Audit history and safe replay protection for supported actions |

## Background processing

Scheduled work and event delivery are implemented using MongoDB-backed records and a separate worker runtime:

- `scheduledJobs` stores durable job intent and due times.
- `outboxEvents` records events that must be delivered to registered handlers.
- Lease ownership and expiry support recovery when a worker stops mid-cycle.
- Retry policies and handler registration control repeated work.
- Worker handlers cover Auto-Order due work, order lifecycle/reconciliation, payment outcome/resolution, campus-batch closure, meal events and notifications.

### Current no-card worker fallback

For the current Render Free deployment, a GitHub Actions workflow triggers a protected, bounded worker batch approximately every **20 minutes**. The trigger uses `WORKER_TRIGGER_SECRET`; the MongoDB URI remains on Render and is not sent to GitHub Actions.

**Important limitation:** this is best-effort scheduled processing, not real-time or always-on execution. Render cold starts and GitHub schedule delays can delay work. It is suitable for the demo/low-volume workflow, not a production-critical payment or delivery SLA. A paid, always-on worker is the recommended future production topology.

## Data model and production catalogue

MongoDB collections cover the main business domains, including:

- Accounts and identity: users, sessions, profiles, preferences and consents.
- Campus catalogue: campuses, pickup points, restaurants and menu items.
- Planning: meal plans, plan versions and planned meals.
- Spend and nutrition: budget records, nutrition records and recommendations.
- Commerce: carts, orders, order events, payment methods, mock mandates, mock payments and mock refunds.
- Fulfilment: delivery slots, campus batches, batch memberships and pickup verifications.
- Engagement: Auto-Order settings, meal events, streaks, coupons, reward claims and notifications.
- Reliability: scheduled jobs, outbox events, idempotency records and audit logs.

### Production catalogue bootstrap

The production catalogue was seeded and checked against the same seed definitions. The verified inventory is:

| Catalogue data | Verified count |
|---|---:|
| Campus | 1 |
| Pickup points | 3 |
| Restaurants | 18 |
| Menu items | 90 |
| Rolling delivery slots | 14 |
| Coupons | 3 |

The demo seed places the campus catalogue around the configured demo-campus map anchor. Confirm the exact campus pin and restaurant locations before using the data for real-world fulfilment. Re-running the catalogue seed uses stable keys and upserts; it does not drop the database or delete user/order records.

Production database name: `swiggy_misemate_prod`.

## Security and reliability

The current backend includes several controls intended for a first-party web application:

- Argon2 password hashing.
- Server-side session records with hashed session tokens and secure, HttpOnly cookies.
- CSRF and origin checks on protected state-changing requests.
- Role checks for admin-only routes.
- Zod request validation and bounded JSON request bodies.
- Helmet security headers and disabled `X-Powered-By` response header.
- Request IDs and structured Pino logging.
- Idempotency keys for supported order and refund operations.
- MongoDB transactions for operations that need multi-document consistency.
- Pickup verification codes generated with cryptographically secure randomness, stored as hashes and checked with constant-time comparison.
- No API keys or database secrets in frontend `VITE_*` variables.

Production secrets must be configured through the hosting provider's environment settings. Never commit `.env`, MongoDB URIs, session secrets, worker trigger secrets or OpenAI API keys.

## Research and business context

The following findings are summarised from the team's submitted challenge material and supporting research documents. Figures are time-bound and some items in the presentation were not independently verified. Treat the evidence labels below as part of the result—not as optional footnotes.

### Evidence reported by the team

- The team's campus survey summary reports **71%** student sensitivity to extra charges, **86%** lack of consistent meal planning and **67%** support for AI-powered meal optimisation.
- The team presented a survey of **232 people**, including **159 hostel students**.
- The challenge material frames the opportunity around meal variety, affordability, food preferences, nutrition awareness and more coordinated campus delivery.

### Research items marked verified in the supporting research dossier

| Research item | Finding | How to use it |
|---|---|---|
| AISHE higher-education enrolment | 4.50 crore in AISHE 2023–24; 4.46 crore in 2022–23 was provisional. The older 4.33 crore (2021–22) figure is superseded. | Use the newer figure and retain the report year. It is not the addressable MiseMate market by itself. |
| NCAER restaurant survey | In-person survey of 640 restaurants across 28 Tier 1–3 cities, published December 2025. | Useful restaurant-sector research context; it is not a campus-specific partner count. |
| Online food-delivery market estimate | ₹0.27 trillion (FY20), ₹0.79 trillion (FY25) and an estimated ₹1.7–2.2 trillion by FY30, reported as a 17–23% CAGR range. | This is an industry estimate/forecast, not Swiggy revenue and not the student segment's TAM. |
| ICMR-NIN dietary guidance | The 2024 guidance recommends a minimum of eight food groups; vegetables, fruits, green leafy vegetables, roots and tubers together make up half the plate. | Use as nutrition-design context, not as a clinical guarantee for a specific meal. |
| Outside-food habit study | A Pune study of 110 university students reported 42.1% eating outside food two to three times per week. | Small, regional sample; do not generalise it to all Indian students. |

### Swiggy and competitor context in the submitted Q2 FY27 analysis

For the quarter ended **30 September 2026**, the research dossier reports:

| Metric | Swiggy | Zomato / Eternal |
|---|---:|---:|
| Average monthly food-delivery transacting customers | 19.8 million | 28 million |
| Food-delivery value metric | ₹10,054 crore GOV | ₹11,445 crore NOV |
| Food-delivery adjusted EBITDA | ₹341 crore | ₹627 crore |

**Comparison caution:** Swiggy's GOV and Eternal/Zomato's NOV are different reported metrics and should not be compared as if they were identical. The 19.8 million Swiggy figure is food-delivery users; the 27.8 million platform-wide figure includes Food Delivery plus Instamart and must not be mixed with it.

The dossier also notes that Zomato Healthy Mode already displays dish scores and nutrition information. Therefore MiseMate should not claim that nutrition labels or scheduled ordering alone are unique. Its proposed differentiation is the **connected workflow**: recurring meal planning, preference/budget checks, user-approved schedules, longitudinal food-diversity insights and campus-level delivery coordination.

### Research claims that need correction or further validation

The research review specifically flags these claims from earlier slide material:

- **₹100 offline vs ₹138.50 platform price:** not verified in the cited NCAER material. The reviewed NCAER meal-bill figures were dine-in ₹259.6, platform delivery ₹301.9 and restaurant self-delivery ₹332.1. Do not use the ₹100/₹138.50 comparison as a verified NCAER finding without checking the original report.
- **Food-delivery workforce 1.08 million to 1.37 million:** not verified as a food-delivery-only series in the review. The cited NITI Aayog figures relate to the broader gig economy.
- **FSSAI grievance values 7,482 / 4,708 / 21,042:** not verified in the reviewed source set.
- No verified national Indian student dataset was found for food-budget overruns, meal repetition or nutritional diversity. The team's own campus research should be used for these product hypotheses and expanded through a larger pilot.
- Competitor research in the supplied dossier is partial. Do not claim that MiseMate is the first or only platform offering these capabilities.

### Illustrative financial scenario—not a Swiggy forecast

The submitted business case models conservative, base and aggressive adoption cases using assumed campus counts, eligible students, registration, activity, extra order frequency, incremental-order share, average order value, revenue share, contribution rate and programme costs. These are **model assumptions**, not Swiggy internal data or prototype results.

The dossier's headline conclusion is that the base case remains loss-making through Year 5, while the aggressive case becomes positive. It recommends a controlled pilot rather than an unconditional investment. The most sensitive assumptions are genuinely incremental order share, additional orders per active student and contribution per order. The model does not yet quantify new-to-platform value, retention uplift, acquisition cost, lifetime value or payback.

The scenario inputs used in the dossier are illustrative:

| Assumption | Conservative | Base | Aggressive |
|---|---:|---:|---:|
| Eligible students per campus | 800 | 1,000 | 1,200 |
| Student registration rate | 10% | 20% | 30% |
| Monthly active share of registered users | 40% | 55% | 65% |
| Extra orders per active user/month | 2 | 4 | 6 |
| Share of orders treated as truly incremental | 25% | 40% | 55% |
| Average order value | ₹280 | ₹300 | ₹320 |
| Revenue assumption as share of GOV | 20% | 26% | 26% |
| Contribution assumption as share of GOV | 2% | 5% | 7% |

| Scenario result | Net programme result in the model |
|---|---:|
| Conservative — Year 1 | −₹2.2 crore |
| Conservative — Year 5 | −₹11.9 crore |
| Base — Year 1 | −₹3.4 crore |
| Base — Year 3 | −₹8.7 crore |
| Base — Year 5 | −₹21.2 crore |
| Aggressive — Year 1 | +₹3.4 crore |
| Aggressive — Year 5 | +₹132.6 crore |

These outputs inherit every assumption above and must not be quoted as a Swiggy forecast. The research dossier also derives a roughly 26% revenue-to-GOV ratio from ₹2,619 crore food-delivery revenue divided by ₹10,054 crore GOV; the dossier explicitly notes that this includes fees and advertising and is not a pure commission rate.

## Execution roadmap

| Phase | Scope | Status |
|---|---|---|
| **Phase 1 — Research & System Design** | Problem study, requirement analysis, user journeys, system architecture, database design, UI/UX and technology planning. | **Completed** |
| **Phase 2 — Development & Deployment** | Frontend and backend development, REST API integration, MongoDB setup, authentication, meal planning, nutrition, budget, cart, simulated order/payment lifecycle, campus delivery, rewards, worker processing, production catalogue bootstrap and deployment. | **Completed** |
| **Phase 3 — Optimization & Future Scope** | Performance and query optimisation, expanded load/security testing, stronger monitoring, production payment and restaurant integrations, ML-based personalisation/demand forecasting, RAG-backed nutrition knowledge and hardware-assisted campus pickup. | **Upcoming** |

### Phase 3 ideas

- **ML models:** K-Means for clustering meal preferences; XGBoost for demand/order-volume prediction; evaluate time-series models only after enough reliable usage data is collected.
- **RAG:** retrieve verified nutrition and ingredient information with source attribution; do not use retrieval to invent prices or availability.
- **Real integrations:** authorised restaurant/menu access, a compliant payment provider, live order/fulfilment status and notifications.
- **Hardware pilot:** Raspberry Pi 5 with a QR-code scanner for a self-service campus pickup verification station.
- **Scale:** improve multi-campus configuration, reporting, monitoring, performance and worker capacity.

These are proposed enhancements, not claims about features already delivered.

## Getting started

### Prerequisites

- Node.js **22.x**.
- npm (ships with Node.js).
- MongoDB Atlas or a local MongoDB replica-set deployment. Atlas is recommended because transaction-dependent flows require a replica set.
- Git.
- Optional: an OpenAI API key for custom-language translation. Built-in language dictionaries do not require it.

### 1. Clone the repository

```bash
git clone https://github.com/Gouravjaat07/Swiggy_MiseMate.git
cd Swiggy_MiseMate
```

### 2. Install packages

```bash
npm ci
```

### 3. Configure the environment

**Windows PowerShell:**

```powershell
Copy-Item .env.example .env
```

Open `.env` and set your local development values. At minimum, configure a MongoDB URI, database name and a session secret. Never paste your real secrets into source control or chat.

Example variable names (replace the example values locally):

```dotenv
NODE_ENV=development
PORT=3001
HOST=127.0.0.1
APP_ORIGIN=http://localhost:3000
CORS_ORIGINS=http://localhost:3000
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>/<database>?retryWrites=true&w=majority
MONGODB_DB_NAME=swiggy_misemate_dev
SESSION_SECRET=<random-secret-at-least-32-characters>
OPENAI_MODEL=gpt-6-luna
# Optional: only needed for custom-language translation
OPENAI_API_KEY=<server-side-api-key>
WORKER_ENABLED=false
```

`OPENAI_API_KEY` is optional for the standard built-in languages. It is used by the server-side custom-language translation endpoint. Do not prefix server secrets with `VITE_`.

### 4. Create indexes and seed local demo catalogue

Run against your **development database**, not production:

```powershell
npm run db:indexes
npm run seed:demo
```

### 5. Start the API and frontend

Open two terminal windows in the project directory.

**Terminal 1 — API:**

```powershell
npm run dev:api
```

API default: <http://127.0.0.1:3001>

**Terminal 2 — frontend:**

```powershell
npm run dev
```

Frontend: <http://localhost:3000>

The Vite development server proxies `/api` requests to the local Express API on port `3001`.

### 6. Optional worker for local development

The worker uses the same MongoDB database. Start it in a third terminal when you want to exercise scheduled jobs and outbox processing:

```powershell
npm run dev:worker
```

Do not run a production worker loop inside a serverless frontend function.

## Environment configuration

The complete variable template is maintained in [`.env.example`](.env.example). Key settings include:

| Variable | Purpose |
|---|---|
| `NODE_ENV` | `development`, `test` or `production` |
| `MONGODB_URI` | MongoDB Atlas/local replica-set connection URI |
| `MONGODB_DB_NAME` | Explicit database name; production uses `swiggy_misemate_prod` |
| `SESSION_SECRET` | Server-side session signing/secret material; 32+ characters in production |
| `APP_ORIGIN` / `CORS_ORIGINS` | Allowed application origin(s) |
| `OPENAI_API_KEY` | Optional server-side custom-language translation key |
| `OPENAI_MODEL` | Pinned translation model: `gpt-6-luna` |
| `WORKER_ENABLED` | Enables the continuous worker process in production |
| `WORKER_POLL_INTERVAL_MS` | Worker polling interval |
| `WORKER_CONCURRENCY` | Worker batch/concurrency bound |
| `WORKER_LEASE_MS` | Job lease duration |
| `WORKER_MAX_ATTEMPTS` | Maximum retry attempts |
| `WORKER_TRIGGER_SECRET` | Optional protected GitHub Actions worker trigger secret |
| `WORKER_TRIGGER_BATCH_LIMIT` | Bounded batch size for the scheduled trigger |
| `MOCK_PAYMENT_DEFAULT_SCENARIO` | `SUCCESS`, `FAILURE` or `PENDING` for payment simulation |
| `CATALOG_SEED_TARGET` | Explicit database target confirmation for production catalogue seeding |
| `CATALOG_SEED_CONFIRM` | Must equal `I-UNDERSTAND` for production catalogue seed |
| `DEMO_CAMPUS_LAT` / `DEMO_CAMPUS_LNG` | Optional demo-campus map anchor; set both together |

Keep real values in local `.env` or your hosting provider's secret manager only. The `.env` file must not be committed.

## Useful commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start the Vite frontend on port 3000 |
| `npm run dev:api` | Start the Express API on port 3001 |
| `npm run dev:worker` | Start the worker in development |
| `npm start` | Start the production Node server |
| `npm run build` | Create the production frontend bundle in `dist/` |
| `npm run preview` | Preview the Vite production build |
| `npm test` | Run application, domain, i18n and unit tests |
| `npm run test:unit` | Run unit tests |
| `npm run test:api` | Run API contract tests |
| `npm run test:integration` | Run database-backed integration tests (requires test replica set) |
| `npm run test:worker` | Run worker tests |
| `npm run test:e2e` | Run Playwright browser tests |
| `npm run lint` | Run TypeScript type-check (`tsc --noEmit`) |
| `npm run db:indexes` | Create/check Mongoose indexes |
| `npm run seed:demo` | Seed local development demo data |
| `npm run seed:catalog:deploy` | Run guarded production catalogue upserts |
| `npm run verify:catalog` | Read-only catalogue parity verification |
| `npm run smoke:prod` | Production smoke checks (includes disposable registration; use only against a disposable test environment) |

### Production catalogue seed (maintainers only)

The production seeding script requires an explicit database name and double confirmation. It upserts catalogue data using stable seed keys and does not drop collections. Run only after verifying the target Atlas cluster and taking any required backup.

```powershell
$env:NODE_ENV = "production"
$env:MONGODB_URI = "<production-atlas-uri>"
$env:MONGODB_DB_NAME = "swiggy_misemate_prod"
$env:CATALOG_SEED_TARGET = "swiggy_misemate_prod"
$env:CATALOG_SEED_CONFIRM = "I-UNDERSTAND"

npm run db:indexes
npm run seed:catalog:deploy
npm run verify:catalog
```

The local shell also needs a temporary `SESSION_SECRET` of at least 32 characters because production configuration validation runs when the script imports server configuration. Do not put the URI or secret in the README, GitHub or a screenshot.

## Deployment

### Current deployment topology

| Component | Provider | Address |
|---|---|---|
| Frontend | Vercel | <https://swiggy-misemate.vercel.app/> |
| Node API | Render | <https://swiggy-misemate-api.onrender.com> |
| API health | Render | <https://swiggy-misemate-api.onrender.com/healthz> |
| Production database | MongoDB Atlas | `swiggy_misemate_prod` |
| Worker batch trigger | GitHub Actions | `.github/workflows/scheduled-worker.yml` |

### Vercel

- Framework: Vite.
- Build command: `npm run build`.
- Output directory: `dist`.
- `/api/v1/*` requests are rewritten to the Render API.
- `/healthz` is rewritten to the backend health endpoint.
- SPA fallback serves `index.html` for frontend routes.

### Render

- Runtime: Node.js 22.
- Build command: `npm install && npm run build`.
- Start command: `npm start`.
- Health-check path: `/healthz`.
- Production environment uses `NODE_ENV=production`, `MONGODB_DB_NAME=swiggy_misemate_prod`, a 32+ character `SESSION_SECRET`, the configured origin values and the server-side OpenAI key if custom translation is enabled.

### Worker deployment options

1. **Recommended at production scale:** one always-on worker process using `npm run worker`, `WORKER_ENABLED=true`, and the same MongoDB configuration.
2. **Current demo fallback:** GitHub Actions calls the protected `/internal/worker/run` endpoint every 20 minutes. Keep `WORKER_ENABLED=false` on the Render web service so the API process does not start a continuous worker loop.

The GitHub workflow stores only `WORKER_TRIGGER_SECRET`; it does not receive the MongoDB URI. This fallback is not real-time and can be delayed by Render cold starts or GitHub schedule delays.

## API overview

All business endpoints are versioned under `/api/v1`. The route families include:

| Route family | Purpose |
|---|---|
| `/api/v1/auth` | Registration, login, logout and session-related operations |
| `/api/v1/users` | Profile and user preferences |
| `/api/v1/campuses`, `/api/v1/restaurants`, `/api/v1/menu-items` | Catalogue discovery |
| `/api/v1/admin` | Admin catalogue and operational workflows |
| `/api/v1/dashboard` | Student dashboard summary |
| `/api/v1/meal-plans` | Plan generation, drafts, validation, approval, versions and pause/resume |
| `/api/v1/budget` | Budget preferences and checks |
| `/api/v1/nutrition` | Meal history, nutrition metrics and recommendations |
| `/api/v1/cart` | Cart reads and updates |
| `/api/v1/orders` | Direct/group orders, order history, timeline, cancellation and simulated reconciliation |
| `/api/v1/payments` | Simulated methods, mandates, payment history, resolution and refunds |
| `/api/v1/auto-order` | Auto-Order settings |
| `/api/v1/campus-slots`, `/api/v1/batches` | Campus slot membership, batch status and pickup verification |
| `/api/v1/streaks`, `/api/v1/rewards` | Streak and reward workflows |
| `/api/v1/notifications` | Notification records |
| `/api/v1/support-tickets` | Support ticket operations |

Operational endpoints:

- `GET /healthz` — process liveness.
- `GET /readyz` — readiness including MongoDB connectivity.
- `POST /internal/worker/run` — authenticated, bounded worker cycle used by the optional GitHub Actions fallback. This endpoint requires a valid bearer trigger secret.

Protected state-changing routes use authentication, origin/CSRF checks and request validation as applicable. Order/refund operations use idempotency keys where required.

## Repository structure

```text
Swiggy_MiseMate/
├── api/                         # Vercel serverless translation endpoint
├── public/                      # Static assets and public files
├── scripts/                     # Indexing, seed, verification and maintenance scripts
├── server/
│   ├── app.mjs                  # Express app and middleware composition
│   ├── index.mjs                # API startup and MongoDB connection
│   ├── config/                  # Environment and runtime configuration
│   ├── http/routes/             # Versioned API route registry
│   ├── middleware/              # Auth, CSRF, validation, request ID, errors
│   ├── modules/                 # Auth, users, catalog, plans, nutrition, orders, etc.
│   ├── jobs/                    # Scheduled worker, leases, handlers and retry logic
│   └── shared/                  # DB, audit, idempotency, outbox, logging and utilities
├── src/
│   ├── api/                     # Typed API client and domain API functions
│   ├── app/                     # App shell, state helpers, formatting and UI utilities
│   ├── assets/                  # Food and restaurant images
│   ├── components/              # Reusable interface components
│   ├── data/                    # Demo/static seed data and UI data helpers
│   ├── domain/                  # Meal planning, nutrition and state-machine logic
│   ├── features/                # Auth, admin, notifications, settings and support
│   ├── hooks/                   # Auth and backend hooks
│   ├── i18n/                    # Locale dictionaries and translation provider
│   └── pages/                   # Main application screens
├── tests/
│   ├── api/                     # API contract tests
│   ├── e2e/                     # Playwright browser tests
│   ├── integration/             # MongoDB-backed integration tests
│   ├── unit/                    # Unit and policy tests
│   └── worker/                  # Background worker tests
├── .github/workflows/           # CI and scheduled worker workflow
├── .env.example                 # Environment variable template
├── package.json                 # Scripts and dependencies
├── render.yaml                  # Render service configuration
├── vercel.json                  # Vercel build, headers and rewrites
└── DEPLOYMENT.md                # Deployment guide
```

## Limitations and future scope

The current project is a working full-stack challenge prototype, but a public demo deployment should not be described as a fully integrated commercial food-delivery service. Key limitations and next steps are:

1. **Real restaurant and Swiggy integration:** obtain authorised catalogue, pricing, availability, order-placement and fulfilment interfaces. Swiggy Food MCP is not connected in the current codebase.
2. **Real payments:** integrate a compliant payment provider only after a separate security, regulatory and product review. Current payments, mandates and refunds are mocked.
3. **AI/ML personalisation:** evaluate LangGraph.js/LLM workflows, RAG over verified nutrition sources, K-Means preference clustering and XGBoost demand forecasting after collecting consented, high-quality data.
4. **Hardware-assisted pickup:** pilot a Raspberry Pi 5 plus QR-code scanner as a campus pickup verification kiosk. This is a proposed hardware concept, not shipped hardware.
5. **Production scheduling:** move from the 20-minute best-effort trigger to an always-on worker with service-level monitoring when infrastructure permits.
6. **Scale and performance:** measure database query plans, API latency, frontend bundle size, queue throughput, worker concurrency and multi-campus load before optimising.
7. **Food information quality:** validate ingredient, allergen and nutrition sources with restaurant partners; do not infer safety from missing data.
8. **Research validation:** run a larger, well-documented pilot to test meal-plan adoption, repeat ordering, food variety, affordability and truly incremental orders.
9. **Compliance:** complete legal/privacy review for applicable data-protection, consumer, food-information and payment requirements before commercial launch.

## Contributing

Contributions should be made through focused branches and pull requests. Before opening a PR:

1. Keep secrets and real customer data out of commits and test fixtures.
2. Add or update tests for changed domain rules, API contracts and worker behavior.
3. Run the relevant test suite, type-check and production build.
4. Preserve simulation labels for all mock payment/order-provider workflows.
5. Avoid destructive database operations; use additive schema/index changes and reviewed migrations.

Suggested verification before submitting:

```bash
npm test
npm run test:worker
npm run test:api
npm run lint
npm run build
```

## Team

**Team PRIME**  
**Project:** Swiggy MiseMate  
**Challenge:** Food for Thought Challenge 2.0 by Swiggy  
**Institution:** Shri Vishwakarma Skill University (SVSU)

---

*Swiggy and related marks belong to their respective owners. This project is an independent prototype prepared for an innovation challenge; product names and brand references are used only to describe the challenge context.*

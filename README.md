# Swiggy MiseMate

**Plan smarter. Eat better. Spend wisely.**

Swiggy MiseMate is a campus-focused food intelligence platform that brings personalised meal planning, nutrition and food-diversity insights, budget management, scheduled-order workflows, and campus delivery coordination into one connected experience.

> **Food for Thought Challenge 2.0 — Team PRIME**  
> An independent student project concept and prototype built around smarter campus food experiences.

---

## 👥 Project & Team

| Detail | Information |
|---|---|
| 🏆 **Team** | PRIME |
| 🎯 **Challenge** | Food for Thought Challenge 2.0 — Swiggy |
| 🎓 **Institution** | Shri Vishwakarma Skill University (SVSU), Haryana |

## 🔗 Project, Demo & Prototype Links

- 🌐 **Live Application:** [Open Swiggy MiseMate](https://swiggy-misemate.vercel.app/)
- 🎥 **Demo Video:** [Watch the Full Project Demo](https://youtu.be/BbYQ1mkaOg8)
- 💻 **GitHub Repository:** [Explore the Source Code](https://github.com/Gouravjaat07/Swiggy_MiseMate)
- ⚙️ **Backend Health:** [View API Health](https://swiggy-misemate-api.onrender.com/healthz)
- 📱 **App-Based Prototype Materials:** [Explore the App Prototype](https://drive.google.com/drive/folders/1pH3NZZvms7wl4LVAm1mpC9MCmofsY3qN)

## 📚 Research & Campus Documentation

| Resource | Link |
|---|---|
| 📖 **Research Resources** | [Explore Research Documents](https://drive.google.com/drive/folders/10Xl8yrxH5BpJ4KT6ASxo9yNx_g8cZa5l?usp=sharing) |
| 🏫 **Campus Insights** | [View Campus Insights](https://drive.google.com/drive/folders/1uBdXJXGkyr6n8nWods-K4v7yTvcITmGG?usp=drive_link) |
| 🔎 **Campus Observations** | [View Campus Observations](https://drive.google.com/drive/folders/1BLZN_PXWoQ2BqcOq_o566_Xm_Z-XQJEC?usp=drive_link) |
| 🗣️ **Student Interviews** | [Explore Interview Records](https://drive.google.com/drive/folders/181SMppljFZOZYsJDdTwmcMkNe5og0MwY?usp=drive_link) |
| 📊 **Student Survey** | [Explore Survey Data](https://drive.google.com/drive/folders/1fTFhAxtgDhFGwa7Mqwk6lKwcaYhXhziS?usp=sharing) |

---

## 📑 Contents

- [1. Product Overview](#1-product-overview)
- [2. The Problem](#2-the-problem)
- [3. The MiseMate Solution](#3-the-misemate-solution)
- [4. Product Highlights](#4-product-highlights)
- [5. End-to-End User Journey](#5-end-to-end-user-journey)
- [6. High-Level Design (HLD)](#6-high-level-design-hld)
- [7. Low-Level Design (LLD)](#7-low-level-design-lld)
- [8. MCP Integration Architecture](#8-mcp-integration-architecture)
- [9. AI & Intelligence Architecture](#9-ai--intelligence-architecture)
- [10. Technology Stack](#10-technology-stack)
- [11. Backend Modules & API Architecture](#11-backend-modules--api-architecture)
- [12. Database Architecture](#12-database-architecture)
- [13. Auto-Order & Background Processing](#13-auto-order--background-processing)
- [14. Campus Delivery & Pickup Workflow](#14-campus-delivery--pickup-workflow)
- [15. Security, Reliability & Data Integrity](#15-security-reliability--data-integrity)
- [16. Research, Campus Survey & Market Context](#16-research-campus-survey--market-context)
- [17. Impact & Business Value](#17-impact--business-value)
- [18. Execution Roadmap](#18-execution-roadmap)
- [19. Live Deployment Architecture](#19-live-deployment-architecture)
- [20. Getting Started](#20-getting-started)
- [21. Environment Configuration](#21-environment-configuration)
- [22. Useful Commands](#22-useful-commands)
- [23. Repository Structure](#23-repository-structure)
- [24. Future Scope](#24-future-scope)
- [25. References](#25-references)
- [26. Team](#26-team)

---

## 1. Product Overview

Swiggy MiseMate is designed around a simple idea: **students should be able to plan what they eat, understand what they spend, and coordinate how they receive meals—before the next meal rush begins.**

Instead of treating every food order as an isolated decision, MiseMate connects:

1. Student profile, campus, dietary preferences and budget.
2. Restaurant and menu discovery.
3. Weekly or monthly meal-plan creation, editing and approval.
4. Nutrition summaries and food-diversity recommendations.
5. Cart, checkout and order lifecycle management.
6. User-approved Auto-Order settings and scheduled processing.
7. Campus delivery slots, restaurant-based batches and pickup verification.
8. Meal history, streaks, rewards and a personalised dashboard.

The application is deployed as a full-stack web experience with a React frontend, Node.js/Express API, MongoDB Atlas database and scheduled background processing.

### Product vision

Build a connected campus food ecosystem that makes everyday eating more **planned, affordable, diverse, convenient and coordinated**—while keeping the student in control of meal choices and order approval.

### Core value proposition

| For | Value delivered |
|---|---|
| 🎓 Students | Personalised meal schedules, budget visibility, food variety and simpler ordering. |
| 🏫 Colleges & hostels | Better visibility into campus demand, delivery windows and pickup coordination. |
| 🍽️ Restaurant partners | More predictable scheduled demand and coordinated campus orders. |
| 🛵 Delivery partners | Better-organised campus handovers and designated pickup locations. |
| 📈 Food-delivery ecosystem | A recurring meal-planning layer that can support engagement and repeat usage. |

---

## 2. The Problem

Campus food decisions are often made one meal at a time. This creates five connected challenges:

### 2.1 Fixed or repetitive food choices

Mess menus and nearby food options may not match every student's preferences, dietary needs or desire for variety.

### 2.2 Unplanned food spending

Frequent individual orders can make it difficult to understand daily and weekly spending or stay within a student budget.

### 2.3 Limited nutrition visibility

Students may not have an easy way to review repeated dishes, food-group diversity or the nutrition information available across their meals.

### 2.4 Fragmented ordering and delivery

Separate orders, different restaurants and scattered campus pickup points can make peak-hour fulfilment harder to coordinate.

### 2.5 Dietary preferences and restrictions

Food choices should account for preferences such as vegetarian or vegan diets, disliked ingredients and declared allergies before a student approves a meal.

---

## 3. The MiseMate Solution

MiseMate connects planning, food intelligence and campus fulfilment in one workflow.

```mermaid
flowchart TD
    A[Student Profile & Campus] --> B[Food Preferences, Diet & Budget]
    B --> C[Restaurant and Menu Discovery]
    C --> D[Meal Planning Engine]
    D --> E[Nutrition & Budget Validation]
    E --> F{Student Approval}
    F -- Edit --> D
    F -- Approve --> G[Approved Meal Schedule]
    G --> H[Auto-Order Settings]
    H --> I[Scheduled Order Processing]
    I --> J[Order & Payment Workflow]
    J --> K[Campus Slots and Batch Coordination]
    K --> L[Pickup / Fulfilment]
    L --> M[Meal History, Insights & Rewards]
    M --> D
```

### Solution pillars

- **Plan first:** prepare a weekly or monthly meal schedule around preferences, timings and budget.
- **Choose intelligently:** use menu data and policy checks to support diet compatibility, food diversity and budget-aware choices.
- **Approve before automation:** the student reviews and approves the schedule before Auto-Order workflows are enabled.
- **Coordinate campus fulfilment:** group eligible orders by campus slot and restaurant, with a suitable fulfilment path.
- **Learn from meal history:** use logged meals and nutrition information to surface food-diversity insights and relevant alternatives.

---

## 4. Product Highlights

### 4.1 Personalised Meal Planning

- Weekly and monthly planning periods.
- Generate a draft schedule or start with a blank plan.
- Select, replace, skip, restore and edit meals.
- Configure meal types and planned times.
- Copy a day's choices to another day.
- Validate draft plans before approval.
- Maintain plan versions and support pause/resume workflows.

The planning engine evaluates menu availability, meal type, dietary compatibility, declared allergens, disliked ingredients, excluded cuisines, price limits, repeat frequency and overall budget constraints.

### 4.2 Smart Budget Management

- Meal-level, daily, weekly and monthly budget limits.
- Price calculations in integer paise to avoid floating-point currency errors.
- Budget-aware menu selection and plan validation.
- Planned spending summaries and dashboard visibility.
- Budget checks before approving a meal plan.

### 4.3 Nutrition & Food-Diversity Intelligence

The nutrition module analyses available meal records and food metadata to calculate:

- Food-group diversity.
- Dish repeat rate and frequently selected dishes.
- Restaurant concentration.
- Cuisine diversity using normalised entropy.
- Fried-food share.
- Nutrition macro-data coverage.
- Average energy, protein, carbohydrate and fat values when source coverage is sufficient.

Recommendations use deterministic food and nutrition rules to suggest alternatives when the available records support a useful comparison. Missing nutrition values are represented as missing rather than treated as measured facts.

> Nutrition and allergen information is intended for food-awareness and planning support. It is not a substitute for medical advice or restaurant confirmation of ingredients and cross-contact risks.

### 4.4 Restaurant, Menu, Cart & Checkout

- Browse campus restaurant catalogue and menu items.
- View menu availability, pricing and food metadata.
- Add items to the cart and update quantities.
- Support direct and grouped checkout workflows.
- Persist order records and order events.
- View order details, timeline and supported cancellation/recovery actions.

### 4.5 User-Approved Auto-Order

- Configure and enable/disable Auto-Order preferences.
- Create scheduled jobs for eligible planned meals.
- Process due work through a separate worker runtime.
- Apply order eligibility, plan and menu checks before creating a simulated order.
- Use durable job state, leases, retry handling and reconciliation workflows.

### 4.6 Campus Slots & Grouped Delivery

- Browse active campus delivery slots.
- Join or leave a slot subject to its cutoff and eligibility rules.
- Group orders by slot and restaurant.
- Track campus batch state and membership.
- Generate secure pickup codes and verify eligible pickups.
- Support individual delivery options where configured.

### 4.7 Streaks, Rewards & Engagement

- Meal events and streak progression.
- Streak pauses and protected event handling.
- Reward eligibility and claim records.
- Coupon catalogue and redemption workflows.
- Dashboard summaries for upcoming meals, spending and engagement.

### 4.8 Accounts, Preferences & Multilingual Experience

- Student registration, login, logout and session management.
- Profile, campus and food-preference management.
- Consent and privacy-notice records.
- Built-in UI languages: English, Hindi, Hinglish, Marathi, Punjabi, Bengali and Tamil.
- Optional custom-language translation through a server-side OpenAI Responses API integration using the configured `gpt-6-luna` model.

### 4.9 Admin & Operations

- Admin-protected operational views.
- Campus catalogue and pickup-point management.
- Restaurant/menu catalogue operations.
- Delivery-slot and batch management.
- Order, simulated payment/refund and support-ticket operations.
- Audit history for administrative actions.

---

## 5. End-to-End User Journey

### 5.1 Student journey

1. **Register / Sign in** — create a student account and start a session.
2. **Set up profile** — add display name, campus and relevant profile information.
3. **Set food preferences** — choose diet type, cuisine preferences, disliked ingredients, declared allergens, meal times and budget.
4. **Discover food** — browse the available campus restaurants and menu catalogue.
5. **Create a meal plan** — generate a weekly/monthly draft or start from a blank schedule.
6. **Review & validate** — check meal availability, dietary compatibility, allergen metadata, price limits, repeat rules and budget totals.
7. **Approve the plan** — save the approved plan version.
8. **Configure Auto-Order** — choose whether eligible approved meals should enter the scheduled-order workflow.
9. **Checkout / Order** — use cart, direct checkout or grouped checkout.
10. **Campus fulfilment** — join an eligible delivery slot and follow the batch/pickup workflow.
11. **Review progress** — view meal history, nutrition summaries, streaks and rewards.
12. **Plan again** — use updated preferences and meal history to improve the next planning cycle.

### 5.2 User journey sequence

```mermaid
sequenceDiagram
    autonumber
    actor Student
    participant UI as MiseMate Web App
    participant API as Express REST API
    participant Policy as Planning & Validation Services
    participant DB as MongoDB Atlas
    participant Worker as Scheduled Worker

    Student->>UI: Register / Sign in
    UI->>API: Auth request
    API->>DB: Create or validate account/session
    DB-->>API: User, profile and session
    API-->>UI: Authenticated session

    Student->>UI: Save preferences and budget
    UI->>API: Update profile/preferences
    API->>DB: Persist profile and preferences
    DB-->>API: Saved data
    API-->>UI: Updated profile

    Student->>UI: Generate meal-plan draft
    UI->>API: POST /meal-plans/generate
    API->>Policy: Generate candidates and validate rules
    Policy->>DB: Read menu, preference and budget data
    DB-->>Policy: Candidate records
    Policy-->>API: Draft plan and validation summary
    API->>DB: Persist draft/version
    API-->>UI: Draft plan

    Student->>UI: Review and approve
    UI->>API: POST /meal-plans/:id/approve
    API->>Policy: Revalidate approved draft
    Policy->>DB: Commit plan state and outbox event
    DB-->>API: Approved plan
    API-->>UI: Approval result

    opt Auto-Order enabled
        Worker->>DB: Claim due scheduled job with lease
        Worker->>DB: Run eligible order workflow
        Worker->>DB: Persist order/payment simulation and events
    end

    Student->>UI: View order and pickup status
    UI->>API: Read order / delivery status
    API->>DB: Fetch owned order and batch details
    DB-->>API: Order and fulfilment records
    API-->>UI: Status and timeline
```

---

## 6. High-Level Design (HLD)

### 6.1 System context

The application uses a web-client + API + database + worker architecture:

- **Frontend:** React application delivered through Vercel.
- **Backend:** Node.js 22 and Express REST API hosted on Render.
- **Database:** MongoDB Atlas with Mongoose models and indexes.
- **Background processing:** a separate Node worker runtime that processes durable jobs and outbox events.
- **External capabilities:** OpenStreetMap/OSRM for map presentation and best-effort route information; OpenAI for custom-language translation.
- **Automation:** GitHub Actions triggers a protected, bounded worker batch for the current low-volume deployment configuration.

### 6.2 HLD component diagram

```mermaid
flowchart TB
    subgraph Client[Client Layer]
        STUDENT[Student]
        ADMIN[Admin]
        WEB[React 19 + TypeScript + Vite]
        MAP[Leaflet Map UI]
    end

    subgraph Hosting[Hosting Layer]
        VERCEL[Vercel Frontend]
        RENDER[Render Node Web Service]
    end

    subgraph Backend[Application Layer]
        EXPRESS[Express REST API]
        SECURITY[Helmet / Request ID / Cookie Parser]
        AUTH[Session Auth / CSRF / Origin Checks]
        VALIDATE[Zod Validation]
        SERVICES[Domain Services]
        TRANSLATE[OpenAI Translation Service]
    end

    subgraph Persistence[Persistence Layer]
        MONGO[(MongoDB Atlas)]
        OUTBOX[(Outbox Events)]
        JOBS[(Scheduled Jobs)]
    end

    subgraph Async[Async Processing Layer]
        ACTIONS[GitHub Actions Scheduler]
        WORKER[Worker Runtime]
        HANDLERS[Order / Payment / Batch / Notification Handlers]
    end

    subgraph External[External Services]
        OSM[OpenStreetMap Tiles]
        OSRM[OSRM Routing]
        OPENAI[OpenAI Responses API]
    end

    STUDENT --> WEB
    ADMIN --> WEB
    WEB --> VERCEL
    VERCEL --> RENDER
    WEB --> MAP
    MAP --> OSM
    MAP --> OSRM
    RENDER --> EXPRESS
    EXPRESS --> SECURITY --> AUTH --> VALIDATE --> SERVICES
    SERVICES --> MONGO
    SERVICES --> OUTBOX
    SERVICES --> JOBS
    EXPRESS --> TRANSLATE --> OPENAI
    ACTIONS -->|Protected HTTPS trigger| EXPRESS
    WORKER --> JOBS
    WORKER --> OUTBOX
    WORKER --> HANDLERS
    HANDLERS --> MONGO
```

### 6.3 Request lifecycle

1. The browser calls the versioned API through the Vercel rewrite.
2. Express assigns a request ID and applies HTTP security middleware.
3. Protected routes validate the session, origin and CSRF token as required.
4. Zod validates request parameters, query strings and payloads.
5. Route handlers call the appropriate domain service.
6. Services apply business rules and read/write through Mongoose models.
7. Operations requiring coordinated asynchronous work persist outbox/job records.
8. The API returns a structured response with the request ID and relevant result.

### 6.4 Deployment boundary

The frontend and API have separate deployment responsibilities. The Vercel app serves the Vite build and forwards `/api/v1/*` requests to the Render API. Render owns the Express server and database connection. Persistent scheduled work is handled by the worker runtime—not by a frontend timer.

---

## 7. Low-Level Design (LLD)

### 7.1 Backend module pattern

Each business capability is separated by domain. Route handlers validate and authorise requests, services implement use cases, models represent persisted records, and shared utilities handle transactions, idempotency, audit and event delivery.

```mermaid
flowchart LR
    ROUTE[HTTP Route] --> MIDDLEWARE[Auth / CSRF / Validation]
    MIDDLEWARE --> SERVICE[Domain Service]
    SERVICE --> POLICY[Domain Policy / State Machine]
    SERVICE --> REPO[Mongoose Models / Queries]
    REPO --> DB[(MongoDB)]
    SERVICE --> OUTBOX[Transactional Outbox]
    OUTBOX --> WORKER[Worker Handler]
```

### 7.2 Meal-plan generation and approval

```mermaid
flowchart TD
    A[Generate Plan Request] --> B[Load Student Preferences]
    B --> C[Load Eligible Menu Items]
    C --> D[Filter by Meal Type & Availability]
    D --> E[Diet Compatibility]
    E --> F[Allergen Metadata Check]
    F --> G[Disliked Ingredient & Cuisine Rules]
    G --> H[Per-Meal Price Cap]
    H --> I[Score Variety, Repetition & Nutrition Metadata]
    I --> J[Build Draft Schedule]
    J --> K[Validate Daily / Weekly / Monthly Budget]
    K --> L{No hard violations?}
    L -- No --> M[Return Violations for Student Edits]
    L -- Yes --> N[Student Reviews Draft]
    N --> O[Approve Specific Version]
    O --> P[Persist Approved Version]
```

Key design rules:

- The plan engine is deterministic and policy-driven.
- Student preferences and budget limits are inputs to candidate selection and validation.
- Declared allergies are checked against catalogue allergen metadata; unknown allergen information is handled conservatively for users who have declared allergies.
- Plans are validated again at approval time.
- Meal-plan versioning supports controlled updates and concurrency checks.
- A generated draft is not equivalent to an approved order.

### 7.3 Order lifecycle

The order module supports direct and plan-based order creation, grouped checkout, order history, order timelines, cancellation and simulated reconciliation.

```mermaid
stateDiagram-v2
    [*] --> CREATED
    CREATED --> VALIDATING
    VALIDATING --> PAYMENT_PENDING
    VALIDATING --> VALIDATION_FAILED
    VALIDATING --> ITEM_UNAVAILABLE
    VALIDATING --> RESTAURANT_UNAVAILABLE
    PAYMENT_PENDING --> CONFIRMED
    PAYMENT_PENDING --> PAYMENT_FAILED
    PAYMENT_PENDING --> SUBMISSION_UNKNOWN
    SUBMISSION_UNKNOWN --> CONFIRMED: Reconciliation result
    SUBMISSION_UNKNOWN --> PAYMENT_FAILED: Reconciliation result
    CONFIRMED --> PREPARING
    CONFIRMED --> CANCEL_REQUESTED
    CANCEL_REQUESTED --> CANCELLED
    CANCEL_REQUESTED --> PREPARING
    PREPARING --> READY
    READY --> PICKED_UP
    PICKED_UP --> DELIVERED
    CREATED --> CANCELLED
    DELIVERED --> [*]
    CANCELLED --> [*]
    VALIDATION_FAILED --> [*]
    ITEM_UNAVAILABLE --> [*]
    RESTAURANT_UNAVAILABLE --> [*]
    PAYMENT_FAILED --> [*]
```

The application uses explicit `simulated` disclosures for payment/order outcomes. The state model provides an orderly structure for future live provider adapters.

### 7.4 Payment workflow

The payment module stores demo payment methods, mock mandates, mock payments and mock refunds. `MockPaymentProvider` returns controlled `SUCCESS`, `FAILURE` or `PENDING` outcomes for testing order and recovery paths. All such operations are clearly marked as simulated; no live payment gateway is connected to the demo.

### 7.5 Nutrition calculation flow

```mermaid
flowchart TD
    A[Meal History] --> B[Resolve Menu & Meal Snapshots]
    B --> C[Read Available Nutrition Facts]
    C --> D[Compute Repeat Rate]
    C --> E[Compute Cuisine Entropy]
    C --> F[Compute Food-Group Diversity]
    C --> G[Compute Fried Share & Macro Coverage]
    D --> H[Rule-Based Recommendation Engine]
    E --> H
    F --> H
    G --> H
    H --> I[Alternative Meal Suggestions]
    I --> J[Student Reviews Recommendation]
```

---

## 8. MCP Integration Architecture

MiseMate's product architecture includes an **MCP (Model Context Protocol) integration boundary** for connecting the meal-planning experience to approved food-platform capabilities. MCP provides a standard way for an AI host/client to discover tools and invoke structured operations exposed by an MCP server.

### 8.1 MCP components

| Component | Responsibility |
|---|---|
| **MiseMate Host / Orchestrator** | Receives the user's request and coordinates the meal-planning workflow. |
| **MCP Client** | Connects to an approved MCP server, initialises the session and discovers available tools. |
| **Food MCP Server** | Exposes food-platform capabilities as structured tools and returns structured results. |
| **Policy & Validation Layer** | Checks diet, allergies, budget, availability, campus eligibility and user permissions. |
| **Student Approval Layer** | Requires explicit student confirmation before a write action such as order placement. |
| **MiseMate Order Service** | Persists the request, applies idempotency and coordinates the order lifecycle. |

### 8.2 End-to-end MCP workflow

```mermaid
sequenceDiagram
    autonumber
    actor Student
    participant App as MiseMate App
    participant API as MiseMate API
    participant Host as AI Host / Orchestrator
    participant Client as MCP Client
    participant MCP as Food MCP Server
    participant Policy as MiseMate Policy Engine
    participant DB as MongoDB

    Student->>App: Request meals for budget, diet and time
    App->>API: Submit meal discovery request
    API->>DB: Load profile, preferences and campus
    DB-->>API: Student context
    API->>Host: Structured request + permitted context
    Host->>Client: Initialise MCP connection
    Client->>MCP: initialize
    MCP-->>Client: Server capabilities
    Client->>MCP: tools/list
    MCP-->>Client: Available food tools and schemas

    Host->>Client: Call restaurant/menu discovery tool
    Client->>MCP: tools/call(search / menu / availability)
    MCP-->>Client: Structured restaurant, menu and availability data
    Client-->>Host: Normalised tool result
    Host->>Policy: Candidate meals + student constraints
    Policy->>Policy: Diet, allergens, budget, timing and campus checks
    Policy-->>Host: Eligible options + explanation
    Host-->>API: Meal recommendations / draft schedule
    API->>DB: Persist draft and trace metadata
    API-->>App: Present choices for review

    Student->>App: Confirm selected meal / schedule
    App->>API: Explicit approval
    API->>Policy: Final validation
    Policy-->>API: Approved request
    API->>DB: Store idempotency key and order intent
    API->>Client: Request approved order action
    Client->>MCP: tools/call(create_order)
    MCP-->>Client: Provider order response
    Client-->>API: Structured order result
    API->>DB: Persist order and event
    API-->>App: Order status and reference
```

### 8.3 MCP tool catalogue — adapter contract

The following are **MiseMate-side example tool capabilities**. The MCP client maps them to the exact tool names and input schemas published by the authorised provider server.

| Capability | Example purpose | Access class |
|---|---|---|
| `search_restaurants` | Find restaurants for a campus/address and meal period. | Read |
| `get_menu` | Retrieve menu items, descriptions, price and dietary metadata. | Read |
| `check_availability` | Check item/restaurant availability for a requested time. | Read |
| `get_delivery_options` | Retrieve supported delivery or pickup options. | Read |
| `create_order` | Submit a student-approved order. | Write — confirmation required |
| `get_order_status` | Retrieve current order status and timeline. | Read |
| `cancel_order` | Request cancellation where allowed. | Write — confirmation and policy checks required |

### 8.4 MCP safety and transaction rules

- Discover tools and schemas from the MCP server; do not assume tool names or parameters.
- Treat tool responses as external data and validate them before use.
- Keep user identity, session and campus scope on the trusted backend; never accept identity claims from an LLM tool argument.
- Apply deterministic diet, allergen, budget, availability and serviceability checks after retrieval.
- Use read-only tools during discovery and planning.
- Require explicit student confirmation before calling write tools.
- Attach a stable idempotency key to order-creation requests where the provider supports it.
- Persist the request, provider result and order event for traceability.
- Never allow model output alone to authorise a payment or create an order.

---

## 9. AI & Intelligence Architecture

MiseMate separates deterministic business rules from optional AI orchestration.

### 9.1 Current intelligence layer

- **Meal Planning Engine:** deterministic candidate filtering, scoring and plan validation.
- **Nutrition Engine:** deterministic nutrition summaries, food-diversity metrics and rule-based recommendations.
- **Translation Service:** server-side OpenAI Responses API integration for custom-language translation, with structured-output validation and bounded requests.
- **Policy Engine:** hard checks for diet compatibility, declared allergen metadata, budget, item availability and plan rules.

### 9.2 Agent-oriented target architecture

The broader product design can organise advanced intelligence into specialised roles:

| Agent role | Responsibility |
|---|---|
| **Meal Planning Agent** | Proposes meal schedules from profile, preferences, budget and timings. |
| **Nutrition Agent** | Evaluates food diversity and available nutrition facts. |
| **Food Discovery Agent** | Searches approved restaurant/menu tools through an MCP client. |
| **Preference Agent** | Converts student feedback into structured preference updates for approval. |
| **Schedule Agent** | Prepares due-order actions and highlights changes requiring student approval. |
| **Reward Agent** | Summarises streak milestones and reward eligibility. |

### 9.3 Agent workflow with policy gates

```mermaid
flowchart TD
    INPUT[Student Intent & Profile] --> ORCH[Orchestrator]
    ORCH --> PREF[Preference Context]
    ORCH --> PLAN[Meal Planning Agent]
    ORCH --> FOOD[Food Discovery Agent]
    ORCH --> NUTRI[Nutrition Agent]
    PREF --> POLICY[Deterministic Policy Engine]
    PLAN --> POLICY
    FOOD --> POLICY
    NUTRI --> POLICY
    POLICY --> RESULT[Validated Meal Options]
    RESULT --> HUMAN[Student Review & Approval]
    HUMAN -->|Approve| ACTION[Order / Schedule Service]
    HUMAN -->|Edit| ORCH
    ACTION --> EVENT[Persisted Events & Worker]
    EVENT --> REWARD[Streak / Reward Insights]
```

LangGraph.js can be used as an orchestration framework for this target multi-agent workflow. Model-generated suggestions remain proposals: trusted server-side policy checks and student approval govern all order-related actions.

---

## 10. Technology Stack

### 10.1 Deployed application stack

| Layer | Technology | Usage |
|---|---|---|
| Frontend | React 19, TypeScript | Student and admin experience |
| Build tooling | Vite 8 | Development server and production build |
| Styling | Tailwind CSS 4, CSS tokens | Responsive styling and design system |
| UI icons | Lucide React | Consistent interface icons |
| Motion | Motion | UI animation primitives |
| Backend runtime | Node.js 22 | JavaScript runtime |
| REST framework | Express 4 | Versioned API and middleware |
| Validation | Zod | Request and configuration validation |
| Authentication | Argon2, secure cookie sessions | Password hashing and session protection |
| Database | MongoDB Atlas | Persistent application data |
| ODM | Mongoose 9 | Models, queries and indexes |
| Logging | Pino | Structured application logging |
| HTTP security | Helmet, cookie-parser | Security headers and cookie parsing |
| Maps | Leaflet, OpenStreetMap | Campus and delivery map UI |
| Routing | OSRM | Best-effort route information |
| Translation | OpenAI SDK, `gpt-6-luna` | Server-side custom-language translation |
| Background jobs | MongoDB scheduled jobs, leases and outbox | Durable scheduled workflows |
| Testing | Node test runner, tsx, Supertest, Playwright | Unit, API, integration and browser tests |
| Frontend hosting | Vercel | Web application deployment |
| Backend hosting | Render | Node API deployment |
| Database hosting | MongoDB Atlas | Production database |
| CI/CD automation | GitHub Actions | CI and scheduled worker trigger |

### 10.2 Extended integration ecosystem

The challenge technical-approach blueprint also defines the following technologies as the target ecosystem for deeper integrations and future scale:

| Area | Technology | Planned role |
|---|---|---|
| Mobile app | React Native | Native student experience |
| Alternative API framework | Fastify | Framework option for a separately evaluated service boundary |
| Queue infrastructure | Redis + BullMQ | High-throughput distributed queue when workload requires it |
| Agent orchestration | LangGraph.js | Stateful multi-agent planning workflows |
| Food-platform tools | Swiggy Food MCP | Structured restaurant, menu, availability and order tools through an authorised server |
| Retrieval | RAG + vector search | Grounded retrieval over nutrition and food knowledge |
| Model layer | LLMs | Natural-language meal assistance and explanation |
| External services | Nutrition datasets, Maps APIs, payment APIs | Enriched food information and approved provider integrations |

The deployed API is Express-based, the active worker uses MongoDB-backed leases/outbox, and payment outcomes use a mock provider. The extended stack is the next integration and scale-out layer described by the product architecture.

---

## 11. Backend Modules & API Architecture

All business APIs are grouped under `/api/v1`.

| Module | Route family | Main responsibility |
|---|---|---|
| Authentication | `/auth` | Registration, login, logout and session lifecycle |
| Users | `/users` | Student profile and preferences |
| Catalogue | `/campuses`, `/restaurants`, `/menu-items` | Campus, restaurant and menu discovery |
| Admin catalogue | `/admin` | Catalogue and pickup-point administration |
| Dashboard | `/dashboard` | Student dashboard summary |
| Meal plans | `/meal-plans` | Generate, draft, edit, validate, approve, version, pause and resume plans |
| Budget | `/budget` | Budget preferences and limits |
| Nutrition | `/nutrition` | Nutrition records, metrics and recommendations |
| Cart | `/cart` | Cart data and line-item updates |
| Orders | `/orders` | Direct/group orders, timelines, cancellation and simulated reconciliation |
| Payments | `/payments` | Demo methods, mandates, payments, resolution and simulated refunds |
| Auto-Order | `/auto-order` | Auto-Order settings |
| Delivery | `/campus-slots`, `/batches` | Slot membership, batch state and pickup verification |
| Rewards | `/streaks`, `/rewards` | Streaks, coupons and reward claims |
| Notifications | `/notifications` | In-app notification records |
| Support | `/support-tickets` | Support-ticket workflows |

### Operational endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/healthz` | Process liveness |
| `GET` | `/readyz` | Readiness including MongoDB connection state |
| `POST` | `/internal/worker/run` | Authenticated, bounded scheduled worker cycle |

### Example API lifecycle

```text
Browser
  └── /api/v1/meal-plans/generate
        ├── Session authentication
        ├── Origin + CSRF checks
        ├── Zod request validation
        ├── Plan service
        │     ├── Load profile/preferences/budget
        │     ├── Load eligible menu catalogue
        │     ├── Run deterministic planning engine
        │     └── Save draft and plan version
        └── Structured API response
```

---

## 12. Database Architecture

MongoDB Atlas is the durable data store. Mongoose models are registered centrally and indexes are created through `npm run db:indexes`.

### 12.1 Main data domains

| Domain | Collections / models |
|---|---|
| Identity | `users`, `sessions`, `studentProfiles`, `consents` |
| Preferences | `userPreferences`, `userBudgets` |
| Campus catalogue | `campuses`, `pickupPoints`, `restaurants`, `menuItems` |
| Meal planning | `mealPlans`, `mealPlanVersions`, `plannedMeals` |
| Nutrition | `nutritionRecords`, `nutritionRecommendations` |
| Language | `languagePacks` |
| Cart & commerce | `carts`, `orders`, `orderEvents` |
| Payment simulation | `paymentMethods`, `mockMandates`, `mockPayments`, `mockRefunds` |
| Campus delivery | `deliverySlots`, `campusBatches`, `batchMemberships`, `pickupVerifications` |
| Automation | `autoOrderSettings`, `scheduledJobs`, `outboxEvents` |
| Engagement | `mealEvents`, `streaks`, `streakPauses`, `coupons`, `rewardClaims` |
| User communication | `notifications`, `supportTickets` |
| Reliability & governance | `auditLogs`, `idempotencyKeys` |

### 12.2 Production catalogue

The production catalogue was seeded and then checked with the read-only catalogue verification script.

| Seeded production data | Count |
|---|---:|
| Campus | 1 |
| Pickup points | 3 |
| Restaurants | 18 |
| Menu items | 90 |
| Rolling delivery slots | 14 |
| Coupons | 3 |

Production database: `swiggy_misemate_prod`.

The seed script uses stable keys and idempotent upserts. Re-running it refreshes the seeded catalogue without dropping user/order collections.

---

## 13. Auto-Order & Background Processing

Scheduled work is persisted in MongoDB and executed through a reusable worker runtime.

### 13.1 Processing architecture

```mermaid
flowchart TD
    A[Approved Plan / Scheduled Intent] --> B[Create Scheduled Job]
    B --> C[(MongoDB scheduledJobs)]
    D[(MongoDB outboxEvents)] --> E[Outbox Worker]
    C --> F[Worker Claims Due Job]
    F --> G[Lease Ownership & Expiry]
    G --> H[Registered Job Handler]
    H --> I[Validate User / Plan / Menu / Timing]
    I --> J[Create Simulated Order Workflow]
    J --> K[Persist Result & Order Events]
    K --> L{Success?}
    L -- Yes --> M[Complete Job]
    L -- Retryable Failure --> N[Retry Policy / Next Attempt]
    L -- Max Attempts --> O[Dead-Letter / Admin Review]
```

### 13.2 Reliability mechanisms

- Durable job intent is stored in MongoDB.
- Worker claims use bounded leases and ownership checks.
- Expired processing leases can be recovered after an interrupted run.
- Retry policies distinguish retryable and non-retryable failures.
- Outbox events use registered handlers and idempotent processing patterns.
- Worker cycles are bounded and overlapping cycles are prevented within a process.

### 13.3 Current scheduled-worker deployment

The current low-volume deployment uses a protected GitHub Actions workflow that calls `POST /internal/worker/run` approximately every 20 minutes.

- The Render web service keeps `WORKER_ENABLED=false` so it does not start a continuous worker loop.
- `WORKER_TRIGGER_SECRET` is stored in Render and GitHub Actions secrets.
- GitHub Actions holds the trigger secret only; the MongoDB URI remains on Render.
- The endpoint runs a bounded worker cycle using the same handlers, leases and retry logic.
- A paid always-on worker is the scale-up deployment option for tighter scheduling requirements.

---

## 14. Campus Delivery & Pickup Workflow

```mermaid
flowchart TD
    A[Student Selects Campus Slot] --> B[Check Campus & Slot Eligibility]
    B --> C[Check Cutoff Time and Capacity]
    C --> D[Join Slot / Associate Order]
    D --> E[Create or Reuse Restaurant Batch]
    E --> F[Batch Membership]
    F --> G[Batch Close Job]
    G --> H[Admin / Fulfilment State Transitions]
    H --> I[Generate Secure Pickup Code]
    I --> J[Student Reaches Pickup Point]
    J --> K[Verify Code and Order Ownership]
    K --> L[Complete Pickup Workflow]
```

The delivery service includes:

- Campus and slot eligibility checks.
- Slot join cutoff and capacity validation.
- Restaurant-specific batch creation and membership.
- Time-zone-aware slot cutoff handling.
- Batch transition rules.
- Cryptographically random pickup codes.
- Hashed code storage and constant-time verification.
- Verification attempt limits and code expiry.

---

## 15. Security, Reliability & Data Integrity

MiseMate uses layered backend controls to protect student accounts and application workflows.

### Authentication & access

- Argon2 password hashing.
- Server-side session records and hashed session tokens.
- Secure, HttpOnly cookies in production.
- Session expiry and revocation support.
- Role-based access control for admin routes.

### Request protection

- Helmet security headers.
- Disabled `X-Powered-By` header.
- Request IDs for traceability.
- Zod validation for API inputs.
- Origin and CSRF checks on protected state-changing requests.
- Bounded JSON request body size.
- No secret values exposed through frontend `VITE_*` variables.

### Transaction & replay safety

- MongoDB transactions for coordinated multi-document operations where required.
- Idempotency keys for supported order and refund operations.
- Outbox records for event-driven processing.
- Worker leases and ownership checks for scheduled work.
- Audit logs for important operational actions.

### Data integrity

- Currency amounts represented in paise.
- Menu, plan, order and delivery state transitions are validated at service boundaries.
- Pickup verification uses secure random codes, hashed persistence and timing-safe comparison.
- Production catalogue seed uses an explicit target and confirmation guard.

### Secret management

Configure `MONGODB_URI`, `SESSION_SECRET`, `OPENAI_API_KEY` and `WORKER_TRIGGER_SECRET` only in local environment files or the hosting provider's secret manager. Never commit `.env` or share production secrets.

---

## 16. Research, Campus Survey & Market Context

MiseMate's product direction combines **Team PRIME's campus research** with published higher-education, nutrition, restaurant and food-delivery market research.

### 16.1 Team PRIME campus research

The team visited **one campus mess and two canteens**, conducted campus observations and student interviews, and surveyed **232 respondents**, including **159 hostel students**.

| Campus insight | Reported result |
|---|---:|
| Students sensitive to additional food charges | **71%** |
| Students lacking a consistent meal-planning routine | **86%** |
| Students supporting AI-assisted meal optimisation | **67%** |
| Hostel students rating mess food 1 or 2 out of 5 | **67 of 159 (42.1%)** |

These observations informed the focus on budget-first planning, meal variety, personal choice and campus delivery coordination.

### 16.2 Higher-education opportunity

The Ministry of Education's AISHE series shows the expansion of India's higher-education ecosystem:

| Academic year | Registered higher-education institutions | Student enrolment |
|---|---:|---:|
| 2021–22 | 58,643 | 4.33 crore |
| 2022–23 (provisional) | 60,380 | 4.46 crore |
| 2023–24 | 64,756 | 4.50 crore |

In 2023–24, **59,533** of the 64,756 registered institutions participated in the survey. This establishes the scale of India's higher-education ecosystem. MiseMate's practical initial market is campus-by-campus adoption, not every enrolled student at once.

### 16.3 Food-delivery market growth

The Investec market estimate reported in 2026 describes India's online food-delivery market as:

| Financial year | Market estimate |
|---|---:|
| FY20 | ₹0.27 trillion |
| FY25 | ₹0.79 trillion |
| FY30 | ₹1.7–2.2 trillion (projection) |

The FY25-to-FY30 projection represents an estimated **17–23% CAGR**. These figures describe the overall online food-delivery market, not MiseMate revenue.

### 16.4 Restaurant ecosystem

The National Council of Applied Economic Research (NCAER) conducted an in-person survey of **640 restaurants across 28 cities**, spanning Tier 1, Tier 2 and Tier 3 cities and regions of India. This research provides context for understanding restaurant participation and the food-delivery platform ecosystem.

### 16.5 Nutrition and food diversity

The ICMR–National Institute of Nutrition's *Dietary Guidelines for Indians 2024* classifies food into ten groups and recommends consuming adequate quantities from **at least 5–7 food groups daily**. Its guidance supports MiseMate's focus on meal variety and food-group diversity.

### 16.6 Student food-security research

A 2025 study across five higher-education institutions in rural Tiruvallur district, Tamil Nadu, included **940 students** and reported **34.1% food insecurity** among the participants. This independent study reinforces the importance of affordability and student-focused food planning.

### 16.7 Outside-food consumption research

A Pune study of **110 university students** reported that **42.1%** ate outside food two to three times per week. This provides additional context for planning and food-choice support among university students.

### 16.8 Food-delivery platform context — Q2 FY27

For the quarter ended **30 September 2026**, the Q2 FY27 reporting material includes the following segment metrics:

| Metric | Swiggy Food Delivery | Zomato / Eternal Food Delivery |
|---|---:|---:|
| Average monthly transacting users/customers | 19.8 million | 28 million |
| Food-delivery value metric | ₹10,054 crore GOV | ₹11,445 crore NOV |
| Adjusted EBITDA | ₹341 crore (3.4% of GOV) | ₹627 crore (5.5% of NOV) |

Swiggy's reported Food Delivery GOV grew **17.7% year-on-year** and average monthly transacting users grew **15.2% year-on-year**. Eternal's reported Food Delivery NOV grew **21% year-on-year**.

**Metric note:** GOV (Gross Order Value) and NOV (Net Order Value) are different company-reported measures and should not be interpreted as identical bases. Monthly transacting user/customer metrics are also segment-specific; platform-wide figures that include quick commerce are not interchangeable with food-delivery-only metrics.

---

## 17. Impact & Business Value

### For students

- More control over food choices and meal timings.
- Better visibility into planned meal spending.
- Easier access to meal variety and nutrition summaries.
- Fewer repetitive, last-minute food decisions.
- One connected view of plans, orders, food history and rewards.

### For colleges and hostels

- Campus-level meal and slot coordination.
- Configurable pickup points and delivery windows.
- A foundation for campus food analytics and demand planning.
- A path to digital coordination between students and participating food providers.

### For restaurant partners

- Better visibility into scheduled campus demand.
- Opportunities to plan preparation around delivery windows.
- Potential reduction in fragmented order handovers.
- A future integration path for catalogue and availability synchronisation.

### For delivery partners

- Structured campus pickup and handover points.
- Potential grouping of orders around common campus windows.
- Better coordination between restaurant batches and student pickup.

### For the food-delivery ecosystem

MiseMate introduces a recurring planning layer across meal discovery, budget management, nutrition awareness and campus fulfilment. A campus pilot can measure plan adoption, repeat usage, incremental orders, fulfilment efficiency and student satisfaction.

---

## 18. Execution Roadmap

| Phase | Scope | Status |
|---|---|---|
| **Phase 1 — Research & System Design** | Problem research, campus observations, student interviews and survey; requirement analysis; user journeys; HLD/LLD; database and UI/UX design; technology selection. | ✅ **Completed** |
| **Phase 2 — Full-Stack Development & Deployment** | React frontend; Express REST API; authentication and preferences; MongoDB Atlas; meal planning, nutrition, budget, catalogue, cart, orders, payment simulation, campus slots, rewards, admin operations, worker processing, production catalogue and cloud deployment. | ✅ **Completed** |
| **Phase 3 — Optimisation, Integrations & Scale** | API and database optimisation; load testing; observability; authorised Swiggy/Food MCP integration; live restaurant and payment partners; LangGraph/RAG; ML-based personalisation and demand prediction; mobile app and hardware-assisted pickup. | 🚀 **Upcoming** |

### Phase 3 focus areas

**Performance & reliability**
- Optimise high-traffic API queries and compound indexes.
- Improve frontend code splitting, caching and asset delivery.
- Run concurrent-user and peak-hour load tests.
- Expand worker throughput, operational alerts and recovery dashboards.

**MCP & ecosystem integrations**
- Connect an approved Swiggy Food MCP server.
- Map provider tools for restaurant discovery, menu details, availability, delivery options and order status.
- Add live order creation only after policy validation and student confirmation.
- Integrate approved payment and restaurant partners.

**AI/ML intelligence**
- LangGraph.js for stateful orchestration of specialised meal-planning workflows.
- RAG over approved nutrition, ingredient and food-policy sources.
- K-Means clustering for preference and meal-pattern segments.
- XGBoost for meal-demand and order-volume forecasting.
- Personalised recommendations using consented meal history and user preferences.

**Hardware & campus operations**
- Raspberry Pi 5 + QR scanner as a self-service campus pickup verification station.
- Smart kitchen/pickup display integration.
- Optional IoT temperature sensing for participating food-storage workflows.

**Scale-out product**
- React Native mobile application.
- Multi-campus administration and analytics.
- Restaurant partner onboarding and availability synchronisation.
- Real-time fulfilment updates and campus operations reporting.

---

## 19. Live Deployment Architecture

### 19.1 Production services

| Component | Provider | Endpoint |
|---|---|---|
| Frontend | Vercel | https://swiggy-misemate.vercel.app/ |
| Backend API | Render | https://swiggy-misemate-api.onrender.com |
| Backend health | Render | https://swiggy-misemate-api.onrender.com/healthz |
| Production database | MongoDB Atlas | `swiggy_misemate_prod` |
| Scheduled worker trigger | GitHub Actions | `.github/workflows/scheduled-worker.yml` |

### 19.2 Vercel configuration

- Framework: Vite.
- Install command: `npm install`.
- Build command: `npm run build`.
- Output directory: `dist`.
- `/api/v1/:path*` is rewritten to the Render API.
- `/healthz` is rewritten to the Render health endpoint.
- Frontend routes use the SPA fallback.

### 19.3 Render configuration

- Runtime: Node.js 22.
- Build command: `npm install && npm run build`.
- Start command: `npm start`.
- Health check: `/healthz`.
- MongoDB database: `swiggy_misemate_prod`.

### 19.4 Production catalogue setup

The production setup includes database indexes, catalogue seed upserts and a read-only catalogue consistency check:

```powershell
npm run db:indexes
npm run seed:catalog:deploy
npm run verify:catalog
```

The production seeding command requires explicit target and confirmation environment variables. Run it only with the intended production credentials and database target.

---

## 20. Getting Started

### Prerequisites

- Node.js 22.x.
- npm.
- Git.
- MongoDB Atlas or a local MongoDB replica-set deployment.
- Optional OpenAI API key for custom-language translation.

### 20.1 Clone the repository

```bash
git clone https://github.com/Gouravjaat07/Swiggy_MiseMate.git
cd Swiggy_MiseMate
```

### 20.2 Install dependencies

```bash
npm ci
```

### 20.3 Configure environment variables

**Windows PowerShell:**

```powershell
Copy-Item .env.example .env
```

Open `.env` and configure your local MongoDB URI, database name and session secret.

Example development configuration:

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
# Optional: needed only for custom-language translation
OPENAI_API_KEY=<server-side-api-key>
WORKER_ENABLED=false
```

Never commit `.env` or expose server-side secrets through a `VITE_` variable.

### 20.4 Create indexes and seed development data

Run these commands against your local development database:

```powershell
npm run db:indexes
npm run seed:demo
```

### 20.5 Start the backend API

Terminal 1:

```powershell
npm run dev:api
```

Default API address: `http://127.0.0.1:3001`.

### 20.6 Start the frontend

Terminal 2:

```powershell
npm run dev
```

Frontend address: `http://localhost:3000`.

The Vite development server proxies `/api` requests to the local Express API on port `3001`.

### 20.7 Start the local background worker

Terminal 3 (optional, for scheduled workflow testing):

```powershell
npm run dev:worker
```

---

## 21. Environment Configuration

The complete variable template is available in [`.env.example`](.env.example).

| Variable | Purpose |
|---|---|
| `NODE_ENV` | `development`, `test` or `production` |
| `PORT` | API listening port |
| `HOST` | API bind address |
| `APP_ORIGIN` | Main frontend origin |
| `CORS_ORIGINS` | Allowed application origins |
| `MONGODB_URI` | MongoDB connection string |
| `MONGODB_DB_NAME` | Explicit database name |
| `SESSION_SECRET` | Session secret; 32+ characters in production |
| `OPENAI_API_KEY` | Optional server-side custom-language translation key |
| `OPENAI_MODEL` | Pinned translation model: `gpt-6-luna` |
| `WORKER_ENABLED` | Enables the continuous worker process |
| `WORKER_POLL_INTERVAL_MS` | Worker polling interval |
| `WORKER_CONCURRENCY` | Worker concurrency/batch bound |
| `WORKER_LEASE_MS` | Job lease duration |
| `WORKER_MAX_ATTEMPTS` | Maximum retry attempts |
| `WORKER_TRIGGER_SECRET` | Secret used by GitHub Actions scheduled trigger |
| `WORKER_TRIGGER_BATCH_LIMIT` | Bounded HTTP-trigger batch size |
| `MOCK_PAYMENT_DEFAULT_SCENARIO` | `SUCCESS`, `FAILURE` or `PENDING` payment simulation |
| `AUTO_ORDER_MAX_DAYS_AHEAD` | Auto-Order planning horizon |
| `PICKUP_CODE_TTL_MINUTES` | Pickup code expiry duration |
| `PICKUP_CODE_MAX_ATTEMPTS` | Maximum pickup verification attempts |
| `CATALOG_SEED_TARGET` | Explicit production catalogue database target |
| `CATALOG_SEED_CONFIRM` | Production seed confirmation value |
| `DEMO_CAMPUS_LAT` / `DEMO_CAMPUS_LNG` | Optional demo-campus map anchor override |

---

## 22. Useful Commands

| Command | Description |
|---|---|
| `npm run dev` | Start Vite frontend on port 3000 |
| `npm run dev:api` | Start Express API on port 3001 |
| `npm run dev:worker` | Start worker in development |
| `npm start` | Start production Node server |
| `npm run build` | Build production frontend bundle |
| `npm run preview` | Preview the Vite production build |
| `npm test` | Run application, domain, i18n and unit tests |
| `npm run test:unit` | Run unit tests |
| `npm run test:api` | Run API contract tests |
| `npm run test:integration` | Run MongoDB-backed integration tests |
| `npm run test:worker` | Run worker tests |
| `npm run test:e2e` | Run Playwright browser tests |
| `npm run lint` | Run TypeScript type-check (`tsc --noEmit`) |
| `npm run db:indexes` | Create registered MongoDB indexes |
| `npm run seed:demo` | Seed local development demo data |
| `npm run seed:catalog:deploy` | Run guarded production catalogue upserts |
| `npm run verify:catalog` | Verify production catalogue parity (read-only) |
| `npm run smoke:prod` | Run production smoke checks against a disposable environment |

### Native Android app

An Expo/React Native application is developed independently in [`mobile/`](./mobile/). It keeps the Vite frontend and Express backend unchanged. See [`mobile/README.md`](./mobile/README.md) for setup, preview APK build instructions and the current implementation scope; [`mobile/FEATURE_PARITY.md`](./mobile/FEATURE_PARITY.md) tracks outstanding parity work.

### CI pipeline

The GitHub Actions CI workflow runs dependency installation, application tests, worker tests, API contract tests, TypeScript type-checking and the production build on pushes and pull requests to `main`.

---

## 23. Repository Structure

```text
Swiggy_MiseMate/
├── api/                              # Vercel serverless translation endpoint
├── public/                           # Public static assets
├── scripts/                          # Indexing, seed, verification and maintenance scripts
├── mobile/                           # Separate Expo/React Native Android application
├── server/
│   ├── app.mjs                       # Express app and middleware composition
│   ├── index.mjs                     # API startup and MongoDB connection
│   ├── config/                       # Environment and runtime configuration
│   ├── http/routes/                  # Versioned API route registry
│   ├── middleware/                   # Auth, CSRF, validation, request ID and errors
│   ├── modules/
│   │   ├── auth/                     # Registration, login and sessions
│   │   ├── users/                    # Student profile, preferences and consents
│   │   ├── catalog/                  # Campus, restaurant, menu and pickup catalogue
│   │   ├── plans/                    # Meal plans, versions and planning engine
│   │   ├── budget/                   # Budget records and checks
│   │   ├── nutrition/                # Nutrition records and recommendations
│   │   ├── cart/                     # Cart services
│   │   ├── orders/                   # Order lifecycle and state machine
│   │   ├── payments/                 # Mock payment provider and mandates
│   │   ├── autoOrder/                # Auto-Order settings
│   │   ├── delivery/                 # Slots, batches and pickup verification
│   │   ├── rewards/                  # Streaks, coupons and reward claims
│   │   ├── notifications/            # In-app notifications
│   │   ├── support/                  # Support tickets
│   │   └── admin/                    # Administrative operations
│   ├── jobs/                         # Worker, leases, handlers and retry policy
│   └── shared/                       # DB, audit, idempotency, outbox, logging, utilities
├── src/
│   ├── api/                          # Typed API client and module API functions
│   ├── app/                          # App shell, navigation and UI utilities
│   ├── assets/                       # Food, restaurant and interface images
│   ├── components/                   # Reusable UI components
│   ├── data/                         # Demo catalogue and UI data helpers
│   ├── domain/                       # Types, planning, nutrition and state machines
│   ├── features/                     # Auth, admin, notifications, settings and support
│   ├── hooks/                        # Auth and backend integration hooks
│   ├── i18n/                          # Locale dictionaries and translation provider
│   └── pages/                        # Application pages
├── tests/
│   ├── api/                          # API contract tests
│   ├── e2e/                           # Playwright browser tests
│   ├── integration/                   # Database-backed integration tests
│   ├── unit/                          # Domain, schema and security tests
│   └── worker/                        # Worker handler tests
├── .github/workflows/                # CI and scheduled worker workflows
├── .env.example                      # Environment variable template
├── package.json                      # Dependencies and scripts
├── render.yaml                       # Render service configuration
├── vercel.json                       # Vercel build, headers and rewrites
└── DEPLOYMENT.md                     # Deployment and operations guide
```

---

## 24. Future Scope

MiseMate is structured to evolve from a campus planning prototype into a richer food-intelligence and fulfilment platform.

### 24.1 MCP-powered food ecosystem

- Connect an authorised Swiggy Food MCP server.
- Discover restaurant, menu, availability, delivery and order tools dynamically.
- Map tool schemas into MiseMate's typed provider adapter.
- Keep order-write tools behind policy validation and explicit student confirmation.
- Add provider status callbacks and robust order reconciliation.

### 24.2 Advanced AI and RAG

- LangGraph.js orchestration for meal, nutrition, preference and food-discovery agents.
- Retrieval-augmented generation over trusted nutrition datasets and ingredient information.
- Source-aware explanations for meal recommendations.
- Preference-aware natural-language changes to meal plans.
- Human approval for changes that affect orders, schedules or spending.

### 24.3 Machine Learning

| Model | Use case |
|---|---|
| **K-Means** | Cluster students by meal patterns, cuisine preferences and budget behaviour. |
| **XGBoost** | Forecast meal demand, restaurant demand and expected order volumes. |
| **Time-series models (e.g. LSTM)** | Forecast recurring meal demand after sufficient historical data is available. |
| **Recommendation models** | Personalise food suggestions using approved preferences and meal history. |

### 24.4 Hardware integration

- **Raspberry Pi 5 + QR Code Scanner:** self-service campus meal pickup and order verification station.
- Kitchen display terminals for restaurant preparation workflows.
- Smart pickup lockers for controlled collection windows.
- Optional IoT temperature sensors for participating food-storage workflows.

### 24.5 Mobile & multi-campus growth

- React Native app for Android and iOS.
- Multi-campus onboarding and administration.
- Campus analytics and restaurant partner dashboards.
- Real-time order status and delivery coordination.
- Scalable always-on worker infrastructure and operational monitoring.

---

## 25. References

### Official and research sources

1. **AISHE — All India Survey on Higher Education:** [Ministry of Education AISHE portal](https://aishe.gov.in/)
2. **AISHE 2022–23 and 2023–24 release:** [Press Information Bureau](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2282525&lang=1&reg=6)
3. **ICMR–NIN Dietary Guidelines for Indians 2024:** [Official guideline PDF](https://www.nin.res.in/dietaryguidelines/pdfjs/locale/DGI24thJune2024fin.pdf)
4. **NCAER — Impact Assessment of Food Delivery Platforms on Restaurants:** [NCAER publication](https://ncaer.org/publication/impact-assessment-of-food-delivery-platforms-on-restaurants/)
5. **India online food-delivery market outlook:** [Investec estimate reported by The Economic Times](https://economictimes.indiatimes.com/industry/cons-products/food/indias-food-delivery-sector-poised-for-double-digit-growth-as-tier-2-adoption-and-frequency-rise-report/articleshow/130712794.cms)
6. **Student food insecurity study — Tiruvallur, Tamil Nadu:** [Journal of Clinical and Diagnostic Research](https://www.jcdr.net/article_fulltext.asp?id=21266&issn=0973-709x&issue=7&month=July&page=IC01-IC09&volume=19&year=2025)
7. **Outside-food consumption study — Pune university students:** [International Journal of Public Health](https://www.ssph-journal.org/journals/international-journal-of-public-health/articles/10.3389/ijph.2025.1607712/full)
8. **Swiggy Q2 FY27 financial results and shareholder information:** [Swiggy Investor Relations](https://www.swiggy.com/corporate/investor-relations/financial-results/)
9. **Eternal Q2 FY27 shareholder letter and results:** [Eternal Q2 FY27 earnings release](https://financialfilings.com/filings/eternal-limited/earnings-release/2026/74388720/)

### Project research records

- [Research Resources](https://drive.google.com/drive/folders/10Xl8yrxH5BpJ4KT6ASxo9yNx_g8cZa5l?usp=sharing)
- [Campus Observations](https://drive.google.com/drive/folders/1BLZN_PXWoQ2BqcOq_o566_Xm_Z-XQJEC?usp=drive_link)
- [Student Interviews](https://drive.google.com/drive/folders/181SMppljFZOZYsJDdTwmcMkNe5og0MwY?usp=drive_link)
- [Student Survey](https://drive.google.com/drive/folders/1fTFhAxtgDhFGwa7Mqwk6lKwcaYhXhziS?usp=sharing)

---

## 26. Team

**Team PRIME**  
**Project:** Swiggy MiseMate  
**Challenge:** Food for Thought Challenge 2.0 — Swiggy  
**Institution:** Shri Vishwakarma Skill University (SVSU), Haryana

### Project links

- 🌐 [Live Application](https://swiggy-misemate.vercel.app/)
- 🎥 [Full Demo Video](https://youtu.be/BbYQ1mkaOg8)
- 💻 [GitHub Repository](https://github.com/Gouravjaat07/Swiggy_MiseMate)

---

*Swiggy and related marks belong to their respective owners. Swiggy MiseMate is an independent student project created for an innovation challenge.*

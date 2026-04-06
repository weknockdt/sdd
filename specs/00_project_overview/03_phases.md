# Phases Document — WeKnock Finances v2

## Overview

The project is divided into 8 phases containing 34 features. Development progresses from infrastructure foundation through authentication, core business entities, the order/financial engine, AI integration, real-time capabilities, and final polish. Each phase builds on the previous, with some phases offering parallelism where dependencies allow.

---

## Phase 0: Foundation

Infrastructure, tooling, database schema, API skeleton, and UI shell. No user-facing features. Everything else depends on this phase.

| Spec Folder | Description | Dependencies |
|---|---|---|
| `00_scaffold` | Monorepo setup: npm workspaces, TypeScript configs, ESLint, Vitest, .env, CLAUDE.md | None |
| `00_database` | Prisma schema for MySQL (all entities), migrations, seed data (business kinds, payment methods, admin user) | 00_scaffold |
| `00_redis` | Redis client setup, connection pooling, pub/sub helpers, cache utilities | 00_scaffold |
| `00_rpc_engine` | JSON-RPC 2.0 engine: method registry, middleware chain, batch support, error handling | 00_scaffold |
| `00_api_transport` | HTTP transport (Express + /rpc endpoint) and WebSocket transport (/ws) | 00_rpc_engine |
| `00_ui_shell` | React app: Vite config, TailwindCSS, AppLayout, Sidebar (empty), Header, route structure | 00_scaffold |
| `00_shared_types` | Shared package: JSON-RPC types, business enums (BusinessKindCode, OrderStatus, UserRole), Zod base schemas | 00_scaffold |

---

## Phase 1: Authentication & Authorization

User identity, session management, and role-based access control. Must be complete before any feature that requires `ctx.userId` or role checks.

| Spec Folder | Description | Dependencies |
|---|---|---|
| `01_auth_login` | Email/password login via `auth.login`, JWT generation, bcrypt verification (PHP $2y$ compatible), session creation | 00_database, 00_rpc_engine, 00_api_transport |
| `01_auth_middleware` | JWT verification middleware, role-based method access (admin/restaurant/driver), public method whitelist | 01_auth_login |
| `01_auth_saml` | SAML 2.0 SSO integration via passport-saml, Active Directory callback, user auto-provisioning | 01_auth_login |
| `01_auth_ui` | Login page, auth state (Zustand), protected route guard, token storage, auto-redirect, change password dialog | 01_auth_login, 00_ui_shell |

---

## Phase 2: Business Entities (CRUD)

The core entity management modules. These are prerequisite for orders, invoices, and everything financial.

| Spec Folder | Description | Dependencies |
|---|---|---|
| `02_business_kind` | Business kind CRUD (`businessKind.*`): On-Demand (100), Exclusive (200), Catering (300), On-Route (400). List, create, update, disable. UI page. | 01_auth_middleware |
| `02_delivery_zones` | Delivery zone CRUD (`deliveryZones.*`): name, address, GeoJSON polygon. Google Maps polygon editor in UI. | 01_auth_middleware |
| `02_establishments` | Establishment CRUD (`establishments.*`): name, address, geo, phone, email, billing config (fee structure per business kind). Dialog with billing config editor. Links to zone, business kind. | 02_business_kind, 02_delivery_zones |
| `02_consortium` | Consortium CRUD (`consortium.*`): name, contact info. Add/remove establishment links. UI page with establishment assignment. | 02_establishments |
| `02_user_groups` | User group CRUD (`userGroups.*`): name, role (admin/restaurant/driver), establishment links. UI page. | 01_auth_middleware |
| `02_users` | System user CRUD (`users.*`): username, password, person (name, phone, email), group assignment. UI page with search. | 02_user_groups |
| `02_drivers` | Driver management: extend user with GPS position tracking, route assignment, zone assignment, service quality. Driver dialog. | 02_users, 02_delivery_zones |

---

## Phase 3: Orders Engine

The core of the system. Order lifecycle, fee calculation, and all the complex business rules ported from the legacy system.

| Spec Folder | Description | Dependencies |
|---|---|---|
| `03_orders_crud` | Order CRUD (`orders.create`, `orders.update`, `orders.search`, `orders.getById`): create order with establishment, destination, customer, business kind. Search with all filter fields (address, driver, phone, ticket, etc.). Pagination. | 02_establishments, 02_drivers |
| `03_fee_calculator` | Fee calculation engine: On-Demand/Exclusive (base + online/reposition + extra miles), Catering person-based and brake-based, On-Route (base + miles + out-of-town surcharge). Driver compensation with minimum earning guarantee. FeeKK platform commission. | 03_orders_crud |
| `03_order_payments` | Order payment and tip management (`orders.addPayment`, `orders.addTip`): split payments, multiple methods. Payment/tip CRUD within order detail panel. Amount validation. | 03_orders_crud |
| `03_order_workflow` | Order status transitions: Processing (400) → Reviewed (500) → Invoiced (600). Cancel (BusinessKind + 1000). Review validation (driver assigned, payment exists, ticket present). Authorization passwords for fee override and old order manipulation. Audit logging for all transitions. | 03_fee_calculator, 03_order_payments |
| `03_orders_ui` | Orders page: list with columns (establishment, phone, status, address, driver, ticket, customer, business kind, created). East panel with payment/tip/fee details. Toolbar (add, modify, delete, assign driver, search, filter, refresh). Auto-refresh timer (60s). | 03_order_workflow |

---

## Phase 4: Financial Modules

Invoicing, payments, adjustments, and the management panel. These operate on reviewed/invoiced orders.

| Spec Folder | Description | Dependencies |
|---|---|---|
| `04_invoices` | Invoice management (`invoices.*`): generate invoice for establishment + date range (aggregates reviewed orders → status 600). Sequential numbering per establishment. Balance tracking (amount - payments). Balance states: INVOICE_TO_PAY (>0), ACCOUNT_RECEIVABLE (<0), SETTLED (=0). Mark as paid. Soft delete. UI with dual lists (to pay / receivable). | 03_order_workflow |
| `04_payments` | Payment processing (`payments.*`): create payment with amount, allocate across invoices, split by payment method (cash, card, check, Zelle, Venmo). Cascade: payment updates invoice balance, sets paidAt when balance=0. Delete reverses balance. Transaction safety. UI with date range search, establishment filter. | 04_invoices |
| `04_adjustments` | Adjustment system (`adjustments.*`): create additional charges or discounts for drivers or establishments. Adjustment concepts (templates with default amounts, #ByHour# tag). Business kind scoping. Immutable when invoiced or paid. 4 search modes: by driver, by establishment, by description, by invoice. UI with role selection (driver/establishment), concept dropdown, amount override. | 04_invoices, 02_drivers |
| `04_management` | Management panel (`management.*`): invoice generation wizard, payroll generation, account overview. Footer totals (to pay, receivable). View zero-value transactions toggle. Admin-only access. | 04_invoices, 04_payments, 04_adjustments |

---

## Phase 5: Reporting & Export

Report generation, data export, and the dashboard analytics.

| Spec Folder | Description | Dependencies |
|---|---|---|
| `05_dashboard` | Admin dashboard (`dashboard.admin`, `dashboard.restaurant`): KPI cards (deliveries, tips, fees, profit, miles). Filters by date range, business kind, consortium, establishment. Bar charts by establishment, pie charts by fee distribution. Table with per-establishment breakdown. Restaurant-scoped variant. | 04_management |
| `05_reports` | Report engine (`reports.*`): delivery report (XLSX), financial summary report. Parameters: date range, establishment, business kind. Column mapping matching legacy CReportGenerator output. PDF invoice generation with fee breakdown (delivery fee, subscription fee). | 04_management |
| `05_audit` | Audit trail viewer: list all changes by entity, user, date range. Audit dialog showing before/after data. System event log. Linked from order detail and management panel. | 04_management |

---

## Phase 6: AI Integration

Advanced AI capabilities. Requires the financial data from phases 3-5 to be meaningful.

| Spec Folder | Description | Dependencies |
|---|---|---|
| `06_ai_analysis` | AI financial analysis (`ai.analyze`): anomaly detection, financial summary, trend analysis, fee optimization, driver performance. Gathers relevant data from DB, constructs prompts, calls Claude API, returns structured insights with confidence scores. | 05_dashboard |
| `06_ai_chat` | AI conversational assistant (`ai.chat`): natural language questions about financial data. Context-aware responses. Chat UI panel with message history. | 06_ai_analysis |
| `06_ai_ocr` | AI OCR for tickets/receipts (`ai.ocr`): image upload, Claude Vision extracts structured data (amounts, items, dates). Validates against expected order totals. Auto-fills order fields from scanned receipt. | 06_ai_analysis |
| `06_ai_predictions` | AI prediction models (`ai.predict`): demand forecasting by establishment/zone/day, driver assignment suggestions based on historical performance and location, fee optimization recommendations. Dashboard widget for predictions. | 06_ai_analysis |

---

## Phase 7: Real-Time & Communications

Live tracking, notifications, and external service integrations.

| Spec Folder | Description | Dependencies |
|---|---|---|
| `07_realtime_orders` | Real-time order updates via WebSocket: new order notifications, status change broadcasts, dashboard live refresh. Redis Pub/Sub for multi-instance fan-out. Replace legacy 60s polling with push. | 05_dashboard |
| `07_realtime_gps` | Real-time GPS driver tracking: driver position ingestion via WebSocket, Redis position buffer, map visualization with live markers, delivery route display. | 02_drivers, 07_realtime_orders |
| `07_communications` | External communications (`communications.*`): SendGrid email integration (order notifications, invoice delivery), SMS Gateway integration (session auth, send SMS), push notification support. Email params configuration UI. | 01_auth_middleware |

---

## Dependency Graph

```
Phase 0: Foundation
       │
       ▼
Phase 1: Authentication
       │
       ▼
Phase 2: Business Entities
       │
       ▼
Phase 3: Orders Engine
       │
       ▼
Phase 4: Financial Modules
       │
       ├────────────────────────────────┐
       ▼                                ▼
Phase 5: Reporting & Export      Phase 7: Real-Time & Communications
       │                          (7a: realtime_orders, 7b: realtime_gps
       ▼                           can start after Phase 4 + Phase 2)
Phase 6: AI Integration
       │
       ▼
    COMPLETE
```

**Parallelism notes:**
- Phase 5 and Phase 7 can be developed in parallel after Phase 4 is complete.
- Within Phase 2, `02_business_kind` and `02_delivery_zones` can be developed in parallel.
- Within Phase 6, `06_ai_chat`, `06_ai_ocr`, and `06_ai_predictions` can be developed in parallel after `06_ai_analysis`.
- `07_communications` only depends on Phase 1 and can start as early as after Phase 1, but is grouped with Phase 7 for thematic coherence.

---

## Summary Stats

```
Total phases:       8 (Phase 0 through Phase 7)
Total features:     34
Total spec files:   136 (34 features × 4 specs each)
Estimated tests:    ~410 (averaging 12 test cases per feature)
```

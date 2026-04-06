# Architecture Document — WeKnock Finances v2

## Tech Stack

| Layer | Technology | Why |
|---|---|---|
| Frontend framework | React 19 + Vite | Discovery decided web app responsive. React is the most widely supported UI library with the largest ecosystem for enterprise dashboards, charting, and real-time updates. Vite provides instant HMR for development speed. |
| UI library | TailwindCSS + shadcn/ui | Utility-first CSS allows rapid UI development without fighting a component library's opinions. shadcn/ui provides accessible, customizable primitives that match the enterprise dashboard aesthetic needed to replace the ZK Framework UI. |
| State management | Zustand | Lightweight, TypeScript-native state management. The app has clear state boundaries (auth, orders, UI) that don't require the ceremony of Redux. Zustand's simplicity matches the project's complexity level. |
| Data fetching | Custom JSON-RPC 2.0 client + React hooks | Discovery decided JSON-RPC 2.0 as the API protocol. A custom thin client wraps fetch for HTTP transport and WebSocket for real-time subscriptions. No need for TanStack Query since JSON-RPC batch requests handle data loading efficiently. |
| Real-time | WebSocket (ws) + Redis Pub/Sub | Discovery decided real-time completo. WebSocket provides bidirectional communication for live GPS tracking, order status updates, and dashboard refresh. Redis Pub/Sub enables horizontal scaling of WebSocket connections across server instances. |
| API protocol | JSON-RPC 2.0 | Discovery decided JSON-RPC 2.0 architecture. Single endpoint (`/rpc`), method-based routing, native batch support, standardized error codes. Cleaner than REST for an RPC-heavy financial system where operations (review order, calculate fees, generate invoice) dominate over resource CRUD. |
| Backend framework | Node.js + Express + TypeScript | Discovery decided self-hosted Node.js. Express provides the HTTP foundation. TypeScript ensures type safety across the entire stack (shared types between client and server). JSON-RPC 2.0 engine sits as middleware with method registration. |
| ORM / query builder | Prisma | Type-safe database access with auto-generated client from schema. Handles MySQL quirks (no native UUID, datetime handling) transparently. Migration system for schema evolution. Introspection capability for importing the legacy MySQL schema. |
| Database | MySQL 8 | Discovery decided MySQL for compatibility with the legacy database. Direct data migration path from the existing `odin` database. The team already operates MySQL in production. Supports JSON columns for flexible `extraData` and `finances` fields. |
| Cache / real-time bus | Redis 7 | Discovery decided MySQL + Redis. Redis handles: session storage (JWT blacklist), real-time pub/sub for WebSocket fan-out, rate limiting counters, cache for dashboard aggregations, and GPS position buffering for driver tracking. |
| Authentication | JWT + bcrypt + SAML 2.0 | Discovery decided email/password + SSO. JWT for stateless API auth. bcrypt with PHP $2y$ compatibility for legacy password migration. SAML 2.0 via `passport-saml` for Active Directory SSO integration. |
| AI provider | Anthropic Claude API | Discovery decided advanced AI. Claude handles: financial analysis (anomaly detection, trend analysis, fee optimization), conversational assistant, driver performance evaluation. OCR for ticket/receipt processing via Claude's vision capabilities. Prediction models use historical order data fed as context. |
| Maps / Geolocation | Google Maps API | Legacy integration carried forward. Used for: geocoding addresses, calculating delivery distances, displaying real-time driver positions on maps, route optimization. API key managed via environment configuration. |
| Email service | SendGrid | Legacy integration carried forward. Transactional emails for order notifications, invoice delivery, payment confirmations. |
| SMS service | Custom SMS Gateway | Legacy integration carried forward. WeKnock operates their own SMS gateway backend with session-based authentication. |
| File storage | Dropbox SDK + local binary service | Legacy integration carried forward. Dropbox for document backup. Odin v2 Binary Data service for ticket images and receipt storage. |
| Validation | Zod | Runtime schema validation for JSON-RPC params. Shared between client (form validation) and server (request validation). Type inference eliminates duplicate type definitions. |
| Build / tooling | npm workspaces | Monorepo with 3 packages (server, client, shared). npm workspaces handle dependency hoisting and cross-package references. Simpler than Turborepo for a 3-package project. |
| Testing | Vitest + Supertest | Vitest for unit and integration tests (fast, Vite-native). Supertest for HTTP endpoint testing against the JSON-RPC transport layer. |
| Deployment | PaaS (Railway / Render / Fly.io) | Discovery decided PaaS. Git-push deploys, managed SSL, environment variables, auto-scaling. Railway supports both Node.js and Redis as managed services. No infrastructure management overhead. |

## Project Structure

```
finanzas-v2/
├── packages/
│   ├── server/                          # Node.js backend
│   │   ├── prisma/
│   │   │   ├── schema.prisma            # Database schema (MySQL)
│   │   │   ├── migrations/              # Prisma migration files
│   │   │   └── seed.ts                  # Seed data (business kinds, payment methods, admin user)
│   │   ├── src/
│   │   │   ├── index.ts                 # Server entry point, module registration
│   │   │   ├── rpc/
│   │   │   │   ├── engine.ts            # JSON-RPC 2.0 engine (method registry, middleware chain, batch support)
│   │   │   │   └── transport.ts         # HTTP (Express) and WebSocket (ws) transports
│   │   │   ├── middleware/
│   │   │   │   ├── auth.ts              # JWT verification, role-based access, SAML config
│   │   │   │   ├── logging.ts           # RPC method logging with timing
│   │   │   │   ├── rate-limit.ts        # Redis-backed rate limiting
│   │   │   │   └── validation.ts        # Zod schema validation middleware
│   │   │   ├── modules/
│   │   │   │   ├── auth/                # auth.login, auth.me, auth.changePassword, auth.samlCallback
│   │   │   │   ├── orders/              # orders.search, orders.create, orders.review, orders.cancel
│   │   │   │   │   ├── index.ts         # RPC method handlers
│   │   │   │   │   └── fee-calculator.ts # Fee calculation engine (all 4 business kinds)
│   │   │   │   ├── invoices/            # invoices.search, invoices.create, invoices.markAsPaid
│   │   │   │   ├── payments/            # payments.search, payments.create, payments.delete (cascade)
│   │   │   │   ├── adjustments/         # adjustments.search, adjustments.create, adjustments.update
│   │   │   │   ├── dashboard/           # dashboard.admin, dashboard.restaurant (aggregations)
│   │   │   │   ├── establishments/      # CRUD + billing config management
│   │   │   │   ├── consortium/          # CRUD + establishment linking
│   │   │   │   ├── delivery-zones/      # CRUD + polygon/geofence management
│   │   │   │   ├── business-kind/       # CRUD (On-Demand, Exclusive, Catering, On-Route)
│   │   │   │   ├── users/               # CRUD + password management
│   │   │   │   ├── user-groups/         # CRUD + role assignment
│   │   │   │   ├── drivers/             # GPS tracking, route management, performance
│   │   │   │   ├── reports/             # deliveryReport, financialSummary, export (XLSX/PDF)
│   │   │   │   ├── management/          # Invoice generation, payroll generation, accounts
│   │   │   │   ├── communications/      # SendGrid email, SMS gateway, push notifications
│   │   │   │   └── ai/                  # ai.analyze, ai.chat, ai.ocr, ai.predict
│   │   │   ├── services/
│   │   │   │   ├── redis.ts             # Redis client, pub/sub, cache helpers
│   │   │   │   ├── realtime.ts          # WebSocket subscription manager, GPS broadcast
│   │   │   │   ├── email.ts             # SendGrid integration
│   │   │   │   ├── sms.ts              # SMS Gateway integration
│   │   │   │   └── maps.ts             # Google Maps API (geocode, distance, routes)
│   │   │   ├── database/
│   │   │   │   └── client.ts            # Prisma client initialization
│   │   │   └── utils/
│   │   │       ├── audit.ts             # Audit log helper (entity changes)
│   │   │       └── export.ts            # XLSX/PDF generation (ExcelJS, PDFKit)
│   │   ├── tests/
│   │   │   ├── rpc/                     # JSON-RPC engine and transport tests
│   │   │   ├── modules/                 # Per-module integration tests
│   │   │   └── services/                # Service unit tests
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── .env.example
│   │
│   ├── client/                          # React frontend
│   │   ├── src/
│   │   │   ├── main.tsx                 # App entry point
│   │   │   ├── App.tsx                  # Route definitions, auth guard
│   │   │   ├── index.css                # Tailwind base styles
│   │   │   ├── lib/
│   │   │   │   ├── rpc-client.ts        # JSON-RPC 2.0 HTTP client
│   │   │   │   ├── ws-client.ts         # WebSocket client for real-time subscriptions
│   │   │   │   └── utils.ts             # formatCurrency, formatDate, cn()
│   │   │   ├── hooks/
│   │   │   │   ├── use-rpc.ts           # useRpc, useRpcMutation hooks
│   │   │   │   ├── use-realtime.ts      # useSubscription hook (WebSocket)
│   │   │   │   └── use-auth.ts          # Auth state hook
│   │   │   ├── stores/
│   │   │   │   ├── auth-store.ts        # Zustand auth state (user, token, login/logout)
│   │   │   │   └── ui-store.ts          # Sidebar collapse, theme, notifications
│   │   │   ├── components/
│   │   │   │   ├── ui/                  # Reusable primitives (Button, Input, Dialog, Table, etc.)
│   │   │   │   ├── layout/
│   │   │   │   │   ├── AppLayout.tsx    # Sidebar + Header + Content outlet
│   │   │   │   │   ├── Sidebar.tsx      # Navigation (role-based menu items)
│   │   │   │   │   └── Header.tsx       # User info, logout, notifications
│   │   │   │   └── modules/
│   │   │   │       ├── dashboard/       # DashboardPage, KPI cards, charts
│   │   │   │       ├── orders/          # OrdersPage, OrderDetail, OrderForm, FeePanel
│   │   │   │       ├── invoices/        # InvoicesPage, InvoiceDetail, PaymentApply
│   │   │   │       ├── payments/        # PaymentsPage, PaymentForm
│   │   │   │       ├── adjustments/     # AdjustmentsPage, AdjustmentEditor
│   │   │   │       ├── establishments/  # EstablishmentsPage, EstablishmentDialog, BillingConfig
│   │   │   │       ├── consortium/      # ConsortiumPage, ConsortiumDialog
│   │   │   │       ├── delivery-zones/  # ZonesPage, ZoneDialog, MapEditor
│   │   │   │       ├── business-kind/   # BusinessKindPage
│   │   │   │       ├── users/           # UsersPage, UserDialog, SysUsersPage
│   │   │   │       ├── management/      # ManagementPage (invoices, accounts, payroll)
│   │   │   │       ├── reports/         # ReportsPage, ReportViewer, ExportButtons
│   │   │   │       ├── drivers/         # DriversPage, DriverMap, GPSTracker
│   │   │   │       └── ai/             # AIAssistantPage, AnalysisCards, ChatPanel, OCRUpload
│   │   │   └── types/
│   │   │       └── index.ts             # Client-specific type extensions
│   │   ├── public/
│   │   ├── index.html
│   │   ├── vite.config.ts
│   │   ├── tailwind.config.js
│   │   └── package.json
│   │
│   └── shared/                          # Shared between server and client
│       └── src/
│           ├── index.ts                 # All shared exports
│           ├── types.ts                 # JSON-RPC types, entity interfaces, enums
│           ├── constants.ts             # Business kind codes, status codes, error codes
│           └── validation.ts            # Zod schemas for RPC params (shared validation)
│
├── specs/                               # SDD specification documents
│   ├── 00_project_overview/             # Vision, architecture, phases
│   ├── _template/                       # Blank spec templates (4 files)
│   ├── _methodology/                    # SDD process notes
│   └── completed/                       # Finished features moved here
│
├── legacy_code/                         # Cloned legacy repository (reference only)
│
├── package.json                         # Root workspace config
├── CLAUDE.md                            # Claude Code project instructions
├── .env.example                         # Environment variable template
└── .gitignore
```

## Database Entities

```
┌─────────────────────────┐          ┌──────────────────────────────┐
│     AUTH & USERS         │          │     BUSINESS ENTITIES         │
│                          │          │                               │
│  sys_user_group          │◄────┐    │  biz_business_kind            │
│  sys_user                │─────┤    │  biz_consortium               │
│  sys_person              │     │    │  biz_establishment            │
│                          │     │    │  biz_delivery_zone            │
└──────────┬───────────────┘     │    │                               │
           │                     │    └──────────┬────────────────────┘
           │ (driver)            │               │
           ▼                     │               │ (join tables)
┌─────────────────────────┐      │    ┌──────────▼────────────────────┐
│     DRIVER TRACKING      │      │    │  biz_establishment_in_consortium│
│                          │      │    │  biz_establishment_in_user_group│
│  biz_driver_position     │      │    │  biz_establishment_in_zone     │
│  biz_driver_route        │      │    └─────────────────────────────────┘
│                          │      │
└──────────────────────────┘      │
                                  │
┌─────────────────────────────────▼──────────────────────────────────┐
│                        ORDERS & DELIVERY                           │
│                                                                    │
│  biz_delivery_order          (core: status, finances JSON, fees)   │
│  biz_delivery_order_payment  (split payments per order)            │
│  biz_delivery_order_tip      (tips per order)                      │
│  biz_delivery_order_status_history  (status transitions + audit)   │
│                                                                    │
└────────────────────────────────┬───────────────────────────────────┘
                                 │
                                 │ (invoiceId, payrollId)
                                 ▼
┌─────────────────────────────────────────────────────────────────────┐
│                          FINANCIAL                                   │
│                                                                      │
│  biz_invoice           (per establishment, balance tracking)         │
│  biz_payment           (payment records)                             │
│  biz_payment_invoice   (many-to-many: payment ↔ invoice allocation)  │
│  biz_payment_invoice_method  (split: cash, card, check per payment)  │
│  biz_payment_method    (available methods)                           │
│  biz_payment_method_by_establishment  (methods per establishment)    │
│  biz_payroll           (driver payroll records)                      │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────┐
│                         ADJUSTMENTS                                  │
│                                                                      │
│  biz_adjustment          (driver or establishment, type: add/disc)   │
│  biz_adjustment_concept  (templates with default amounts)            │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────┐
│                       AUDIT & SYSTEM                                 │
│                                                                      │
│  sys_audit_log    (entity changes, who/when/what)                    │
│  sys_event_log    (system events, errors, AI analysis logs)          │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘
```

## Key Architectural Decisions

### JSON-RPC 2.0 over REST

The legacy system's operations are inherently procedural: "review this order," "calculate fees for this business kind," "generate invoice for date range," "apply payment to invoices." These map naturally to RPC methods rather than REST resources. JSON-RPC 2.0 provides a standardized protocol with built-in batch support (critical for dashboard aggregations that require multiple queries), a clear error code system, and a single endpoint that simplifies CORS, authentication middleware, and monitoring. REST was considered but rejected because the system has very few pure CRUD operations — most actions involve complex business logic, multi-table transactions, and side effects (fee calculations, balance updates, audit logging) that don't fit the resource-oriented REST model cleanly.

### MySQL instead of PostgreSQL

The legacy system runs on MySQL and the existing production database contains years of operational data that must be migrated. Choosing MySQL eliminates the need for a database engine migration, allows Prisma's introspection feature to import the existing schema directly, and means the operations team continues using familiar MySQL tooling (backups, monitoring, replication). PostgreSQL was considered for its superior JSON support and advanced features, but the migration risk and operational familiarity outweigh the technical advantages. MySQL 8's JSON column support is sufficient for the `finances` and `extraData` fields.

### Redis as Multi-Purpose Infrastructure

Rather than introducing multiple specialized systems, Redis serves four roles: (1) cache layer for dashboard aggregations and frequently-read establishment configs, reducing MySQL load; (2) pub/sub bus for WebSocket fan-out, enabling real-time order updates and GPS tracking across multiple server instances; (3) rate limiting with atomic counters and TTL; (4) session/token blacklist for JWT revocation. This consolidation keeps the infrastructure footprint small for PaaS deployment while providing all the real-time capabilities required. A dedicated message queue (RabbitMQ, Kafka) was considered for pub/sub but rejected as over-engineered for the expected scale of ~50 concurrent WebSocket connections.

### Claude Vision for OCR instead of dedicated OCR service

Discovery decided advanced AI with OCR for ticket/receipt processing. Rather than integrating a dedicated OCR service (Tesseract, Google Vision, AWS Textract), we use Claude's native multimodal capabilities. The receipts are sent as images in the Claude API request alongside a prompt that extracts structured data (amounts, items, totals, dates). This eliminates an additional service dependency and leverages Claude's contextual understanding — it can interpret ambiguous receipt formats, handle multiple languages, and validate extracted amounts against expected order totals. The trade-off is higher per-request cost compared to dedicated OCR, but the volume of receipt processing (estimated <100/day) makes this cost negligible.

### Prisma with MySQL-specific adaptations

Prisma was chosen over raw SQL (legacy approach), Knex, or Drizzle for its type-safe generated client, automatic migration management, and schema-as-code approach that pairs well with SDD's spec-driven methodology. The schema.prisma file serves as the single source of truth for the database model, which can be reviewed alongside spec documents. MySQL-specific adaptations include: using `@db.VarChar(36)` for UUID fields (MySQL lacks native UUID type), `@db.Json` for the finances column, and `@@map()` directives to maintain the legacy table naming convention (snake_case with `biz_` and `sys_` prefixes) while using PascalCase in TypeScript. Drizzle was considered for its SQL-closer approach but Prisma's migration tooling and introspection from the legacy database tipped the decision.

### Monorepo with shared types package

The `@finanzas/shared` package contains all TypeScript types, enums (BusinessKindCode, OrderStatus, UserRole), Zod validation schemas, and JSON-RPC type definitions. This ensures the client and server always agree on data shapes, status codes, and validation rules. The alternative — duplicating types in each package — was rejected because the fee calculation logic and order status workflow are complex enough that any type drift between client and server would cause subtle bugs. A single shared package eliminates this class of errors entirely.

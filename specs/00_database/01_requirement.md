# Database Schema & Seed Data

## Status
- [ ] Requirement (this document)
- [ ] Design
- [ ] Implementation
- [ ] Tests

## Description

The database layer provides the complete MySQL 8 schema for WeKnock Finances v2, defined via Prisma ORM. It models every entity from the legacy `odin` database — authentication (users, groups, persons), business entities (establishments, consortiums, delivery zones, business kinds), delivery orders with payments/tips/status history, the full financial stack (invoices, payments, payment methods, adjustments), driver tracking, payroll, and audit logging. The schema preserves legacy table naming via `@@map` directives while exposing idiomatic PascalCase models in TypeScript. Seed data bootstraps the system with the 4 business kinds, standard payment methods, an admin user, and the Miami-Dade delivery zone so the application is functional immediately after migration.

## Acceptance Criteria

- [ ] `prisma migrate dev` runs without errors against a clean MySQL 8 database, creating all tables in the `odin` database
- [ ] Every legacy table has a corresponding Prisma model with `@@map("table_name")` preserving the original `biz_` and `sys_` prefixed names
- [ ] All foreign key relationships are defined with proper `@relation` directives and cascade behavior
- [ ] JSON columns (`extraData`, `finances`, `billingConfig`, `polygon`) use `@db.Json` type
- [ ] All audit fields (`createdAt`, `updatedAt`, `createdBy`, `updatedBy`) are present on every entity
- [ ] Unique constraints exist on: `BusinessKind.code`, `User.name`, `Invoice.number` (composite with establishment), `PaymentMethod.name`
- [ ] Index definitions cover the primary query patterns: orders by `establishmentId`, `driverId`, `statusCode`, `deliveryAt`; invoices by `establishmentId`, `status`; adjustments by `establishmentId`, `invoiceId`
- [ ] `prisma db seed` populates: 4 business kinds (On-Demand=100, Exclusive=200, Catering=300, On-Route=400), 7 payment methods (Cash, Credit Card, Debit Card, Check, Online, Zelle, Venmo), 1 admin user group (role=admin), 1 admin person + user (s.admin/admin123 with bcrypt hash), 1 Miami-Dade delivery zone
- [ ] The generated Prisma Client compiles with zero TypeScript errors
- [ ] Join tables (`EstablishmentInConsortium`, `EstablishmentInUserGroup`, `EstablishmentInDeliveryZone`) use composite primary keys

## Constraints

- MySQL 8 is the only supported database engine; no PostgreSQL-specific features
- All ID fields are `Int @id @default(autoincrement())` to match the legacy auto-increment pattern
- `@db.VarChar(36)` is used for any field that stores UUID-like identifiers (e.g., `shortId`)
- Password hashes must be stored as `@db.VarChar(255)` to accommodate bcrypt `$2y$` format from the legacy PHP system
- `extraData` and `finances` columns must be `Json?` (nullable) since not all rows carry extra data
- Table and column names in the physical database must exactly match the legacy naming convention (snake_case with `biz_`/`sys_` prefixes) to enable data migration
- Prisma Client must be generated in `packages/server/node_modules/.prisma/client` (default location)
- Seed script must be idempotent: running it twice must not create duplicate records (use `upsert`)

## Dependencies

- `specs/00_scaffold/` — Monorepo must be scaffolded with `packages/server/prisma/` directory and MySQL connection string in `.env`

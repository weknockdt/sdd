# Database Schema & Seed Data — Tests

## Test Cases

### Case 1: Migration creates all tables
- **Input:** Run `prisma migrate dev --name init` against a clean MySQL 8 database
- **Expected:** Migration succeeds. 27 tables are created in the `odin` database with correct `biz_` and `sys_` prefixed names. No errors.
- **Type:** integration

### Case 2: Table names match legacy convention
- **Input:** Query `SHOW TABLES` on the migrated database
- **Expected:** Tables include: `sys_user_group`, `sys_person`, `sys_user`, `biz_business_kind`, `biz_consortium`, `biz_establishment`, `biz_delivery_zone`, `biz_establishment_in_consortium`, `biz_establishment_in_user_group`, `biz_establishment_in_delivery_zone`, `biz_delivery_order`, `biz_delivery_order_payment`, `biz_delivery_order_tip`, `biz_delivery_order_status_history`, `biz_invoice`, `biz_payment`, `biz_payment_invoice`, `biz_payment_invoice_method`, `biz_payment_method`, `biz_payment_method_by_establishment`, `biz_adjustment`, `biz_adjustment_concept`, `biz_driver_position`, `biz_driver_route`, `biz_payroll`, `sys_audit_log`, `sys_event_log`
- **Type:** integration

### Case 3: Foreign key constraints exist
- **Input:** Query `SHOW CREATE TABLE biz_delivery_order`
- **Expected:** Foreign key constraints reference `biz_establishment(id)`, `biz_delivery_zone(id)`, `sys_user(id)`, `biz_invoice(id)`, `biz_payroll(id)`
- **Type:** integration

### Case 4: Unique constraints enforced
- **Input:** Attempt to insert two `BusinessKind` records with `code = 100`
- **Expected:** Second insert fails with unique constraint violation on `code`
- **Type:** integration

### Case 5: Unique constraint on User.name
- **Input:** Attempt to create two `User` records with `name = "s.admin"`
- **Expected:** Second create fails with unique constraint violation on `name`
- **Type:** integration

### Case 6: Unique constraint on PaymentMethod.name
- **Input:** Attempt to create two `PaymentMethod` records with `name = "Cash"`
- **Expected:** Second create fails with unique constraint violation on `name`
- **Type:** integration

### Case 7: Seed data — business kinds
- **Input:** Run `prisma db seed` then query `BusinessKind.findMany()`
- **Expected:** Returns 4 records: On-Demand (100), Exclusive (200), Catering (300), On-Route (400)
- **Type:** integration

### Case 8: Seed data — payment methods
- **Input:** Run `prisma db seed` then query `PaymentMethod.findMany()`
- **Expected:** Returns 7 records: Cash, Credit Card, Debit Card, Check, Online, Zelle, Venmo
- **Type:** integration

### Case 9: Seed data — admin user
- **Input:** Run `prisma db seed` then query `User.findUnique({ where: { name: "s.admin" }, include: { person: true, group: true } })`
- **Expected:** User exists with name "s.admin", person has firstName "System" and lastName "Administrator", group has role "admin". Password is a valid bcrypt hash that verifies against "admin123".
- **Type:** integration

### Case 10: Seed data — Miami-Dade delivery zone
- **Input:** Run `prisma db seed` then query `DeliveryZone.findFirst({ where: { name: "Miami-Dade" } })`
- **Expected:** Record exists with name "Miami-Dade", address contains "Miami-Dade County", polygon is a valid JSON object
- **Type:** integration

### Case 11: Seed idempotency
- **Input:** Run `prisma db seed` twice consecutively
- **Expected:** No errors. Record counts remain the same (4 business kinds, 7 payment methods, 1 admin user, 1 delivery zone). No duplicate records.
- **Type:** integration

### Case 12: Prisma Client type generation
- **Input:** Run `prisma generate` then compile with `tsc --noEmit`
- **Expected:** Zero TypeScript compilation errors. All model types are available (e.g., `Prisma.DeliveryOrderCreateInput` includes all expected fields).
- **Type:** unit

### Case 13: JSON columns accept valid JSON
- **Input:** Create an `Establishment` with `billingConfig: { "onDemand": { "baseFee": 5.50 } }` and `extraData: { "notes": "test" }`
- **Expected:** Record is created successfully. Reading back the record returns the same JSON objects.
- **Type:** integration

### Case 14: Default values applied
- **Input:** Create a `DeliveryOrder` with only required fields (businessKindCode, no statusCode)
- **Expected:** `statusCode` defaults to 400. `createdAt` is auto-populated.
- **Type:** integration

### Case 15: Cascade delete on join tables
- **Input:** Create an `Establishment` and a `Consortium`, link them via `EstablishmentInConsortium`, then delete the `Establishment`
- **Expected:** The `EstablishmentInConsortium` record is automatically deleted via cascade. The `Consortium` remains.
- **Type:** integration

### Case 16: Composite primary key on join tables
- **Input:** Attempt to insert a duplicate `EstablishmentInConsortium` with the same `establishmentId` + `consortiumId`
- **Expected:** Insert fails with duplicate primary key error
- **Type:** integration

### Case 17: Index existence verification
- **Input:** Query `SHOW INDEX FROM biz_delivery_order`
- **Expected:** Indexes exist on: `establishment_id`, `driver_id`, `status_code`, `delivery_at`, `invoice_id`, `payroll_id`, `business_kind_code`, and composite index on `(establishment_id, status_code, delivery_at)`
- **Type:** integration

### Case 18: Audit fields auto-populated
- **Input:** Create a `BusinessKind` record, wait 1 second, update it
- **Expected:** `createdAt` is set on creation and does not change on update. `updatedAt` changes on update and is later than `createdAt`.
- **Type:** integration

## Edge Cases

- Empty JSON fields: `extraData` and `finances` set to `null` should not cause errors
- Very long strings: `destinationAddress` at 500 characters should be accepted (max VarChar length)
- Float precision: `amount` fields with values like `99.995` should store and retrieve without rounding errors beyond MySQL DOUBLE precision
- Concurrent seed runs: Two parallel `prisma db seed` executions should not corrupt data (upsert handles this)
- MySQL 8 strict mode: All columns must have explicit defaults or be nullable to avoid strict mode errors

## Results

| Case | Status | Date |
|------|--------|------|
| 1 | pending | |
| 2 | pending | |
| 3 | pending | |
| 4 | pending | |
| 5 | pending | |
| 6 | pending | |
| 7 | pending | |
| 8 | pending | |
| 9 | pending | |
| 10 | pending | |
| 11 | pending | |
| 12 | pending | |
| 13 | pending | |
| 14 | pending | |
| 15 | pending | |
| 16 | pending | |
| 17 | pending | |
| 18 | pending | |

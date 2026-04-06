# Database Schema & Seed Data — Design

## Technical Decisions

**Prisma ORM with @@map for legacy compatibility**
The schema uses PascalCase model names in Prisma (e.g., `DeliveryOrder`) mapped to the legacy snake_case table names (e.g., `biz_delivery_order`) via `@@map`. Field names use camelCase in Prisma mapped to snake_case via `@map`. This gives us idiomatic TypeScript access while the physical MySQL tables remain identical to the legacy database, enabling a direct data migration path with `INSERT INTO ... SELECT` statements. Prisma's introspection was used as a reference, but the schema is hand-authored to add proper relations, indexes, and defaults that the legacy schema lacked.

**Auto-increment Int IDs over UUIDs**
The legacy system uses auto-increment integer primary keys everywhere. Switching to UUIDs would require rewriting every foreign key reference during data migration and complicate joins. We keep `Int @id @default(autoincrement())` for full backward compatibility. The `shortId` field on specific tables (UserGroup, DeliveryOrder) stores human-readable identifiers separately.

**JSON columns for flexible data**
Fields like `extraData`, `finances`, and `billingConfig` are typed as `Json?` in Prisma. The legacy system stores serialized JSON strings in TEXT columns; we upgrade these to native MySQL JSON columns for query support (`JSON_EXTRACT`). The `finances` field on `DeliveryOrder` holds the complete fee calculation snapshot (establishment fee, driver fee, platform fee, surcharges) as a JSON object, following the legacy pattern where the fee engine writes a computed blob at review time.

**Soft delete pattern via disabled/canceled fields**
Rather than a universal `deletedAt` column, the schema follows the legacy convention where specific tables have `disabledAt`/`disabledBy` or `canceledAt`/`canceledBy` fields. Orders can be canceled (not deleted), invoices can be disabled, and most entities use `disabledAt` for soft delete. This matches existing business logic expectations.

**Composite indexes for query performance**
The primary query patterns from the legacy system are: orders filtered by establishment + date range + status, invoices by establishment + status, adjustments by establishment + invoice, and payments by date range. Composite indexes are defined for these hot paths. The legacy system had no indexes beyond primary keys, which caused significant performance issues.

## Interfaces

```prisma
// packages/server/prisma/schema.prisma

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "mysql"
  url      = env("DATABASE_URL")
}

// ============================================================================
// AUTH & USERS
// ============================================================================

model UserGroup {
  id        Int       @id @default(autoincrement())
  name      String    @db.VarChar(100)
  shortId   String?   @map("short_id") @db.VarChar(36)
  role      String    @db.VarChar(50) // admin | restaurant | driver
  expireAt  DateTime? @map("expire_at")
  comment   String?   @db.Text
  extraData Json?     @map("extra_data")

  createdAt DateTime  @default(now()) @map("created_at")
  updatedAt DateTime  @updatedAt @map("updated_at")
  createdBy Int?      @map("created_by")
  updatedBy Int?      @map("updated_by")

  users                      User[]
  establishmentInUserGroups  EstablishmentInUserGroup[]

  @@map("sys_user_group")
}

model Person {
  id        Int     @id @default(autoincrement())
  firstName String  @map("first_name") @db.VarChar(100)
  lastName  String  @map("last_name") @db.VarChar(100)
  nickName  String? @map("nick_name") @db.VarChar(100)
  phone     String? @db.VarChar(50)
  email     String? @db.VarChar(150)
  extraData Json?   @map("extra_data")

  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")
  createdBy Int?     @map("created_by")
  updatedBy Int?     @map("updated_by")

  users User[]

  @@map("sys_person")
}

model User {
  id        Int     @id @default(autoincrement())
  name      String  @unique @db.VarChar(100)
  password  String  @db.VarChar(255)
  personId  Int     @map("person_id")
  groupId   Int     @map("group_id")
  extraData Json?   @map("extra_data")

  createdAt  DateTime  @default(now()) @map("created_at")
  updatedAt  DateTime  @updatedAt @map("updated_at")
  createdBy  Int?      @map("created_by")
  updatedBy  Int?      @map("updated_by")
  disabledAt DateTime? @map("disabled_at")
  disabledBy Int?      @map("disabled_by")

  person Person    @relation(fields: [personId], references: [id])
  group  UserGroup @relation(fields: [groupId], references: [id])

  driverPositions DriverPosition[]
  driverRoutes    DriverRoute[]
  deliveryOrders  DeliveryOrder[]  @relation("OrderDriver")
  adjustments     Adjustment[]
  auditLogs       AuditLog[]
  eventLogs       EventLog[]

  @@index([personId])
  @@index([groupId])
  @@map("sys_user")
}

// ============================================================================
// BUSINESS ENTITIES
// ============================================================================

model BusinessKind {
  id        Int     @id @default(autoincrement())
  name      String  @db.VarChar(100)
  code      Int     @unique
  comment   String? @db.Text
  extraData Json?   @map("extra_data")

  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")
  createdBy Int?     @map("created_by")
  updatedBy Int?     @map("updated_by")

  consortiums    Consortium[]
  establishments Establishment[]

  @@map("biz_business_kind")
}

model Consortium {
  id             Int     @id @default(autoincrement())
  name           String  @db.VarChar(200)
  email          String? @db.VarChar(150)
  phone          String? @db.VarChar(50)
  contact        String? @db.VarChar(200)
  businessKindId Int     @map("business_kind_id")
  tag            String? @db.VarChar(100)
  comment        String? @db.Text
  extraData      Json?   @map("extra_data")

  createdAt  DateTime  @default(now()) @map("created_at")
  updatedAt  DateTime  @updatedAt @map("updated_at")
  createdBy  Int?      @map("created_by")
  updatedBy  Int?      @map("updated_by")
  disabledAt DateTime? @map("disabled_at")
  disabledBy Int?      @map("disabled_by")

  businessKind               BusinessKind @relation(fields: [businessKindId], references: [id])
  establishmentInConsortiums EstablishmentInConsortium[]

  @@index([businessKindId])
  @@map("biz_consortium")
}

model Establishment {
  id              Int     @id @default(autoincrement())
  name            String  @db.VarChar(200)
  address         String? @db.VarChar(500)
  latitude        Float?
  longitude       Float?
  email           String? @db.VarChar(150)
  phone           String? @db.VarChar(50)
  deliveryZoneId  Int?    @map("delivery_zone_id")
  businessKindId  Int?    @map("business_kind_id")
  tag             String? @db.VarChar(100)
  comment         String? @db.Text
  billingConfig   Json?   @map("billing_config")
  extraData       Json?   @map("extra_data")

  createdAt  DateTime  @default(now()) @map("created_at")
  updatedAt  DateTime  @updatedAt @map("updated_at")
  createdBy  Int?      @map("created_by")
  updatedBy  Int?      @map("updated_by")
  disabledAt DateTime? @map("disabled_at")
  disabledBy Int?      @map("disabled_by")

  deliveryZone DeliveryZone? @relation(fields: [deliveryZoneId], references: [id])
  businessKind BusinessKind? @relation(fields: [businessKindId], references: [id])

  establishmentInConsortiums    EstablishmentInConsortium[]
  establishmentInUserGroups     EstablishmentInUserGroup[]
  establishmentInDeliveryZones  EstablishmentInDeliveryZone[]
  deliveryOrders                DeliveryOrder[]
  invoices                      Invoice[]
  adjustments                   Adjustment[]
  paymentMethodByEstablishments PaymentMethodByEstablishment[]

  @@index([deliveryZoneId])
  @@index([businessKindId])
  @@map("biz_establishment")
}

model DeliveryZone {
  id        Int     @id @default(autoincrement())
  name      String  @db.VarChar(200)
  address   String? @db.VarChar(500)
  polygon   Json?
  extraData Json?   @map("extra_data")

  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")
  createdBy Int?     @map("created_by")
  updatedBy Int?     @map("updated_by")

  establishments                Establishment[]
  deliveryOrders                DeliveryOrder[]
  establishmentInDeliveryZones  EstablishmentInDeliveryZone[]

  @@map("biz_delivery_zone")
}

// ============================================================================
// JOIN TABLES
// ============================================================================

model EstablishmentInConsortium {
  establishmentId Int @map("establishment_id")
  consortiumId    Int @map("consortium_id")

  createdAt DateTime @default(now()) @map("created_at")

  establishment Establishment @relation(fields: [establishmentId], references: [id], onDelete: Cascade)
  consortium    Consortium    @relation(fields: [consortiumId], references: [id], onDelete: Cascade)

  @@id([establishmentId, consortiumId])
  @@map("biz_establishment_in_consortium")
}

model EstablishmentInUserGroup {
  establishmentId Int @map("establishment_id")
  userGroupId     Int @map("user_group_id")

  createdAt DateTime @default(now()) @map("created_at")

  establishment Establishment @relation(fields: [establishmentId], references: [id], onDelete: Cascade)
  userGroup     UserGroup     @relation(fields: [userGroupId], references: [id], onDelete: Cascade)

  @@id([establishmentId, userGroupId])
  @@map("biz_establishment_in_user_group")
}

model EstablishmentInDeliveryZone {
  establishmentId Int @map("establishment_id")
  deliveryZoneId  Int @map("delivery_zone_id")

  createdAt DateTime @default(now()) @map("created_at")

  establishment Establishment @relation(fields: [establishmentId], references: [id], onDelete: Cascade)
  deliveryZone  DeliveryZone  @relation(fields: [deliveryZoneId], references: [id], onDelete: Cascade)

  @@id([establishmentId, deliveryZoneId])
  @@map("biz_establishment_in_delivery_zone")
}

// ============================================================================
// ORDERS & DELIVERY
// ============================================================================

model DeliveryOrder {
  id                      Int       @id @default(autoincrement())
  shortId                 String?   @map("short_id") @db.VarChar(36)
  businessKindCode        Int       @map("business_kind_code")
  statusCode              Int       @default(400) @map("status_code")
  statusDescription       String?   @map("status_description") @db.VarChar(200)
  saleOrderId             String?   @map("sale_order_id") @db.VarChar(50)
  originId                String?   @map("origin_id") @db.VarChar(50)
  destinationAddress      String?   @map("destination_address") @db.VarChar(500)
  destinationPhone        String?   @map("destination_phone") @db.VarChar(50)
  customerName            String?   @map("customer_name") @db.VarChar(200)
  establishmentId         Int?      @map("establishment_id")
  deliveryZoneId          Int?      @map("delivery_zone_id")
  driverId                Int?      @map("driver_id")
  driverRouteId           Int?      @map("driver_route_id")
  deliveryAt              DateTime? @map("delivery_at")
  ticketId                String?   @map("ticket_id") @db.VarChar(50)
  ticket                  String?   @db.Text
  payrollId               Int?      @map("payroll_id")
  invoiceId               Int?      @map("invoice_id")
  finances                Json?
  extraData               Json?     @map("extra_data")
  comment                 String?   @db.Text
  tag                     String?   @db.VarChar(100)
  orderMiles              Float?    @map("order_miles")
  extraMilesEstablishment Float?    @map("extra_miles_establishment")
  extraMilesDriver        Float?    @map("extra_miles_driver")
  qtyMeals                Int?      @map("qty_meals")
  mealsDelivered          Int?      @map("meals_delivered")
  cateringPersons         Int?      @map("catering_persons")

  createdAt  DateTime  @default(now()) @map("created_at")
  updatedAt  DateTime  @updatedAt @map("updated_at")
  createdBy  Int?      @map("created_by")
  updatedBy  Int?      @map("updated_by")
  canceledAt DateTime? @map("canceled_at")
  canceledBy Int?      @map("canceled_by")
  disabledAt DateTime? @map("disabled_at")
  disabledBy Int?      @map("disabled_by")

  establishment Establishment? @relation(fields: [establishmentId], references: [id])
  deliveryZone  DeliveryZone?  @relation(fields: [deliveryZoneId], references: [id])
  driver        User?          @relation("OrderDriver", fields: [driverId], references: [id])
  invoice       Invoice?       @relation(fields: [invoiceId], references: [id])
  payroll       Payroll?       @relation(fields: [payrollId], references: [id])

  orderPayments DeliveryOrderPayment[]
  orderTips     DeliveryOrderTip[]
  statusHistory DeliveryOrderStatusHistory[]

  @@index([establishmentId])
  @@index([driverId])
  @@index([statusCode])
  @@index([deliveryAt])
  @@index([invoiceId])
  @@index([payrollId])
  @@index([businessKindCode])
  @@index([establishmentId, statusCode, deliveryAt])
  @@map("biz_delivery_order")
}

model DeliveryOrderPayment {
  id              Int     @id @default(autoincrement())
  deliveryOrderId Int     @map("delivery_order_id")
  amount          Float   @default(0)
  paymentMethodId Int?    @map("payment_method_id")
  reference       String? @db.VarChar(200)
  comment         String? @db.Text
  extraData       Json?   @map("extra_data")

  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")
  createdBy Int?     @map("created_by")
  updatedBy Int?     @map("updated_by")

  deliveryOrder DeliveryOrder @relation(fields: [deliveryOrderId], references: [id], onDelete: Cascade)
  paymentMethod PaymentMethod? @relation(fields: [paymentMethodId], references: [id])

  @@index([deliveryOrderId])
  @@map("biz_delivery_order_payment")
}

model DeliveryOrderTip {
  id              Int     @id @default(autoincrement())
  deliveryOrderId Int     @map("delivery_order_id")
  amount          Float   @default(0)
  paymentMethodId Int?    @map("payment_method_id")
  comment         String? @db.Text
  extraData       Json?   @map("extra_data")

  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")
  createdBy Int?     @map("created_by")
  updatedBy Int?     @map("updated_by")

  deliveryOrder DeliveryOrder @relation(fields: [deliveryOrderId], references: [id], onDelete: Cascade)
  paymentMethod PaymentMethod? @relation(fields: [paymentMethodId], references: [id])

  @@index([deliveryOrderId])
  @@map("biz_delivery_order_tip")
}

model DeliveryOrderStatusHistory {
  id              Int    @id @default(autoincrement())
  deliveryOrderId Int    @map("delivery_order_id")
  fromStatus      Int    @map("from_status")
  toStatus        Int    @map("to_status")
  comment         String? @db.Text
  extraData       Json?  @map("extra_data")

  createdAt DateTime @default(now()) @map("created_at")
  createdBy Int?     @map("created_by")

  deliveryOrder DeliveryOrder @relation(fields: [deliveryOrderId], references: [id], onDelete: Cascade)

  @@index([deliveryOrderId])
  @@map("biz_delivery_order_status_history")
}

// ============================================================================
// FINANCIAL
// ============================================================================

model Invoice {
  id               Int       @id @default(autoincrement())
  number           String    @db.VarChar(50)
  establishmentId  Int       @map("establishment_id")
  amount           Float     @default(0)
  fee              Float     @default(0)
  feeOdin          Float     @default(0) @map("fee_odin")
  tip              Float     @default(0)
  squareUp         Float     @default(0) @map("square_up")
  balance          Float     @default(0)
  fromDate         DateTime? @map("from_date")
  toDate           DateTime? @map("to_date")
  businessKindCode Int?      @map("business_kind_code")
  status           String    @default("pending") @db.VarChar(50)
  extraData        Json?     @map("extra_data")

  createdAt  DateTime  @default(now()) @map("created_at")
  updatedAt  DateTime  @updatedAt @map("updated_at")
  createdBy  Int?      @map("created_by")
  updatedBy  Int?      @map("updated_by")
  paidAt     DateTime? @map("paid_at")
  paidBy     Int?      @map("paid_by")
  disabledAt DateTime? @map("disabled_at")
  disabledBy Int?      @map("disabled_by")

  establishment Establishment @relation(fields: [establishmentId], references: [id])

  deliveryOrders  DeliveryOrder[]
  paymentInvoices PaymentInvoice[]
  adjustments     Adjustment[]

  @@index([establishmentId])
  @@index([status])
  @@index([establishmentId, status])
  @@map("biz_invoice")
}

model Payment {
  id        Int     @id @default(autoincrement())
  amount    Float   @default(0)
  reference String? @db.VarChar(200)
  comment   String? @db.Text
  extraData Json?   @map("extra_data")

  createdAt  DateTime  @default(now()) @map("created_at")
  updatedAt  DateTime  @updatedAt @map("updated_at")
  createdBy  Int?      @map("created_by")
  updatedBy  Int?      @map("updated_by")
  disabledAt DateTime? @map("disabled_at")
  disabledBy Int?      @map("disabled_by")

  paymentInvoices PaymentInvoice[]

  @@map("biz_payment")
}

model PaymentInvoice {
  id        Int   @id @default(autoincrement())
  paymentId Int   @map("payment_id")
  invoiceId Int   @map("invoice_id")
  amount    Float @default(0)
  extraData Json? @map("extra_data")

  createdAt DateTime @default(now()) @map("created_at")

  payment Payment @relation(fields: [paymentId], references: [id], onDelete: Cascade)
  invoice Invoice @relation(fields: [invoiceId], references: [id])

  paymentInvoiceMethods PaymentInvoiceMethod[]

  @@index([paymentId])
  @@index([invoiceId])
  @@map("biz_payment_invoice")
}

model PaymentInvoiceMethod {
  id               Int   @id @default(autoincrement())
  paymentInvoiceId Int   @map("payment_invoice_id")
  paymentMethodId  Int   @map("payment_method_id")
  amount           Float @default(0)
  extraData        Json? @map("extra_data")

  createdAt DateTime @default(now()) @map("created_at")

  paymentInvoice PaymentInvoice @relation(fields: [paymentInvoiceId], references: [id], onDelete: Cascade)
  paymentMethod  PaymentMethod  @relation(fields: [paymentMethodId], references: [id])

  @@index([paymentInvoiceId])
  @@map("biz_payment_invoice_method")
}

model PaymentMethod {
  id        Int     @id @default(autoincrement())
  name      String  @unique @db.VarChar(100)
  comment   String? @db.Text
  extraData Json?   @map("extra_data")

  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  orderPayments                DeliveryOrderPayment[]
  orderTips                    DeliveryOrderTip[]
  paymentInvoiceMethods        PaymentInvoiceMethod[]
  paymentMethodByEstablishments PaymentMethodByEstablishment[]

  @@map("biz_payment_method")
}

model PaymentMethodByEstablishment {
  id              Int  @id @default(autoincrement())
  paymentMethodId Int  @map("payment_method_id")
  establishmentId Int  @map("establishment_id")
  enabled         Boolean @default(true)
  extraData       Json?   @map("extra_data")

  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  paymentMethod PaymentMethod @relation(fields: [paymentMethodId], references: [id])
  establishment Establishment @relation(fields: [establishmentId], references: [id])

  @@unique([paymentMethodId, establishmentId])
  @@index([establishmentId])
  @@map("biz_payment_method_by_establishment")
}

// ============================================================================
// ADJUSTMENTS
// ============================================================================

model Adjustment {
  id                  Int       @id @default(autoincrement())
  adjustmentConceptId Int       @map("adjustment_concept_id")
  description         String?   @db.VarChar(500)
  detail              String?   @db.Text
  type                Int       @default(0) // 0 = Additional, 1 = Discount
  amount              Float     @default(0)
  applyAt             DateTime? @map("apply_at")
  userId              Int?      @map("user_id")
  establishmentId     Int?      @map("establishment_id")
  businessKindCode    Int?      @map("business_kind_code")
  invoiceId           Int?      @map("invoice_id")
  payrollId           Int?      @map("payroll_id")
  comment             String?   @db.Text
  tag                 String?   @db.VarChar(100)
  extraData           Json?     @map("extra_data")

  createdAt  DateTime  @default(now()) @map("created_at")
  updatedAt  DateTime  @updatedAt @map("updated_at")
  createdBy  Int?      @map("created_by")
  updatedBy  Int?      @map("updated_by")
  disabledAt DateTime? @map("disabled_at")
  disabledBy Int?      @map("disabled_by")

  adjustmentConcept AdjustmentConcept @relation(fields: [adjustmentConceptId], references: [id])
  user              User?             @relation(fields: [userId], references: [id])
  establishment     Establishment?    @relation(fields: [establishmentId], references: [id])
  invoice           Invoice?          @relation(fields: [invoiceId], references: [id])
  payroll           Payroll?          @relation(fields: [payrollId], references: [id])

  @@index([establishmentId])
  @@index([invoiceId])
  @@index([userId])
  @@index([adjustmentConceptId])
  @@index([establishmentId, invoiceId])
  @@map("biz_adjustment")
}

model AdjustmentConcept {
  id            Int     @id @default(autoincrement())
  name          String  @db.VarChar(200)
  defaultAmount Float?  @default(0) @map("default_amount")
  tag           String? @db.VarChar(100) // e.g., "#ByHour#"
  comment       String? @db.Text
  extraData     Json?   @map("extra_data")

  createdAt  DateTime  @default(now()) @map("created_at")
  updatedAt  DateTime  @updatedAt @map("updated_at")
  createdBy  Int?      @map("created_by")
  updatedBy  Int?      @map("updated_by")
  disabledAt DateTime? @map("disabled_at")
  disabledBy Int?      @map("disabled_by")

  adjustments Adjustment[]

  @@map("biz_adjustment_concept")
}

// ============================================================================
// DRIVERS
// ============================================================================

model DriverPosition {
  id        Int      @id @default(autoincrement())
  userId    Int      @map("user_id")
  latitude  Float
  longitude Float
  heading   Float?
  speed     Float?
  extraData Json?    @map("extra_data")

  createdAt DateTime @default(now()) @map("created_at")

  user User @relation(fields: [userId], references: [id])

  @@index([userId])
  @@index([createdAt])
  @@map("biz_driver_position")
}

model DriverRoute {
  id             Int       @id @default(autoincrement())
  userId         Int       @map("user_id")
  name           String?   @db.VarChar(200)
  startedAt      DateTime? @map("started_at")
  completedAt    DateTime? @map("completed_at")
  totalMiles     Float?    @map("total_miles")
  totalDeliveries Int?     @map("total_deliveries")
  extraData      Json?     @map("extra_data")

  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  user User @relation(fields: [userId], references: [id])

  @@index([userId])
  @@map("biz_driver_route")
}

// ============================================================================
// PAYROLL
// ============================================================================

model Payroll {
  id               Int       @id @default(autoincrement())
  driverId         Int       @map("driver_id")
  fromDate         DateTime? @map("from_date")
  toDate           DateTime? @map("to_date")
  totalAmount      Float     @default(0) @map("total_amount")
  totalFee         Float     @default(0) @map("total_fee")
  totalTip         Float     @default(0) @map("total_tip")
  totalAdjustment  Float     @default(0) @map("total_adjustment")
  totalDeliveries  Int       @default(0) @map("total_deliveries")
  businessKindCode Int?      @map("business_kind_code")
  status           String    @default("pending") @db.VarChar(50)
  extraData        Json?     @map("extra_data")
  comment          String?   @db.Text

  createdAt  DateTime  @default(now()) @map("created_at")
  updatedAt  DateTime  @updatedAt @map("updated_at")
  createdBy  Int?      @map("created_by")
  updatedBy  Int?      @map("updated_by")
  paidAt     DateTime? @map("paid_at")
  paidBy     Int?      @map("paid_by")
  disabledAt DateTime? @map("disabled_at")
  disabledBy Int?      @map("disabled_by")

  deliveryOrders DeliveryOrder[]
  adjustments    Adjustment[]

  @@index([driverId])
  @@index([status])
  @@map("biz_payroll")
}

// ============================================================================
// AUDIT & SYSTEM
// ============================================================================

model AuditLog {
  id         Int    @id @default(autoincrement())
  entityName String @map("entity_name") @db.VarChar(100)
  entityId   Int    @map("entity_id")
  action     String @db.VarChar(50) // create | update | delete | status_change
  dataBefore Json?  @map("data_before")
  dataAfter  Json?  @map("data_after")
  userId     Int?   @map("user_id")
  ipAddress  String? @map("ip_address") @db.VarChar(50)

  createdAt DateTime @default(now()) @map("created_at")

  user User? @relation(fields: [userId], references: [id])

  @@index([entityName, entityId])
  @@index([userId])
  @@index([createdAt])
  @@map("sys_audit_log")
}

model EventLog {
  id        Int     @id @default(autoincrement())
  level     String  @db.VarChar(20) // info | warn | error | debug
  category  String  @db.VarChar(100) // rpc | auth | ai | system
  message   String  @db.Text
  data      Json?
  userId    Int?    @map("user_id")
  requestId String? @map("request_id") @db.VarChar(36)

  createdAt DateTime @default(now()) @map("created_at")

  user User? @relation(fields: [userId], references: [id])

  @@index([level])
  @@index([category])
  @@index([createdAt])
  @@map("sys_event_log")
}
```

```typescript
// packages/server/prisma/seed.ts — interface / expected shape

interface SeedData {
  businessKinds: Array<{
    name: string;
    code: number; // 100, 200, 300, 400
    comment: string;
  }>;
  paymentMethods: Array<{
    name: string; // Cash, Credit Card, Debit Card, Check, Online, Zelle, Venmo
  }>;
  adminGroup: {
    name: string;   // "Administrators"
    shortId: string; // "ADM"
    role: string;    // "admin"
  };
  adminPerson: {
    firstName: string; // "System"
    lastName: string;  // "Administrator"
    email: string;     // "admin@weknock.com"
  };
  adminUser: {
    name: string;     // "s.admin"
    password: string; // bcrypt hash of "admin123"
  };
  miamiDadeZone: {
    name: string;    // "Miami-Dade"
    address: string; // "Miami-Dade County, FL"
    polygon: object; // GeoJSON polygon of Miami-Dade boundaries
  };
}
```

## File Structure

| File | Action | Description |
|------|--------|-------------|
| `packages/server/prisma/schema.prisma` | create | Complete Prisma schema with all 27 models, relations, indexes, and `@@map` directives |
| `packages/server/prisma/seed.ts` | create | Idempotent seed script using `prisma.*.upsert()` for business kinds, payment methods, admin user, and Miami-Dade zone |
| `packages/server/package.json` | modify | Add `"prisma": { "seed": "ts-node prisma/seed.ts" }` configuration |
| `packages/server/src/database/client.ts` | create | Prisma client singleton initialization with logging configuration |
| `.env.example` | modify | Add `DATABASE_URL="mysql://root:password@localhost:3306/odin"` |

## Discarded Alternatives

**Prisma introspection from legacy database**
We considered running `prisma db pull` against the production `odin` database to auto-generate the schema. This was rejected because the legacy schema has no foreign keys defined (all relationships are implicit via convention), no indexes, inconsistent column naming, and several TEXT columns that should be JSON. A hand-authored schema gives us proper relations, correct types, and indexes from day one.

**UUID primary keys**
Switching to UUIDs would provide globally unique identifiers and prevent ID enumeration. Rejected because every existing record in the legacy database uses auto-increment IDs, and every foreign key reference (orders -> establishments, invoices -> orders, etc.) uses integer matching. The migration cost outweighs the benefits for this system's scale.

**Drizzle ORM**
Drizzle's SQL-closer approach was appealing for complex financial queries. Rejected because Prisma's migration system, `db pull` for legacy reference, and auto-generated typed client provide more value for this project's SDD methodology where the schema serves as specification.

# Establishments — CRUD

## Status
- [ ] Requirement (this document)
- [ ] Design
- [ ] Implementation
- [ ] Tests

## Description

Establishments represent the restaurants and businesses that use the delivery service. Each establishment has contact information, geographic coordinates, a delivery zone assignment, a business kind classification, and a billing configuration JSON that defines fee structures per business kind. Administrators manage establishments through a paginated list page with search, and a detailed dialog that includes a tabbed billing configuration editor. The billing config drives fee calculations for all orders placed through that establishment.

## Acceptance Criteria

- [ ] `establishments.search` returns a paginated list of active establishments filtered by optional `search` string matching name, address, email, or phone
- [ ] `establishments.search` supports `page` and `pageSize` parameters with a default page size of 100
- [ ] `establishments.getById` returns a single establishment with all fields including `billingConfig`
- [ ] `establishments.create` creates a new establishment with all required fields: `name`, `address`, `lat`, `lng`, `email`, `phone`, `deliveryZoneId`, `businessKindId`, `billingConfig`
- [ ] `establishments.update` updates any subset of fields by `id`
- [ ] `establishments.disable` soft-disables an establishment by setting `disabledAt` and `disabledBy`
- [ ] The `billingConfig` JSON is validated against a schema that includes: `onDemand.fee`, `exclusive.fee`, `catering.person`, `catering.brake` configs, `onRoute.fee`, `extraMilesPrice`, `distanceOutTown`, and `driver.minimumEarning`
- [ ] The UI displays a paginated table with columns: name, address, business kind, delivery zone, phone, email
- [ ] The UI dialog includes a billing config editor with tabs for each business kind (On-Demand, Exclusive, Catering, On-Route)
- [ ] Search input filters across name, address, email, and phone
- [ ] Invalid `deliveryZoneId` or `businessKindId` references are rejected with validation errors
- [ ] Disabled establishments are excluded from search results by default
- [ ] All create/update/disable operations require admin role

## Constraints

- Default pagination: page 1, pageSize 100; maximum pageSize is 500
- The `billingConfig` is stored as a JSON column (`billing_config`) in MySQL; no separate billing tables
- Latitude must be between -90 and 90; longitude must be between -180 and 180
- The `deliveryZoneId` and `businessKindId` must reference existing, non-disabled records
- Search must be case-insensitive across name, address, email, and phone using Prisma `OR` + `contains`
- The billing config structure must support future extension (new business kinds or fee fields) without schema migration

## Dependencies

- `specs/02_business_kind/` — Provides business kind reference data for the `businessKindId` foreign key
- `specs/02_delivery_zones/` — Provides delivery zone reference data for the `deliveryZoneId` foreign key
- `specs/01_auth_middleware/` — Enforces admin-only access on create/update/disable operations
- `specs/00_database/` — Provides the `Establishment` Prisma model (`biz_establishment` table)
- `specs/00_rpc_engine/` — Provides RPC method registration and handler types

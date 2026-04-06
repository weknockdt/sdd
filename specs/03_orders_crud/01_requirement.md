# Orders CRUD

## Status
- [ ] Requirement (this document)
- [ ] Design
- [ ] Implementation
- [ ] Tests

## Description

The orders module provides the core CRUD operations for delivery orders in WeKnock Finances v2. Users can search orders with flexible filtering (by address, driver, phone, ticket, customer, status, establishment, and more), view full order details including related entities (establishment, driver, payments, tips, status history, audit log), create new orders with establishment and business kind assignment, and update existing orders with audit trail tracking. Restaurant-role users are automatically restricted to viewing only orders belonging to their linked establishments, enforced server-side via the user group's establishment associations.

## Acceptance Criteria

- [ ] RPC method `orders.search` accepts `{ page, pageSize, searchBy?, searchValue?, businessKindCode?, statusCode?, date?, establishmentId? }` and returns paginated results with 50 items per page default
- [ ] `orders.search` supports 10 search fields: address, driver, comment, establishment, phone, status, ticket, customer, id, system
- [ ] `orders.search` filters by `businessKindCode` when provided (100, 200, 300, 400)
- [ ] `orders.search` filters by `statusCode` when provided (400, 500, 600, 1100-1400)
- [ ] `orders.search` filters by `date` (delivery date) when provided
- [ ] `orders.search` filters by `establishmentId` when provided
- [ ] Restaurant-role users calling `orders.search` only see orders for establishments linked to their user group, enforced server-side via `biz_establishment_in_user_group`
- [ ] RPC method `orders.getById` accepts `{ id }` and returns the full order with nested establishment, driver (person), businessKind, payments, tips, statusHistory, and auditLog
- [ ] `orders.getById` respects restaurant-role establishment filtering (returns unauthorized if order belongs to a different establishment)
- [ ] RPC method `orders.create` accepts `{ businessKindCode, establishmentId, deliveryZoneId?, destinationAddress, destinationPhone?, customerName?, ticket?, comment?, orderMiles?, qtyMeals?, cateringPersons?, finances? }` and creates a new order
- [ ] `orders.create` sets initial status to 400 ("Processing")
- [ ] `orders.create` sets the tag field to `#Created_from_Finanzas_V2#`
- [ ] `orders.create` creates an initial status history entry with status 400 and the creating user's ID
- [ ] `orders.create` returns the full created order (same shape as `orders.getById`)
- [ ] RPC method `orders.update` accepts `{ id, ...fields }` and updates the specified order fields
- [ ] `orders.update` rejects updates when the order status is 600 (Invoiced) with `RpcError.forbidden`
- [ ] `orders.update` creates an audit log entry recording the old and new values for each changed field
- [ ] All four methods validate input parameters using Zod schemas from `@finanzas/shared`
- [ ] All four methods require authentication; `orders.create` and `orders.update` require admin or restaurant role

## Constraints

- Pagination default is 50 items per page; maximum allowed `pageSize` is 200
- Search queries must execute in under 500ms for normal datasets (< 50,000 orders)
- The `finances` field is stored as a JSON column in MySQL and must be typed as `OrderFinances | null`
- Restaurant-role filtering must be applied at the database query level (not post-filter) to avoid loading unauthorized data into memory
- Status codes follow the legacy convention: 400 (Processing), 500 (Reviewed), 600 (Invoiced), BusinessKindCode+1000 for canceled (1100, 1200, 1300, 1400)
- The `tag` field is a varchar storing hashtag strings from the legacy system; new orders always get `#Created_from_Finanzas_V2#`
- Audit log entries must capture the acting user's ID, timestamp, entity type, entity ID, action, and JSON diff of old/new values

## Dependencies

- `specs/02_establishments/` — Provides establishment data, billing config, and the `biz_establishment_in_user_group` linking table for restaurant-role filtering
- `specs/02_drivers/` — Provides driver (person) data for order assignment and search-by-driver functionality
- `specs/00_rpc_engine/` — JSON-RPC engine for method registration and `RpcContext` with userId/role
- `specs/00_database/` — Prisma schema with `biz_delivery_order`, `biz_delivery_order_payment`, `biz_delivery_order_tip`, `biz_delivery_order_status_history`, `sys_audit_log` models
- `specs/01_auth_middleware/` — Role-based access control for method-level permissions

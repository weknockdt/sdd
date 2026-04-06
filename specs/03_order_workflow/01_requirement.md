# Order Workflow & Status Transitions

## Status
- [ ] Requirement (this document)
- [ ] Design
- [ ] Implementation
- [ ] Tests

## Description

The order workflow module implements the complete order status lifecycle with all legacy business rules ported from the Java system. It governs status transitions (Processing to Reviewed to Invoiced, and cancellation from any non-invoiced status), enforces validation prerequisites before review (driver assigned, payment exists, ticket present), triggers fee calculation during the review step, and implements the legacy authorization password system for exceptional operations (overriding fees, modifying old orders). All transitions are audit-logged with before/after data snapshots. Role-based restrictions ensure restaurant users cannot modify fees, assignments, or catering fields, and driver users have read-only access.

## Acceptance Criteria

- [ ] RPC method `orders.review` accepts `{ orderId }` and transitions the order from Processing (400) to Reviewed (500)
- [ ] `orders.review` validates that a driver is assigned to the order before allowing transition
- [ ] `orders.review` validates that at least one active payment exists on the order
- [ ] `orders.review` validates that a ticket number is present on the order
- [ ] `orders.review` triggers fee calculation via the fee calculator and stores the resulting OrderFinances on the order
- [ ] `orders.review` sets the order tag to `#Reviewed#`
- [ ] `orders.review` creates a status history entry with status 500, timestamp, and user ID
- [ ] `orders.review` rejects if the order is not in Processing (400) status
- [ ] RPC method `orders.cancel` accepts `{ orderId, reason? }` and transitions the order to canceled status (businessKindCode + 1000)
- [ ] `orders.cancel` works from any status except 600 (Invoiced) — cannot cancel invoiced orders
- [ ] `orders.cancel` sets `canceledBy` to the current user's ID and `canceledAt` to current timestamp
- [ ] `orders.cancel` creates a status history entry and audit log entry with the cancellation reason
- [ ] Authorization password `#aprovemorefee#` is required when feeOrderDriver exceeds feeOrder times 1.25
- [ ] Authorization password `#aprovelessfee#` is required when the user manually lowers the fee below the calculated fee
- [ ] Authorization password `#icanmanipulateoldorders#` is required when modifying orders from previous dates (not today)
- [ ] RPC method `orders.authorize` accepts `{ orderId, password, action }` and validates the authorization password for the requested action
- [ ] All status transitions are logged in `sys_audit_log` with entity type "delivery_order", old status, new status, and user ID
- [ ] Restaurant-role users cannot modify: driverId, fees, feeOrderDriver, compensation, catering-specific fields
- [ ] Driver-role users have read-only access to all order workflow methods (all mutations rejected)
- [ ] The `orders.review` method returns the updated order detail (same shape as `orders.getById`)

## Constraints

- Status transitions are strictly ordered: 400 → 500 → 600 (invoicing is handled in Phase 4); cancellation is allowed from 400 or 500
- The fee calculation during review must use the latest billing config from the establishment, not a cached version
- Authorization passwords are hardcoded strings matching the legacy system; they are not user passwords
- Audit log entries must include the complete old and new order state as JSON (not just the changed fields)
- The cancellation status code is computed as `businessKindCode + 1000` (On-Demand 100 → 1100, Exclusive 200 → 1200, Catering 300 → 1300, On-Route 400 → 1400)
- All workflow operations must complete in under 1000ms including fee calculation and database writes
- The `canceledBy` and `canceledAt` fields are on the order record itself (denormalized for query efficiency)

## Dependencies

- `specs/03_fee_calculator/` — Fee calculation engine called during the review transition to compute order finances
- `specs/03_order_payments/` — Payment existence validation for the review step; totalPayments and totalTips for fee calculation input
- `specs/03_orders_crud/` — Order data model, getById for returning updated orders, audit log utility
- `specs/02_establishments/` — Establishment billing config loaded during fee calculation
- `specs/01_auth_middleware/` — Role-based access control and RpcContext with userId and role

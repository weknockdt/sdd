# Order Payments & Tips

## Status
- [ ] Requirement (this document)
- [ ] Design
- [ ] Implementation
- [ ] Tests

## Description

The order payments module manages payment and tip records attached to individual delivery orders. Users can add multiple payments to an order using different payment methods (cash, card, Zelle, etc.) to support split payment scenarios, and can add tips for drivers. Payments and tips can be soft-deleted as long as the order has not been invoiced. The module enforces that the total payment amount matches the order's expected amount, and provides the payment/tip totals that feed into the fee calculator for compensation and brake-based calculations.

## Acceptance Criteria

- [ ] RPC method `orders.addPayment` accepts `{ orderId, method, amount, detail? }` and creates a new payment record on the order
- [ ] `orders.addPayment` rejects if the order status is 600 (Invoiced) with `RpcError.forbidden`
- [ ] `orders.addPayment` validates that `amount` is a positive number greater than 0
- [ ] `orders.addPayment` validates that `method` is a recognized payment method string
- [ ] `orders.addPayment` returns the created payment record with id, method, amount, detail, createdAt
- [ ] RPC method `orders.removePayment` accepts `{ paymentId }` and soft-deletes the payment (sets `deletedAt` timestamp)
- [ ] `orders.removePayment` rejects if the order status is 600 (Invoiced) with `RpcError.forbidden`
- [ ] `orders.removePayment` returns success confirmation
- [ ] RPC method `orders.addTip` accepts `{ orderId, method, amount, detail? }` and creates a new tip record on the order
- [ ] `orders.addTip` validates that `amount` is a positive number greater than 0
- [ ] `orders.addTip` returns the created tip record with id, method, amount, detail, createdAt
- [ ] RPC method `orders.removeTip` accepts `{ tipId }` and soft-deletes the tip (sets `deletedAt` timestamp)
- [ ] `orders.removeTip` returns success confirmation
- [ ] Split payment support: multiple payments with different methods can coexist on a single order
- [ ] Payment total validation: a warning is returned (not an error) when the sum of active payments does not equal the order amount, allowing the user to correct before review
- [ ] All four methods require authentication; admin and restaurant roles can manage payments/tips
- [ ] Soft-deleted payments and tips are excluded from totals but remain in the database for audit purposes

## Constraints

- Payment amounts must be positive numbers with at most 2 decimal places
- Tip amounts must be positive numbers with at most 2 decimal places
- Soft delete uses a `deletedAt` timestamp column; never physically delete payment/tip records
- The `method` field must correspond to an active entry in `biz_payment_method` (or a hardcoded list of accepted methods: cash, card, check, zelle, venmo, online, other)
- Payment and tip operations must be atomic — if the insert fails, no partial state should exist
- The `detail` field is an optional free-text string (max 500 characters) for notes like check numbers or transaction IDs

## Dependencies

- `specs/03_orders_crud/` — Provides the order data model, order status checks, and the base `orders.*` RPC namespace
- `specs/00_database/` — Prisma schema with `biz_delivery_order_payment` and `biz_delivery_order_tip` models
- `specs/01_auth_middleware/` — Role-based access control for payment/tip operations

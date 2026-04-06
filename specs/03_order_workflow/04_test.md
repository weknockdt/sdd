# Order Workflow & Status Transitions — Tests

## Test Cases

### Case 1: orders.review transitions Processing to Reviewed
- **Input:** `orders.review({ orderId: 1 })` for an order with statusCode=400, driverId set, at least 1 payment, and ticket present
- **Expected:** Returns updated order with statusCode=500, tag="#Reviewed#", finances populated with calculated fees
- **Type:** integration

### Case 2: orders.review rejects when status is not 400
- **Input:** `orders.review({ orderId: 1 })` for an order with statusCode=500 (already reviewed)
- **Expected:** Throws `RpcError` with code -32003 (forbidden), message includes "Must be Processing (400)"
- **Type:** integration

### Case 3: orders.review rejects when no driver assigned
- **Input:** `orders.review({ orderId: 1 })` for an order with driverId=null, status=400
- **Expected:** Throws `RpcError` with message "Cannot review: no driver assigned"
- **Type:** integration

### Case 4: orders.review rejects when no payments exist
- **Input:** `orders.review({ orderId: 1 })` for an order with status=400, driver assigned, but 0 active payments
- **Expected:** Throws `RpcError` with message "Cannot review: at least one payment is required"
- **Type:** integration

### Case 5: orders.review rejects when ticket is missing
- **Input:** `orders.review({ orderId: 1 })` for an order with status=400, driver assigned, payments exist, but ticket=null
- **Expected:** Throws `RpcError` with message "Cannot review: ticket number is required"
- **Type:** integration

### Case 6: orders.review calculates fees and stores OrderFinances
- **Input:** `orders.review({ orderId: 1 })` for a BK 100 order with establishment billingConfig `{ fee: 8.50, feeDriver: 5.00, ... }` and 1 payment of $25
- **Expected:** Returned order has `finances.feeOrder: 8.50`, `finances.feeOrderDriver: 5.00`, `finances.feeKK: 3.50`
- **Type:** integration

### Case 7: orders.review creates status history entry
- **Input:** `orders.review({ orderId: 1 })` successfully
- **Expected:** A new entry in `biz_delivery_order_status_history` with statusCode=500, userId=current user, tag="#Reviewed#"
- **Type:** integration

### Case 8: orders.review creates audit log entry
- **Input:** `orders.review({ orderId: 1 })` successfully
- **Expected:** A new entry in `sys_audit_log` with entityType="delivery_order", entityId=1, action="review", oldData containing statusCode=400, newData containing statusCode=500 and finances
- **Type:** integration

### Case 9: orders.review with soft-deleted payments only rejects
- **Input:** Order has 2 payments, both soft-deleted (deletedAt set). Call `orders.review`.
- **Expected:** Throws `RpcError` "Cannot review: at least one payment is required" (soft-deleted payments are not counted)
- **Type:** integration

### Case 10: orders.cancel from Processing (400) succeeds
- **Input:** `orders.cancel({ orderId: 1, reason: "Customer no-show" })` for a BK 100 order in status 400
- **Expected:** Returns order with statusCode=1100 (100+1000), canceledBy=current userId, canceledAt set
- **Type:** integration

### Case 11: orders.cancel from Reviewed (500) succeeds
- **Input:** `orders.cancel({ orderId: 1 })` for a BK 200 order in status 500
- **Expected:** Returns order with statusCode=1200 (200+1000)
- **Type:** integration

### Case 12: orders.cancel from Invoiced (600) rejects
- **Input:** `orders.cancel({ orderId: 1 })` for an order with statusCode=600
- **Expected:** Throws `RpcError` with code -32003 (forbidden), message "Cannot cancel an invoiced order"
- **Type:** integration

### Case 13: orders.cancel computes correct cancel status per business kind
- **Input:** Cancel orders with BK 100, 200, 300, 400 respectively
- **Expected:** Cancel statuses are 1100, 1200, 1300, 1400 respectively
- **Type:** integration

### Case 14: orders.cancel stores reason in status history
- **Input:** `orders.cancel({ orderId: 1, reason: "Duplicate order" })` successfully
- **Expected:** Status history entry has description="Duplicate order", tag="#Canceled#"
- **Type:** integration

### Case 15: orders.cancel creates audit log entry
- **Input:** `orders.cancel({ orderId: 1 })` successfully
- **Expected:** Audit log entry with action="cancel", oldData has previous statusCode, newData has cancel status and canceledBy/canceledAt
- **Type:** integration

### Case 16: orders.authorize with correct password returns true
- **Input:** `orders.authorize({ orderId: 1, password: "#aprovemorefee#", action: "approve_more_fee" })`
- **Expected:** Returns `true`. Redis key `auth:order:1:approve_more_fee` is set with 5-minute TTL.
- **Type:** integration

### Case 17: orders.authorize with wrong password returns false
- **Input:** `orders.authorize({ orderId: 1, password: "wrongpassword", action: "approve_more_fee" })`
- **Expected:** Returns `false`. No Redis key is set.
- **Type:** integration

### Case 18: orders.authorize with approve_less_fee password
- **Input:** `orders.authorize({ orderId: 1, password: "#aprovelessfee#", action: "approve_less_fee" })`
- **Expected:** Returns `true`. Redis key `auth:order:1:approve_less_fee` is set.
- **Type:** integration

### Case 19: orders.authorize with manipulate_old_orders password
- **Input:** `orders.authorize({ orderId: 1, password: "#icanmanipulateoldorders#", action: "manipulate_old_orders" })`
- **Expected:** Returns `true`. Redis key `auth:order:1:manipulate_old_orders` is set.
- **Type:** integration

### Case 20: orders.review requires approve_more_fee when feeDriver > feeOrder * 1.25
- **Input:** Establish billing config such that calculated feeOrderDriver = 15.00 and feeOrder = 10.00 (15 > 10*1.25=12.5). Call `orders.review` without prior authorization.
- **Expected:** Throws `RpcError` with code -32003, data includes `{ requiredAction: "approve_more_fee" }`. After calling `orders.authorize` with correct password, retrying `orders.review` succeeds.
- **Type:** integration

### Case 21: Authorization flag expires after 5 minutes
- **Input:** Call `orders.authorize` successfully. Wait for Redis TTL to expire (or manually delete key). Call the action that required authorization.
- **Expected:** Authorization check fails; the action is rejected again requiring re-authorization.
- **Type:** integration

### Case 22: orders.review by driver-role user is rejected
- **Input:** `orders.review({ orderId: 1 })` as a driver-role user
- **Expected:** Throws `RpcError` with code -32003 (forbidden), message "Driver users have read-only access to orders"
- **Type:** integration

### Case 23: orders.cancel by driver-role user is rejected
- **Input:** `orders.cancel({ orderId: 1 })` as a driver-role user
- **Expected:** Throws `RpcError` with code -32003 (forbidden)
- **Type:** integration

### Case 24: orders.review uses latest billing config (not cached)
- **Input:** Review an order. Change the establishment's billing config. Create a new order for the same establishment and review it.
- **Expected:** The second order's finances reflect the updated billing config, not the config used for the first order.
- **Type:** integration

### Case 25: orders.cancel without reason
- **Input:** `orders.cancel({ orderId: 1 })` (no reason field)
- **Expected:** Succeeds. Status history entry has description=null.
- **Type:** integration

### Case 26: orders.review rolls back on fee calculation failure
- **Input:** Order with an establishment that has null/invalid billing config causing fee calculation to throw
- **Expected:** The order statusCode remains 400. No status history entry is created. Transaction is rolled back.
- **Type:** integration

### Case 27: Concurrent review of same order
- **Input:** Two simultaneous `orders.review` calls for the same order (both in status 400)
- **Expected:** One succeeds (status transitions to 500). The other fails with "Cannot review order in status 500" because the first transaction committed before the second's WHERE clause executes.
- **Type:** integration

### Case 28: orders.review on non-existent order
- **Input:** `orders.review({ orderId: 999999 })`
- **Expected:** Throws `RpcError` with code -32004 (not found)
- **Type:** integration

### Case 29: validateRolePermissions blocks restaurant from modifying driverId
- **Input:** Call `validateRolePermissions('restaurant', ['driverId', 'comment'])`
- **Expected:** Throws `RpcError.forbidden` with message listing "driverId" as a restricted field
- **Type:** unit

### Case 30: validateRolePermissions allows admin to modify any field
- **Input:** Call `validateRolePermissions('admin', ['driverId', 'feeOrder', 'compensation'])`
- **Expected:** No error thrown
- **Type:** unit

### Case 31: canTransitionTo validates allowed transitions
- **Input:** `canTransitionTo(400, 500)`, `canTransitionTo(500, 500)`, `canTransitionTo(600, 500)`
- **Expected:** `true`, `false`, `false`
- **Type:** unit

### Case 32: getCancelStatus computes correct codes
- **Input:** `getCancelStatus(100)`, `getCancelStatus(200)`, `getCancelStatus(300)`, `getCancelStatus(400)`
- **Expected:** `1100`, `1200`, `1300`, `1400`
- **Type:** unit

## Edge Cases

- Reviewing an already-canceled order (status 1100-1400): should fail since cancel statuses are not in STATUS_TRANSITIONS[500]
- Canceling an already-canceled order: should fail since isCanceled check prevents double-cancellation (or allow idempotent cancel)
- Authorization for an order that does not exist: authorize should still set the Redis key (it only validates the password, not the order existence)
- Redis connection failure during authorization check: should fail closed (deny the action)
- Review with all payments being online: should use feeOnline from billing config
- Cancel sets canceledAt to server time, not client time, to prevent manipulation
- Multiple authorization actions on the same order: each action has its own Redis key and TTL
- Review of a BK 300 Catering order triggers the correct Catering fee calculation strategy
- Review of a BK 400 On-Route order with high miles triggers out-of-town surcharge calculation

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
| 19 | pending | |
| 20 | pending | |
| 21 | pending | |
| 22 | pending | |
| 23 | pending | |
| 24 | pending | |
| 25 | pending | |
| 26 | pending | |
| 27 | pending | |
| 28 | pending | |
| 29 | pending | |
| 30 | pending | |
| 31 | pending | |
| 32 | pending | |

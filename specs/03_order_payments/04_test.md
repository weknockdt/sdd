# Order Payments & Tips — Tests

## Test Cases

### Case 1: addPayment creates a payment record
- **Input:** `orders.addPayment({ orderId: 1, method: "cash", amount: 25.00 })` for an order in Processing status
- **Expected:** Returns `{ payment: { id: <new>, method: "cash", amount: 25.00, detail: null, createdAt: <now> }, totalPayments: 25.00 }`
- **Type:** integration

### Case 2: addPayment with detail
- **Input:** `orders.addPayment({ orderId: 1, method: "check", amount: 50.00, detail: "Check #1234" })`
- **Expected:** Returns payment with `detail: "Check #1234"`
- **Type:** integration

### Case 3: addPayment split payment — multiple methods
- **Input:** Add cash $15, then card $10 to the same order
- **Expected:** After second add: `totalPayments: 25.00`. Both payments exist as separate records on the order.
- **Type:** integration

### Case 4: addPayment rejects on invoiced order (status 600)
- **Input:** `orders.addPayment({ orderId: 1, method: "cash", amount: 25.00 })` for an order with statusCode=600
- **Expected:** Throws `RpcError` with code -32003 (forbidden), message "Cannot modify payments on an invoiced order"
- **Type:** integration

### Case 5: addPayment validation — zero amount
- **Input:** `orders.addPayment({ orderId: 1, method: "cash", amount: 0 })`
- **Expected:** Throws `RpcError` with code -32602 (invalidParams), amount must be positive
- **Type:** unit

### Case 6: addPayment validation — negative amount
- **Input:** `orders.addPayment({ orderId: 1, method: "cash", amount: -5.00 })`
- **Expected:** Throws `RpcError` with code -32602 (invalidParams)
- **Type:** unit

### Case 7: addPayment validation — invalid method
- **Input:** `orders.addPayment({ orderId: 1, method: "bitcoin", amount: 25.00 })`
- **Expected:** Throws `RpcError` with code -32602 (invalidParams), method not in allowed list
- **Type:** unit

### Case 8: addPayment returns warning when total mismatches order amount
- **Input:** `orders.addPayment({ orderId: 1, method: "cash", amount: 15.00 })` for an order with feeOrder=25.00
- **Expected:** Returns `{ warning: "Payment total ($15) does not match order amount ($25)", totalPayments: 15.00, orderAmount: 25.00 }`
- **Type:** integration

### Case 9: addPayment no warning when total matches
- **Input:** Add cash $25.00 to order with feeOrder=25.00
- **Expected:** Returns result with `warning: undefined`
- **Type:** integration

### Case 10: removePayment soft-deletes the record
- **Input:** `orders.removePayment({ paymentId: 1 })` for an active payment on a Processing order
- **Expected:** Payment record has `deletedAt` set to current timestamp. Payment is excluded from `getTotalPayments`.
- **Type:** integration

### Case 11: removePayment rejects on invoiced order
- **Input:** `orders.removePayment({ paymentId: 1 })` where the payment's order has statusCode=600
- **Expected:** Throws `RpcError` with code -32003 (forbidden)
- **Type:** integration

### Case 12: removePayment on already-deleted payment
- **Input:** `orders.removePayment({ paymentId: 1 })` where payment already has `deletedAt` set
- **Expected:** Throws `RpcError` with code -32004 (not found), message "Payment already removed"
- **Type:** integration

### Case 13: removePayment non-existent paymentId
- **Input:** `orders.removePayment({ paymentId: 999999 })`
- **Expected:** Throws `RpcError` with code -32004 (not found)
- **Type:** integration

### Case 14: addTip creates a tip record
- **Input:** `orders.addTip({ orderId: 1, method: "cash", amount: 5.00 })`
- **Expected:** Returns `{ tip: { id: <new>, method: "cash", amount: 5.00, detail: null, createdAt: <now> }, totalTips: 5.00 }`
- **Type:** integration

### Case 15: addTip multiple tips accumulate
- **Input:** Add cash tip $5, then card tip $3 to the same order
- **Expected:** After second add: `totalTips: 8.00`
- **Type:** integration

### Case 16: removeTip soft-deletes the tip
- **Input:** `orders.removeTip({ tipId: 1 })` for an active tip
- **Expected:** Tip has `deletedAt` set. Excluded from `getTotalTips`.
- **Type:** integration

### Case 17: getTotalPayments excludes soft-deleted records
- **Input:** Order has 3 payments ($10, $15, $5). Soft-delete the $15 payment. Query total.
- **Expected:** `getTotalPayments` returns $15 (10+5), not $30
- **Type:** integration

### Case 18: getTotalTips excludes soft-deleted records
- **Input:** Order has 2 tips ($5, $3). Soft-delete the $3 tip. Query total.
- **Expected:** `getTotalTips` returns $5
- **Type:** integration

### Case 19: addPayment on non-existent order
- **Input:** `orders.addPayment({ orderId: 999999, method: "cash", amount: 10 })`
- **Expected:** Throws `RpcError` with code -32004 (not found), message "Order not found"
- **Type:** integration

### Case 20: addPayment requires authentication
- **Input:** `orders.addPayment(...)` with no JWT token
- **Expected:** Throws `RpcError` with code -32001 (unauthorized)
- **Type:** integration

### Case 21: addPayment with detail exceeding 500 characters
- **Input:** `orders.addPayment({ orderId: 1, method: "cash", amount: 10, detail: "x".repeat(501) })`
- **Expected:** Throws `RpcError` with code -32602 (invalidParams)
- **Type:** unit

### Case 22: addPayment amount precision — 3 decimal places rejected
- **Input:** `orders.addPayment({ orderId: 1, method: "cash", amount: 10.123 })`
- **Expected:** Throws `RpcError` with code -32602 (invalidParams), amount must have at most 2 decimal places
- **Type:** unit

## Edge Cases

- Adding payment to an order with null finances (fees not yet calculated): warning should not fire since there is no expected amount
- Rapid concurrent addPayment calls: both should succeed; totalPayments is recalculated each time from database aggregate
- Removing the last payment from an order: totalPayments becomes 0
- Very large split payment (20+ payment records on a single order): should not cause performance issues
- Payment method casing: "Cash" vs "cash" — Zod enum validation handles this (case-sensitive, must be lowercase)
- Tip on a canceled order: should be allowed (tips can be added regardless of cancel status, only invoiced blocks)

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

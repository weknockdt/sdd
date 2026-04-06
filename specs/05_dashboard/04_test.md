# Dashboard — Tests

## Test Cases

### Case 1: Admin dashboard — correct aggregated totals
- **Input:** `dashboard.admin({ fromDate: "2026-01-01", toDate: "2026-01-31" })` with 100 orders across 3 establishments: 60 with tips, total tips=1500, total amount=25000, total fees establishment=2500, total fees driver=1000, total fees KK=1500, total miles=800
- **Expected:** Returns `{ totalDeliveries: 100, ordersWithTip: 60, percentOrdersWithTip: 60.00, totalTip: 1500, averageTip: 15.00, averageTipOrdersWithTip: 25.00, totalFeeEstablishment: 2500, averageFee: 25.00, totalFeeDriver: 1000, totalFeeKK: 1500, profitKK: 1500, totalMiles: 800, totalAmount: 25000 }`
- **Type:** integration

### Case 2: Admin dashboard — byEstablishment breakdown
- **Input:** `dashboard.admin({ fromDate: "2026-01-01", toDate: "2026-01-31" })` with orders for establishments A (40 orders), B (35 orders), C (25 orders)
- **Expected:** `byEstablishment` array has 3 entries. Each entry contains correct per-establishment metrics. Sum of all establishment totalDeliveries equals the global totalDeliveries.
- **Type:** integration

### Case 3: Admin dashboard — filter by establishmentId
- **Input:** `dashboard.admin({ fromDate: "2026-01-01", toDate: "2026-01-31", establishmentId: 5 })` with orders for establishments 5 and 10
- **Expected:** Returns metrics only for establishment 5. `byEstablishment` contains 1 entry for establishment 5.
- **Type:** integration

### Case 4: Admin dashboard — filter by businessKindCode
- **Input:** `dashboard.admin({ fromDate: "2026-01-01", toDate: "2026-01-31", businessKindCode: 100 })` with orders of BK 100, 200, 300
- **Expected:** Returns metrics only for orders with businessKindCode=100
- **Type:** integration

### Case 5: Admin dashboard — filter by consortiumId
- **Input:** `dashboard.admin({ fromDate: "2026-01-01", toDate: "2026-01-31", consortiumId: 3 })` with establishments in consortiums 3 and 7
- **Expected:** Returns metrics only for establishments belonging to consortium 3
- **Type:** integration

### Case 6: Admin dashboard — showAllBusinessKind=true ignores businessKindCode filter
- **Input:** `dashboard.admin({ fromDate: "2026-01-01", toDate: "2026-01-31", showAllBusinessKind: true, businessKindCode: 100 })`
- **Expected:** Returns metrics for all business kinds, ignoring the businessKindCode=100 filter
- **Type:** integration

### Case 7: Admin dashboard — excludes canceled orders
- **Input:** `dashboard.admin({ fromDate: "2026-01-01", toDate: "2026-01-31" })` with 10 active orders (status < 1000) and 3 canceled orders (status >= 1000)
- **Expected:** totalDeliveries = 10. Canceled orders excluded from all aggregations.
- **Type:** integration

### Case 8: Admin dashboard — byEstablishment sorted by deliveries descending
- **Input:** `dashboard.admin({ fromDate: "2026-01-01", toDate: "2026-01-31" })` with establishments having 20, 50, 10, 35 deliveries
- **Expected:** `byEstablishment` array ordered: 50, 35, 20, 10 (descending by totalDeliveries)
- **Type:** integration

### Case 9: Admin dashboard — empty date range returns zeros
- **Input:** `dashboard.admin({ fromDate: "2099-01-01", toDate: "2099-12-31" })` with no orders in that range
- **Expected:** All metrics are 0. `byEstablishment` is an empty array.
- **Type:** integration

### Case 10: Admin dashboard — no tipped orders handles division by zero
- **Input:** `dashboard.admin(...)` where all orders have tip=0
- **Expected:** `ordersWithTip: 0, percentOrdersWithTip: 0, averageTipOrdersWithTip: 0`. No division by zero error.
- **Type:** unit

### Case 11: Restaurant dashboard — scoped to user's establishments
- **Input:** `dashboard.restaurant({ fromDate: "2026-01-01", toDate: "2026-01-31" })` as restaurant user assigned to establishments [5, 10], with orders for establishments 5, 10, 15, 20
- **Expected:** Returns aggregated metrics only for establishments 5 and 10. No `byEstablishment` field in response.
- **Type:** integration

### Case 12: Restaurant dashboard — user with no establishments
- **Input:** `dashboard.restaurant({ fromDate: "2026-01-01", toDate: "2026-01-31" })` as restaurant user with empty establishment list
- **Expected:** Returns all metrics as 0.
- **Type:** integration

### Case 13: Admin access — restaurant user rejected
- **Input:** Call `dashboard.admin(...)` as user with role="restaurant"
- **Expected:** Throws `RpcError` with code -32003 (forbidden)
- **Type:** integration

### Case 14: Admin access — driver user rejected
- **Input:** Call `dashboard.admin(...)` as user with role="driver"
- **Expected:** Throws `RpcError` with code -32003 (forbidden)
- **Type:** integration

### Case 15: Restaurant access — admin user allowed
- **Input:** Call `dashboard.restaurant(...)` as user with role="admin"
- **Expected:** Returns results successfully (admin can access restaurant endpoint)
- **Type:** integration

### Case 16: Redis cache — result is cached on first call
- **Input:** Call `dashboard.admin({ fromDate: "2026-01-01", toDate: "2026-01-31" })` twice with same params
- **Expected:** First call executes SQL query and caches result. Second call returns cached result without SQL execution. Both return identical data.
- **Type:** integration

### Case 17: Redis cache — different params get separate cache entries
- **Input:** Call `dashboard.admin` with `establishmentId: 5`, then with `establishmentId: 10`
- **Expected:** Each call produces a separate cache entry. Changing params does not return stale data from a different filter.
- **Type:** integration

### Case 18: Redis cache — invalidated on order creation
- **Input:** Call `dashboard.admin(...)` (populates cache), then create a new order, then call `dashboard.admin(...)` again
- **Expected:** Cache is invalidated after order creation. Second dashboard call executes a fresh SQL query reflecting the new order.
- **Type:** integration

### Case 19: Redis cache — invalidated on order cancellation
- **Input:** Call `dashboard.admin(...)` (populates cache), then cancel an order, then call `dashboard.admin(...)` again
- **Expected:** Cache invalidated. Second call reflects the reduced delivery count.
- **Type:** integration

### Case 20: Param validation — missing fromDate
- **Input:** `dashboard.admin({ toDate: "2026-01-31" })`
- **Expected:** Throws `RpcError` with code -32602 (invalidParams)
- **Type:** unit

### Case 21: Param validation — invalid date format
- **Input:** `dashboard.admin({ fromDate: "not-a-date", toDate: "2026-01-31" })`
- **Expected:** Throws `RpcError` with code -32602 (invalidParams)
- **Type:** unit

### Case 22: Monetary precision — no floating-point artifacts
- **Input:** `dashboard.admin(...)` with order amounts [10.01, 20.02, 30.03] and tips [1.11, 2.22, 3.33]
- **Expected:** totalAmount = 60.06, totalTip = 6.66. No rounding artifacts like 60.060000000000002.
- **Type:** unit

### Case 23: Admin dashboard — consolidateConsortium groups by consortium
- **Input:** `dashboard.admin({ fromDate: "2026-01-01", toDate: "2026-01-31", consolidateConsortium: true })` with establishments in 2 consortiums
- **Expected:** `byEstablishment` entries are grouped by consortium rather than individual establishment. Each entry represents a consortium with combined metrics.
- **Type:** integration

## Edge Cases

- Date range where fromDate equals toDate: should include orders for that single day
- Establishment with zero orders in the date range: should not appear in byEstablishment array
- Very large number of establishments (200+): byEstablishment array should be complete and chart rendering should not freeze
- Redis connection failure: dashboard should fall back to direct SQL query without caching, not return an error
- Concurrent dashboard requests with same params: both should succeed; one populates cache, the other may hit cache or execute independently
- Orders with NULL tip values: should be treated as tip=0, not excluded from count
- All orders with tip > 0: percentOrdersWithTip should be exactly 100.00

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

# Management Panel — Tests

## Test Cases

### Case 1: Overview — returns correct aggregated totals
- **Input:** `management.overview({ fromDate: "2026-01-01", toDate: "2026-03-31" })` with invoices: balance=500, balance=300, balance=-200, balance=-100, balance=0 and 4 payments in the period
- **Expected:** Returns `{ totalToPay: 800, totalReceivable: 300, invoiceCount: 5, paymentCount: 4 }`
- **Type:** integration

### Case 2: Overview — no date range returns all active records
- **Input:** `management.overview({})` with 10 active invoices and 5 active payments across all dates
- **Expected:** Returns totals computed from all 10 invoices, invoiceCount=10, paymentCount=5
- **Type:** integration

### Case 3: Overview — excludes soft-deleted invoices and payments
- **Input:** `management.overview({})` with 3 active invoices (balances: 100, 200, -50) and 1 soft-deleted invoice (balance: 500), 2 active payments and 1 soft-deleted payment
- **Expected:** Returns `{ totalToPay: 300, totalReceivable: 50, invoiceCount: 3, paymentCount: 2 }`. Soft-deleted records not included.
- **Type:** integration

### Case 4: Overview — date range filters correctly
- **Input:** `management.overview({ fromDate: "2026-02-01", toDate: "2026-02-28" })` with invoices in January and February
- **Expected:** Returns totals only from February invoices and payments
- **Type:** integration

### Case 5: Overview — empty dataset returns zeros
- **Input:** `management.overview({ fromDate: "2099-01-01", toDate: "2099-12-31" })` with no data in that range
- **Expected:** Returns `{ totalToPay: 0, totalReceivable: 0, invoiceCount: 0, paymentCount: 0 }`
- **Type:** integration

### Case 6: Generate invoices — single establishment success
- **Input:** `management.generateInvoices({ establishmentId: 1, fromDate: "2026-01-01", toDate: "2026-01-31" })` with 5 reviewed orders (status 500) for establishment 1
- **Expected:** Returns `{ generatedCount: 1, establishments: [{ establishmentId: 1, invoiceNumber: N, amount: X, orderCount: 5 }], errors: [] }`. All 5 orders updated to status 600.
- **Type:** integration

### Case 7: Generate invoices — multiple establishments via batch
- **Input:** `management.generateInvoices({ establishmentId: 0, fromDate: "2026-01-01", toDate: "2026-01-31" })` with reviewed orders for establishments 1, 2, and 3
- **Expected:** Returns `{ generatedCount: 3, establishments: [...] }` with one entry per establishment, each with correct order counts and amounts
- **Type:** integration

### Case 8: Generate invoices — partial failure (one establishment fails)
- **Input:** `management.generateInvoices` where establishment 1 has valid orders, establishment 2 has no reviewed orders (would fail)
- **Expected:** Returns `{ generatedCount: 1, establishments: [est1 entry], errors: [{ establishmentId: 2, error: "No reviewed orders found..." }] }`. Establishment 1 invoice created successfully despite establishment 2 failure.
- **Type:** integration

### Case 9: Generate invoices — with business kind filter
- **Input:** `management.generateInvoices({ establishmentId: 1, fromDate: "2026-01-01", toDate: "2026-01-31", businessKindCode: "100" })` with orders of business kinds 100 and 200
- **Expected:** Only orders with businessKindCode=100 are included in the generated invoice
- **Type:** integration

### Case 10: Generate invoices — no reviewed orders in range
- **Input:** `management.generateInvoices({ establishmentId: 1, fromDate: "2026-06-01", toDate: "2026-06-30" })` with no reviewed orders in June
- **Expected:** Returns `{ generatedCount: 0, establishments: [], errors: [{ establishmentId: 1, error: "No reviewed orders found..." }] }`
- **Type:** integration

### Case 11: Generate invoices — respects sequential numbering
- **Input:** Generate invoices for establishment 1 which already has invoices numbered 1-10
- **Expected:** New invoice gets number 11. Sequential numbering preserved.
- **Type:** integration

### Case 12: Generate payroll — success with driver adjustments
- **Input:** `management.generatePayroll({ fromDate: "2026-01-01", toDate: "2026-01-31" })` with 3 drivers having 5 total adjustments (3 Additional: 50, 75, 100; 2 Discount: 20, 30)
- **Expected:** Returns `{ payrollId: N, driverCount: 3, totalAmount: 175, adjustmentCount: 5, period: { fromDate: "2026-01-01", toDate: "2026-01-31" } }`. All 5 adjustments updated with payrollId.
- **Type:** integration

### Case 13: Generate payroll — specific driver filter
- **Input:** `management.generatePayroll({ fromDate: "2026-01-01", toDate: "2026-01-31", driverId: 10 })` with adjustments for drivers 10, 11, 12
- **Expected:** Only driver 10's adjustments included. driverCount=1. Other drivers' adjustments remain unlinked.
- **Type:** integration

### Case 14: Generate payroll — excludes already-paid adjustments
- **Input:** `management.generatePayroll` with 3 adjustments for driver 10: 2 without payrollId and 1 already linked to payrollId=5
- **Expected:** Only the 2 unlinked adjustments included. adjustmentCount=2. The already-paid adjustment is not re-linked.
- **Type:** integration

### Case 15: Generate payroll — excludes disabled adjustments
- **Input:** `management.generatePayroll` with adjustments where 1 is soft-deleted (disabledAt set)
- **Expected:** Soft-deleted adjustment excluded from payroll generation
- **Type:** integration

### Case 16: Generate payroll — no eligible adjustments
- **Input:** `management.generatePayroll({ fromDate: "2026-06-01", toDate: "2026-06-30" })` with no adjustments in June
- **Expected:** Returns `{ payrollId: N, driverCount: 0, totalAmount: 0, adjustmentCount: 0, period: {...} }` or throws a validation error indicating no adjustments found
- **Type:** integration

### Case 17: Admin guard — admin user allowed
- **Input:** Call `management.overview({})` as user with role="admin"
- **Expected:** Returns overview data successfully
- **Type:** integration

### Case 18: Admin guard — restaurant user rejected
- **Input:** Call `management.overview({})` as user with role="restaurant"
- **Expected:** Throws `RpcError` with code -32003 (forbidden), message "Access restricted to administrators"
- **Type:** integration

### Case 19: Admin guard — driver user rejected
- **Input:** Call `management.generateInvoices(...)` as user with role="driver"
- **Expected:** Throws `RpcError` with code -32003 (forbidden), message "Access restricted to administrators"
- **Type:** integration

### Case 20: Admin guard — unauthenticated user rejected
- **Input:** Call `management.overview({})` with no auth token
- **Expected:** Throws `RpcError` with code -32003 (forbidden) or -32001 (unauthorized)
- **Type:** integration

### Case 21: Param validation — invalid date format
- **Input:** `management.overview({ fromDate: "not-a-date" })`
- **Expected:** Throws `RpcError` with code -32602 (invalidParams)
- **Type:** unit

### Case 22: Param validation — negative driverId
- **Input:** `management.generatePayroll({ fromDate: "2026-01-01", toDate: "2026-01-31", driverId: -5 })`
- **Expected:** Throws `RpcError` with code -32602 (invalidParams)
- **Type:** unit

### Case 23: Generate payroll — adjustment locking prevents double-inclusion
- **Input:** Two concurrent `management.generatePayroll` calls for the same date range and driver
- **Expected:** Only one payroll claims the adjustments. The second call either finds no eligible adjustments or creates a payroll with 0 adjustments. No adjustment is linked to both payrolls.
- **Type:** integration

### Case 24: Overview — monetary precision
- **Input:** `management.overview({})` with invoice balances 100.01, 200.02, -50.03, -25.04
- **Expected:** totalToPay = 300.03, totalReceivable = 75.07. No floating-point rounding artifacts.
- **Type:** unit

## Edge Cases

- Overview with all invoices having balance=0: totalToPay=0, totalReceivable=0, invoiceCount equals the count of settled invoices
- Generate invoices when all orders for the establishment are already invoiced (status 600): should report error per establishment, generatedCount=0
- Generate payroll with only Discount adjustments: totalAmount should be negative
- Generate payroll for a driver who has no adjustments in the period: payroll created with totalAmount=0, adjustmentCount=0
- Concurrent batch invoice generation for overlapping establishments: each establishment's invoice creation uses FOR UPDATE lock, so sequential numbering is preserved
- Very large batch (100+ establishments): should complete without timeout; each establishment is an independent transaction
- Date range where fromDate equals toDate: should include records for that single day
- Generate invoices immediately after a previous generate: no orders should be double-invoiced since they transition to status 600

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

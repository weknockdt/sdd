# Invoice Management — Tests

## Test Cases

### Case 1: Search unpaid invoices (reportCode=0)
- **Input:** `invoices.search({ reportCode: 0 })` with database containing 3 invoices: one with balance=100 and paidAt=null, one with balance=0 and paidAt set, one with balance=-50 and paidAt=null
- **Expected:** Returns 2 invoices (balance=100 and balance=-50), ordered by number ASC. The settled invoice (balance=0, paidAt set) is excluded.
- **Type:** integration

### Case 2: Search invoices with negative balance (reportCode=1)
- **Input:** `invoices.search({ reportCode: 1 })` with invoices having balances of 100, -50, -25, 0
- **Expected:** Returns 2 invoices with balances -50 and -25, ordered by number ASC
- **Type:** integration

### Case 3: Search invoices with non-negative balance (reportCode=2)
- **Input:** `invoices.search({ reportCode: 2 })` with invoices having balances of 100, -50, 0, 75
- **Expected:** Returns 3 invoices with balances 0, 75, and 100, ordered by number ASC
- **Type:** integration

### Case 4: Search filtered by establishment
- **Input:** `invoices.search({ establishmentId: 5 })` with invoices for establishments 5 and 10
- **Expected:** Returns only invoices belonging to establishment 5
- **Type:** integration

### Case 5: Search filtered by date range
- **Input:** `invoices.search({ fromDate: "2026-01-01", toDate: "2026-01-31" })` with invoices created in January and February
- **Expected:** Returns only invoices created within January 2026
- **Type:** integration

### Case 6: Search excludes soft-deleted invoices
- **Input:** `invoices.search({})` with one active invoice and one with `disabledAt` set
- **Expected:** Returns only the active invoice
- **Type:** integration

### Case 7: Get invoice by ID with full details
- **Input:** `invoices.getById({ id: 1 })` for an invoice with 3 orders and 2 payment links
- **Expected:** Returns invoice with establishment details, array of 3 orders, and array of 2 payment links each containing payment method breakdown
- **Type:** integration

### Case 8: Get invoice by ID — not found
- **Input:** `invoices.getById({ id: 99999 })`
- **Expected:** Throws `RpcError` with code -32004 (notFound), message "Invoice not found"
- **Type:** integration

### Case 9: Create invoice — successful aggregation
- **Input:** `invoices.create({ establishmentId: 1, fromDate: "2026-01-01", toDate: "2026-01-31" })` with 5 reviewed orders (status 500) for establishment 1 in January
- **Expected:** Creates invoice with next sequential number, totals summed from 5 orders, balance = amount. All 5 orders updated to status 600 with invoiceId set. Returns the created invoice detail.
- **Type:** integration

### Case 10: Create invoice — sequential numbering
- **Input:** Create two invoices for establishment 1 (existing max number is 10)
- **Expected:** First invoice gets number 11, second gets number 12
- **Type:** integration

### Case 11: Create invoice — no orders found
- **Input:** `invoices.create({ establishmentId: 1, fromDate: "2026-06-01", toDate: "2026-06-30" })` with no reviewed orders in June
- **Expected:** Throws `RpcError` with code -32004 (validation), message "No reviewed orders found for the specified criteria"
- **Type:** integration

### Case 12: Create invoice — only aggregates unlinked orders
- **Input:** `invoices.create({ establishmentId: 1, fromDate: "2026-01-01", toDate: "2026-01-31" })` with 3 reviewed orders (status 500, invoiceId=null) and 2 already-invoiced orders (status 600, invoiceId set)
- **Expected:** Only the 3 unlinked orders are aggregated into the new invoice
- **Type:** integration

### Case 13: Create invoice — business kind filter
- **Input:** `invoices.create({ establishmentId: 1, fromDate: "2026-01-01", toDate: "2026-01-31", businessKindCode: "RESTAURANT" })` with orders of different business kinds
- **Expected:** Only orders matching businessKindCode "RESTAURANT" are aggregated
- **Type:** integration

### Case 14: Create invoice — correct total calculation
- **Input:** Create invoice with 3 orders: amounts [100.50, 200.75, 50.25], fees [10.05, 20.07, 5.03], feeOdin [5.00, 10.00, 2.50], tips [8.00, 15.00, 3.00], squareUp [2.00, 4.00, 1.00]
- **Expected:** Invoice totals: amount=351.50, fee=35.15, feeOdin=17.50, tip=26.00, squareUp=7.00, balance=351.50
- **Type:** unit

### Case 15: Mark invoice as paid
- **Input:** `invoices.markAsPaid({ invoiceId: 1 })` as user 5, for an invoice with balance=250
- **Expected:** Invoice updated: `paidAt` is set to current timestamp, `paidBy` = 5, `balance` = 0
- **Type:** integration

### Case 16: Delete invoice (soft delete)
- **Input:** `invoices.delete({ invoiceId: 1 })` as user 5
- **Expected:** Invoice updated: `disabledAt` is set to current timestamp, `disabledBy` = 5. Invoice no longer appears in search results.
- **Type:** integration

### Case 17: Create invoice — first invoice for establishment
- **Input:** `invoices.create({ establishmentId: 99 })` for an establishment with no existing invoices
- **Expected:** Invoice created with number = 1
- **Type:** integration

### Case 18: Search with no filters returns all active unpaid invoices
- **Input:** `invoices.search({})` with no parameters
- **Expected:** Returns all active (non-disabled) invoices ordered by number ASC
- **Type:** integration

### Case 19: Param validation — invalid reportCode
- **Input:** `invoices.search({ reportCode: 5 })`
- **Expected:** Throws `RpcError` with code -32602 (invalidParams)
- **Type:** unit

### Case 20: Param validation — negative establishmentId
- **Input:** `invoices.create({ establishmentId: -1, fromDate: "2026-01-01", toDate: "2026-01-31" })`
- **Expected:** Throws `RpcError` with code -32602 (invalidParams)
- **Type:** unit

## Edge Cases

- Concurrent invoice creation for the same establishment: the `FOR UPDATE` lock must serialize and produce sequential numbers without gaps or duplicates
- Invoice creation with orders summing to a negative amount (e.g., all credits): balance should be set to the negative total, categorized as "ACCOUNT RECEIVABLE"
- Date range where `fromDate > toDate`: should return empty results or validation error
- Establishment with thousands of orders in the date range: transaction must complete without timeout (verify with realistic data volumes)
- Marking an already-paid invoice as paid again: should be idempotent (no error, paidAt/paidBy updated)
- Deleting an invoice that has payment links: soft delete should succeed; payment links remain for audit trail
- Invoice with zero-value orders: should still be created with balance=0 (settled immediately)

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

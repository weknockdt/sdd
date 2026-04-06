# Reports & Export — Tests

## Test Cases

### Case 1: Delivery report — returns correct columns
- **Input:** `reports.deliveryReport({ fromDate: "2026-01-01", toDate: "2026-01-31" })` with 5 orders in January
- **Expected:** Returns 5 rows, each containing: establishment, driverName, deliveryZone, clientAddress, phone, status, statusLabel, businessKind, ticket, amount, fee, feeDriver, feeKK, tip, miles, createdAt
- **Type:** integration

### Case 2: Delivery report — filter by establishmentId
- **Input:** `reports.deliveryReport({ fromDate: "2026-01-01", toDate: "2026-01-31", establishmentId: 5 })` with orders for establishments 5 and 10
- **Expected:** Returns only orders belonging to establishment 5
- **Type:** integration

### Case 3: Delivery report — filter by businessKindCode
- **Input:** `reports.deliveryReport({ fromDate: "2026-01-01", toDate: "2026-01-31", businessKindCode: 100 })` with orders of BK 100, 200, 300
- **Expected:** Returns only orders with businessKindCode=100
- **Type:** integration

### Case 4: Delivery report — filter by consortiumId
- **Input:** `reports.deliveryReport({ fromDate: "2026-01-01", toDate: "2026-01-31", consortiumId: 3 })` with establishments in consortiums 3 and 7
- **Expected:** Returns only orders for establishments in consortium 3
- **Type:** integration

### Case 5: Delivery report — excludes canceled orders
- **Input:** `reports.deliveryReport({ fromDate: "2026-01-01", toDate: "2026-01-31" })` with 10 active orders and 3 canceled orders (status >= 1000)
- **Expected:** Returns 10 rows. Canceled orders excluded.
- **Type:** integration

### Case 6: Delivery report — excludes soft-deleted orders
- **Input:** `reports.deliveryReport(...)` with 8 active orders and 2 with `disabledAt` set
- **Expected:** Returns 8 rows. Soft-deleted orders excluded.
- **Type:** integration

### Case 7: Delivery report — ordered by createdAt ascending
- **Input:** `reports.deliveryReport(...)` with orders created at different timestamps
- **Expected:** Rows ordered by createdAt ASC (oldest first)
- **Type:** integration

### Case 8: Delivery report — empty date range
- **Input:** `reports.deliveryReport({ fromDate: "2099-01-01", toDate: "2099-12-31" })`
- **Expected:** Returns empty array
- **Type:** integration

### Case 9: Financial summary — correct aggregation by establishment
- **Input:** `reports.financialSummary({ fromDate: "2026-01-01", toDate: "2026-03-31" })` with establishment A: invoices=5000, payments=3000, adj_additional=200, adj_discount=100; establishment B: invoices=3000, payments=3000, adj_additional=0, adj_discount=500
- **Expected:** Establishment A: `{ invoiceTotal: 5000, paymentTotal: 3000, adjustmentAdditionalTotal: 200, adjustmentDiscountTotal: 100, netPosition: 2100 }`. Establishment B: `{ invoiceTotal: 3000, paymentTotal: 3000, adjustmentAdditionalTotal: 0, adjustmentDiscountTotal: 500, netPosition: -500 }`
- **Type:** integration

### Case 10: Financial summary — filter by establishmentId
- **Input:** `reports.financialSummary({ fromDate: "2026-01-01", toDate: "2026-03-31", establishmentId: 5 })` with data for establishments 5 and 10
- **Expected:** Returns only the row for establishment 5
- **Type:** integration

### Case 11: Financial summary — excludes soft-deleted records
- **Input:** `reports.financialSummary(...)` with active and soft-deleted invoices, payments, adjustments
- **Expected:** Soft-deleted records excluded from all aggregations
- **Type:** integration

### Case 12: Financial summary — establishment with no activity
- **Input:** `reports.financialSummary(...)` where establishment 5 has invoices but establishment 10 has no activity in the period
- **Expected:** Establishment 10 either omitted or shows all zeros. Establishment 5 shows correct totals.
- **Type:** integration

### Case 13: Export XLSX — delivery report generates valid file
- **Input:** `reports.exportXlsx({ reportType: "delivery", fromDate: "2026-01-01", toDate: "2026-01-31" })` with 20 orders
- **Expected:** Returns `{ filename: "delivery-report-2026-01-01.xlsx", data: "<base64>" }`. Decoded base64 is a valid XLSX file with 20 data rows + header row.
- **Type:** integration

### Case 14: Export XLSX — financial report generates valid file
- **Input:** `reports.exportXlsx({ reportType: "financial", fromDate: "2026-01-01", toDate: "2026-03-31" })` with 5 establishments
- **Expected:** Returns valid XLSX with 5 data rows, summary row with totals, and header row. Monetary columns formatted to 2 decimal places.
- **Type:** integration

### Case 15: Export XLSX — empty data generates file with header only
- **Input:** `reports.exportXlsx({ reportType: "delivery", fromDate: "2099-01-01", toDate: "2099-12-31" })`
- **Expected:** Returns valid XLSX file with header row and no data rows
- **Type:** integration

### Case 16: Export PDF — delivery report generates valid file
- **Input:** `reports.exportPdf({ reportType: "delivery", fromDate: "2026-01-01", toDate: "2026-01-31" })` with 20 orders
- **Expected:** Returns `{ filename: "delivery-report-2026-01-01.pdf", data: "<base64>" }`. Decoded base64 starts with PDF magic bytes `%PDF`.
- **Type:** integration

### Case 17: Export PDF — invoice generates branded document
- **Input:** `reports.exportPdf({ reportType: "invoice", invoiceId: 1 })` for invoice with 4 line items (fee, feeOdin, tip, squareUp), total=500, balance=200
- **Expected:** Returns valid PDF. Content includes: WeKnock header, invoice number, establishment name, 4 line items, total=500, balance=200.
- **Type:** integration

### Case 18: Export PDF — invoice requires invoiceId
- **Input:** `reports.exportPdf({ reportType: "invoice" })` without invoiceId
- **Expected:** Throws `RpcError` with code -32602 (invalidParams), message indicating invoiceId is required
- **Type:** unit

### Case 19: Export PDF — invoice not found
- **Input:** `reports.exportPdf({ reportType: "invoice", invoiceId: 99999 })`
- **Expected:** Throws `RpcError` with code -32004 (notFound), message "Invoice not found"
- **Type:** integration

### Case 20: Admin access — restaurant user rejected
- **Input:** Call `reports.deliveryReport(...)` as user with role="restaurant"
- **Expected:** Throws `RpcError` with code -32003 (forbidden)
- **Type:** integration

### Case 21: Admin access — driver user rejected
- **Input:** Call `reports.exportXlsx(...)` as user with role="driver"
- **Expected:** Throws `RpcError` with code -32003 (forbidden)
- **Type:** integration

### Case 22: Param validation — missing fromDate on delivery report
- **Input:** `reports.deliveryReport({ toDate: "2026-01-31" })`
- **Expected:** Throws `RpcError` with code -32602 (invalidParams)
- **Type:** unit

### Case 23: Param validation — invalid reportType on export
- **Input:** `reports.exportXlsx({ reportType: "unknown", fromDate: "2026-01-01", toDate: "2026-01-31" })`
- **Expected:** Throws `RpcError` with code -32602 (invalidParams)
- **Type:** unit

### Case 24: Financial summary — netPosition calculation with all types
- **Input:** Establishment with invoiceTotal=10000, paymentTotal=7000, adjustmentAdditionalTotal=500, adjustmentDiscountTotal=300
- **Expected:** netPosition = 10000 - 7000 + 500 - 300 = 3200
- **Type:** unit

### Case 25: Export XLSX — monetary precision
- **Input:** `reports.exportXlsx({ reportType: "delivery", ... })` with amounts like 10.01, 20.02, 30.03
- **Expected:** XLSX cells contain exact decimal values without floating-point artifacts
- **Type:** unit

## Edge Cases

- Delivery report with 50,000 rows: query must complete within 3 seconds; XLSX generation must not cause out-of-memory
- Financial summary with establishment having only adjustments (no invoices or payments): invoiceTotal=0, paymentTotal=0, adjustments reflected correctly
- PDF generation with very long establishment names: text must wrap or truncate, not overflow the layout
- Export when no data matches filters: should return a valid file with headers only, not an error
- Date range where fromDate > toDate: should return empty results or validation error
- Invoice PDF for an invoice with balance=0 (fully paid): should show balance as $0.00
- Concurrent export requests: each should generate independently without file conflicts
- Base64 encoding of large XLSX (approaching 50MB): should succeed or return a clear size-limit error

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

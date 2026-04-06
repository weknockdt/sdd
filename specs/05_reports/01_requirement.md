# Reports & Export

## Status
- [ ] Requirement (this document)
- [ ] Design
- [ ] Implementation
- [ ] Tests

## Description

The reports module provides administrators with delivery reports and financial summaries that can be previewed in-browser and exported as XLSX or PDF files. The delivery report lists individual order details matching the legacy CReportGenerator format. The financial summary aggregates invoice, payment, and adjustment totals by establishment. PDF invoice generation produces branded documents with WeKnock header, line items, and balance information. Export is handled server-side using ExcelJS for XLSX and PDFKit for PDF, returning files as base64 for client download.

## Acceptance Criteria

- [ ] RPC method `reports.deliveryReport` accepts `fromDate`, `toDate`, and optional `establishmentId`, `businessKindCode`, `consortiumId`
- [ ] `reports.deliveryReport` returns rows with columns: Establishment, Driver Name, Delivery Zone, Client Address, Phone, Status, Business Kind, Ticket, Amount, Fee, Fee Driver, Fee KK, Tip, Miles, Created At
- [ ] `reports.deliveryReport` matches the legacy CReportGenerator column structure and ordering
- [ ] `reports.deliveryReport` filters by date range on order creation date, and optionally by establishment, business kind, and consortium
- [ ] `reports.deliveryReport` excludes soft-deleted and canceled orders by default
- [ ] RPC method `reports.financialSummary` accepts `fromDate`, `toDate`, and optional `establishmentId`
- [ ] `reports.financialSummary` returns per-establishment rows with: establishmentName, invoiceTotal, paymentTotal, adjustmentAdditionalTotal, adjustmentDiscountTotal, netPosition
- [ ] `reports.financialSummary` calculates `netPosition` as `invoiceTotal - paymentTotal + adjustmentAdditionalTotal - adjustmentDiscountTotal`
- [ ] RPC method `reports.exportXlsx` accepts `reportType` ("delivery" or "financial") and the same params as the respective report method
- [ ] `reports.exportXlsx` generates an XLSX file using ExcelJS with proper column headers, formatting, and auto-width columns
- [ ] `reports.exportXlsx` returns `{ filename: string, data: string }` where `data` is base64-encoded XLSX content
- [ ] RPC method `reports.exportPdf` accepts `reportType` ("delivery", "financial", or "invoice") and params
- [ ] `reports.exportPdf` with `reportType="invoice"` generates a branded PDF with: WeKnock logo header, invoice number, establishment info, line items (Deliveries Fee, Subscription Fee/FeeOdin, Tips, SquareUp), total, balance
- [ ] `reports.exportPdf` with `reportType="delivery"` or `"financial"` generates a tabular PDF of the respective report data
- [ ] `reports.exportPdf` returns `{ filename: string, data: string }` where `data` is base64-encoded PDF content
- [ ] UI provides a ReportsPage with a report type selector (Delivery Report, Financial Summary)
- [ ] UI provides a parameter form with date range pickers, establishment dropdown, business kind dropdown, and consortium dropdown (visible per report type)
- [ ] UI provides a preview table that displays report data before export
- [ ] UI provides "Export XLSX" and "Export PDF" buttons that trigger server-side generation and download the resulting file
- [ ] All report RPC methods are restricted to admin-role users only
- [ ] Non-admin users receive `RpcError.forbidden` when calling any report method

## Constraints

- Server-side XLSX generation uses ExcelJS; no client-side spreadsheet libraries
- Server-side PDF generation uses PDFKit; no headless browser rendering
- Export file size must not exceed 50MB; for large datasets, paginate or limit rows and warn the user
- Delivery report queries must complete in under 3 seconds for up to 50,000 orders with proper indexing
- Financial summary uses aggregation queries (SUM, GROUP BY) rather than loading all records into memory
- PDF invoice layout must match the legacy format: header with branding, establishment details, line item table, totals section, balance
- All monetary values formatted to 2 decimal places in exported files
- Base64 response payload for exports should use streaming where possible to avoid memory spikes on large files

## Dependencies

- `specs/04_invoices/` — Invoice data for financial summary and PDF invoice generation
- `specs/04_payments/` — Payment data for financial summary
- `specs/04_adjustments/` — Adjustment data (additional vs discount) for financial summary
- `specs/03_orders_crud/` — Order data for delivery report
- `specs/02_establishments/` — Establishment lookup for filtering and grouping
- `specs/02_consortium/` — Consortium filtering for delivery report
- `specs/02_business_kind/` — Business kind filtering for delivery report
- `specs/01_auth_middleware/` — JWT role extraction for admin-only access control
- `specs/00_rpc_engine/` — RPC method registration, RpcContext, and RpcError
- `specs/00_database/` — Prisma schema for order, invoice, payment, adjustment, establishment models

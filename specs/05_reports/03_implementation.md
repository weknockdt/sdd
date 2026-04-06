# Reports & Export — Implementation

## Status
`pending`

## Modified Files

| File | Status | Notes |
|------|--------|-------|
| `packages/server/src/reports/reports.service.ts` | pending | ReportsService: deliveryReport, financialSummary data queries |
| `packages/server/src/reports/reports.handlers.ts` | pending | RPC handlers with requireAdmin and Zod validation |
| `packages/server/src/reports/generators/xlsx.generator.ts` | pending | ExcelJS XLSX generation for delivery and financial reports |
| `packages/server/src/reports/generators/pdf.generator.ts` | pending | PDFKit PDF generation for delivery, financial, and invoice reports |
| `packages/server/src/reports/generators/pdf.layout.ts` | pending | PDF layout constants and branding config |
| `packages/server/src/reports/index.ts` | pending | Barrel re-exports |
| `packages/server/src/index.ts` | pending | Register reports module with RPC engine |
| `packages/shared/src/validation/reports.ts` | pending | Zod schemas for report params |
| `packages/client/src/pages/reports/ReportsPage.tsx` | pending | Main reports page with type selector and parameter form |
| `packages/client/src/pages/reports/DeliveryReportTable.tsx` | pending | Preview table for delivery report |
| `packages/client/src/pages/reports/FinancialSummaryTable.tsx` | pending | Preview table for financial summary |
| `packages/client/src/pages/reports/useReports.ts` | pending | React hooks for report RPC calls and export |
| `packages/client/src/pages/reports/index.ts` | pending | Barrel file |
| `packages/client/src/router.tsx` | pending | Add reports route with admin-only guard |

## Implementation Notes

### Step 1: Validation schemas
Create `packages/shared/src/validation/reports.ts` with Zod schemas for `deliveryReportSchema`, `financialSummarySchema`, `exportXlsxSchema`, `exportPdfSchema`.

### Step 2: Reports service
Create `packages/server/src/reports/reports.service.ts`:
- `deliveryReport(params)`:
  1. Build Prisma query with includes:
     ```typescript
     prisma.order.findMany({
       where: {
         date: { gte: new Date(params.fromDate), lte: new Date(params.toDate) },
         status: { lt: 1000 },  // exclude canceled
         disabledAt: null,
         ...(params.establishmentId && { establishmentId: params.establishmentId }),
         ...(params.businessKindCode && { businessKindCode: params.businessKindCode }),
         ...(params.consortiumId && { establishment: { consortiumId: params.consortiumId } }),
       },
       include: {
         establishment: true,
         driver: { include: { person: true } },
         deliveryZone: true,
       },
       orderBy: { createdAt: 'asc' },
     })
     ```
  2. Map results to `DeliveryReportRow[]`: flatten establishment name, driver full name, delivery zone name, format status label from status code.

- `financialSummary(params)`:
  1. Use raw SQL for aggregation across invoices, payments, and adjustments grouped by establishment:
     ```sql
     SELECT
       e.id AS establishmentId,
       e.name AS establishmentName,
       COALESCE(inv.total, 0) AS invoiceTotal,
       COALESCE(pay.total, 0) AS paymentTotal,
       COALESCE(adj_add.total, 0) AS adjustmentAdditionalTotal,
       COALESCE(adj_disc.total, 0) AS adjustmentDiscountTotal,
       (COALESCE(inv.total, 0) - COALESCE(pay.total, 0)
        + COALESCE(adj_add.total, 0) - COALESCE(adj_disc.total, 0)) AS netPosition
     FROM biz_establishment e
     LEFT JOIN (
       SELECT establishmentId, SUM(amount) AS total
       FROM biz_invoice
       WHERE disabledAt IS NULL AND createdAt BETWEEN ? AND ?
       GROUP BY establishmentId
     ) inv ON e.id = inv.establishmentId
     LEFT JOIN (
       SELECT i.establishmentId, SUM(pi.amount) AS total
       FROM biz_payment_invoice pi
       JOIN biz_invoice i ON pi.invoiceId = i.id
       JOIN biz_payment p ON pi.paymentId = p.id
       WHERE p.disabledAt IS NULL AND p.createdAt BETWEEN ? AND ?
       GROUP BY i.establishmentId
     ) pay ON e.id = pay.establishmentId
     LEFT JOIN (
       SELECT establishmentId, SUM(amount) AS total
       FROM biz_adjustment
       WHERE type = 0 AND disabledAt IS NULL AND applyAt BETWEEN ? AND ?
       GROUP BY establishmentId
     ) adj_add ON e.id = adj_add.establishmentId
     LEFT JOIN (
       SELECT establishmentId, SUM(amount) AS total
       FROM biz_adjustment
       WHERE type = 1 AND disabledAt IS NULL AND applyAt BETWEEN ? AND ?
       GROUP BY establishmentId
     ) adj_disc ON e.id = adj_disc.establishmentId
     WHERE e.disabledAt IS NULL
     ${params.establishmentId ? 'AND e.id = ?' : ''}
     ORDER BY e.name ASC
     ```
  2. Filter out rows where all totals are zero (unless establishment was explicitly requested)

### Step 3: XLSX generator
Create `packages/server/src/reports/generators/xlsx.generator.ts`:
- `generateDeliveryXlsx(rows)`:
  1. Create ExcelJS workbook and worksheet named "Delivery Report"
  2. Define columns with headers matching the delivery report columns, set auto-width
  3. Add header row with bold font and gray background
  4. Iterate rows, add each as a worksheet row with number formatting for monetary columns (2 decimal places)
  5. Return `workbook.xlsx.writeBuffer()` as Buffer
- `generateFinancialXlsx(rows)`:
  1. Same pattern, columns: Establishment, Invoice Total, Payment Total, Adj. Additional, Adj. Discount, Net Position
  2. Add a summary row at the bottom with SUM formulas for each numeric column
  3. Return buffer

### Step 4: PDF generator
Create `packages/server/src/reports/generators/pdf.layout.ts`:
```typescript
export const PDF_LAYOUT = {
  margin: { top: 50, bottom: 50, left: 40, right: 40 },
  fontSize: { title: 18, subtitle: 12, body: 9, footer: 8 },
  colors: { primary: '#1a1a2e', accent: '#0f3460', light: '#e0e0e0' },
  logo: { width: 120, height: 40 },
  pageSize: 'LETTER' as const,
};
```

Create `packages/server/src/reports/generators/pdf.generator.ts`:
- `generateDeliveryPdf(rows)`:
  1. Create PDFKit document with letter size, landscape orientation for wide tables
  2. Add title "Delivery Report" and date range subtitle
  3. Draw table headers with accent background
  4. Iterate rows, draw each as a table row; handle page breaks
  5. Return document as Buffer via `doc.end()` piped to a writable buffer stream
- `generateFinancialPdf(rows)`: Same pattern, portrait orientation, fewer columns
- `generateInvoicePdf(data)`:
  1. Portrait orientation
  2. Header section: WeKnock logo (placeholder rectangle if logo file missing), company info aligned right
  3. Invoice info: invoice number, date, establishment name and address
  4. Line items table: Description | Amount columns. Rows: "Deliveries Fee", "Subscription Fee (FeeOdin)", "Tips", "SquareUp"
  5. Totals section: Subtotal, Total (bold), Balance
  6. Footer: "Thank you for your business" text

### Step 5: Export methods in service
Add to `reports.service.ts`:
- `exportXlsx(params)`:
  1. Fetch data via `deliveryReport()` or `financialSummary()` based on `reportType`
  2. Call corresponding XLSX generator
  3. Return `{ filename: 'delivery-report-{date}.xlsx', data: buffer.toString('base64') }`
- `exportPdf(params)`:
  1. If `reportType === 'invoice'`: fetch invoice via `prisma.invoice.findUnique(...)`, build `InvoicePdfData`, call `generateInvoicePdf()`
  2. Otherwise: fetch data via report methods, call corresponding PDF generator
  3. Return `{ filename: '{type}-{date}.pdf', data: buffer.toString('base64') }`

### Step 6: RPC handlers
Create `packages/server/src/reports/reports.handlers.ts`:
```typescript
// All handlers wrapped with requireAdmin()
// deliveryReportHandler: validate with deliveryReportSchema, call service.deliveryReport()
// financialSummaryHandler: validate with financialSummarySchema, call service.financialSummary()
// exportXlsxHandler: validate with exportXlsxSchema, call service.exportXlsx()
// exportPdfHandler: validate with exportPdfSchema, call service.exportPdf()
```

### Step 7: Register module
In `packages/server/src/index.ts`:
```typescript
import { deliveryReportHandler, financialSummaryHandler, exportXlsxHandler, exportPdfHandler } from './reports/reports.handlers';
engine.registerModule('reports', {
  deliveryReport: deliveryReportHandler,
  financialSummary: financialSummaryHandler,
  exportXlsx: exportXlsxHandler,
  exportPdf: exportPdfHandler,
});
```

### Step 8: Client hooks
Create `packages/client/src/pages/reports/useReports.ts`:
- `useDeliveryReport(params)`: Calls `reports.deliveryReport` RPC
- `useFinancialSummary(params)`: Calls `reports.financialSummary` RPC
- `useExport()`: Returns `{ exportXlsx, exportPdf }` functions that call export RPCs, decode base64, create Blob, trigger download via `URL.createObjectURL` and temporary `<a>` element click

### Step 9: Client pages
- `ReportsPage.tsx`:
  1. Report type tabs: "Delivery Report" | "Financial Summary"
  2. Parameter form: date range pickers (always visible), establishment dropdown, BK dropdown, consortium dropdown (visible only for delivery report)
  3. "Generate" button to fetch preview data
  4. Preview table (DeliveryReportTable or FinancialSummaryTable based on selected type)
  5. Action bar: "Export XLSX" and "Export PDF" buttons, disabled until preview data is loaded
- `DeliveryReportTable.tsx`: Scrollable table with all delivery report columns, sticky header
- `FinancialSummaryTable.tsx`: Table with financial summary columns, net position colored red (negative) or green (positive)

### Step 10: Route registration
In `packages/client/src/router.tsx`:
```typescript
{
  path: '/reports',
  element: <AdminGuard><ReportsPage /></AdminGuard>,
}
```

### Step 11: Validate
- Run `npx tsc --noEmit` to confirm all types compile
- Test delivery report with seed data
- Test financial summary aggregation
- Test XLSX export and verify file opens correctly
- Test PDF export and verify layout
- Test invoice PDF with branded layout

## Changelog

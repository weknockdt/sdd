# Reports & Export — Design

## Technical Decisions

**Server-side file generation with ExcelJS and PDFKit**
Unlike the invoice module which uses client-side export for small datasets, the reports module generates files server-side. This decision is driven by: (1) delivery reports can span tens of thousands of rows, making client-side generation slow and memory-intensive, (2) PDF invoice generation requires precise layout control matching the legacy format, (3) server-side generation allows consistent output regardless of browser capabilities. ExcelJS provides streaming XLSX generation to handle large datasets without memory spikes. PDFKit provides programmatic PDF layout without headless browser dependencies.

**Base64 response payload for file delivery**
Export methods return `{ filename: string, data: string }` where `data` is base64-encoded file content. The client decodes and triggers a browser download via `Blob` + `URL.createObjectURL`. This approach works within the existing JSON-RPC transport without requiring a separate file download endpoint or multipart responses. For very large files, the 50MB limit ensures the JSON payload stays within reasonable memory bounds.

**Shared report data layer reused by preview and export**
The `reports.deliveryReport` and `reports.financialSummary` methods return raw JSON data used for both the UI preview table and as input to the export methods. The `reports.exportXlsx` and `reports.exportPdf` methods internally call the same data-fetching functions, then pipe the results through the file generation layer. This avoids duplicating query logic and ensures the exported file matches the preview exactly.

**PDF invoice layout matching legacy format**
The PDF invoice uses PDFKit to replicate the legacy invoice document: WeKnock logo at top-left, invoice number and date at top-right, establishment name and address block, a table with line items (Deliveries Fee, Subscription Fee/FeeOdin, Tips, SquareUp), subtotal, total, and balance. Font sizes, margins, and table column widths are defined as constants in a layout configuration object for easy adjustment.

**Admin-only access for all report methods**
Reports expose financial data across all establishments and are restricted to admin users. Restaurant users access their own data through the dashboard module, not through reports. This simplifies authorization (single requireAdmin guard on all report handlers) and prevents accidental data leakage across establishment boundaries.

## Interfaces

```typescript
// packages/server/src/reports/reports.service.ts

export interface DeliveryReportParams {
  fromDate: string;
  toDate: string;
  establishmentId?: number;
  businessKindCode?: number;
  consortiumId?: number;
}

export interface DeliveryReportRow {
  establishment: string;
  driverName: string;
  deliveryZone: string;
  clientAddress: string;
  phone: string;
  status: number;
  statusLabel: string;
  businessKind: string;
  ticket: string;
  amount: number;
  fee: number;
  feeDriver: number;
  feeKK: number;
  tip: number;
  miles: number;
  createdAt: string;
}

export interface FinancialSummaryParams {
  fromDate: string;
  toDate: string;
  establishmentId?: number;
}

export interface FinancialSummaryRow {
  establishmentId: number;
  establishmentName: string;
  invoiceTotal: number;
  paymentTotal: number;
  adjustmentAdditionalTotal: number;
  adjustmentDiscountTotal: number;
  netPosition: number;
}

export interface ExportParams {
  reportType: 'delivery' | 'financial' | 'invoice';
  fromDate?: string;
  toDate?: string;
  establishmentId?: number;
  businessKindCode?: number;
  consortiumId?: number;
  invoiceId?: number;  // required when reportType='invoice'
}

export interface ExportResult {
  filename: string;
  data: string;  // base64-encoded file content
}

export interface ReportsService {
  deliveryReport(params: DeliveryReportParams): Promise<DeliveryReportRow[]>;
  financialSummary(params: FinancialSummaryParams): Promise<FinancialSummaryRow[]>;
  exportXlsx(params: ExportParams): Promise<ExportResult>;
  exportPdf(params: ExportParams): Promise<ExportResult>;
}

// packages/server/src/reports/reports.handlers.ts

import { RpcHandler } from '../rpc/engine';

export const deliveryReportHandler: RpcHandler;
export const financialSummaryHandler: RpcHandler;
export const exportXlsxHandler: RpcHandler;
export const exportPdfHandler: RpcHandler;

// Registration: engine.registerModule('reports', { deliveryReport, financialSummary, exportXlsx, exportPdf })
```

```typescript
// packages/server/src/reports/generators/xlsx.generator.ts

import { DeliveryReportRow, FinancialSummaryRow } from '../reports.service';

export function generateDeliveryXlsx(rows: DeliveryReportRow[]): Promise<Buffer>;
export function generateFinancialXlsx(rows: FinancialSummaryRow[]): Promise<Buffer>;
```

```typescript
// packages/server/src/reports/generators/pdf.generator.ts

import { DeliveryReportRow, FinancialSummaryRow } from '../reports.service';

export interface InvoicePdfData {
  invoiceNumber: number;
  establishmentName: string;
  establishmentAddress: string;
  createdAt: string;
  lineItems: {
    description: string;
    amount: number;
  }[];
  total: number;
  balance: number;
}

export function generateDeliveryPdf(rows: DeliveryReportRow[]): Promise<Buffer>;
export function generateFinancialPdf(rows: FinancialSummaryRow[]): Promise<Buffer>;
export function generateInvoicePdf(data: InvoicePdfData): Promise<Buffer>;
```

```typescript
// packages/shared/src/validation/reports.ts

import { z } from 'zod';

export const deliveryReportSchema = z.object({
  fromDate: z.string().datetime(),
  toDate: z.string().datetime(),
  establishmentId: z.number().int().positive().optional(),
  businessKindCode: z.number().int().optional(),
  consortiumId: z.number().int().positive().optional(),
});

export const financialSummarySchema = z.object({
  fromDate: z.string().datetime(),
  toDate: z.string().datetime(),
  establishmentId: z.number().int().positive().optional(),
});

export const exportXlsxSchema = z.object({
  reportType: z.enum(['delivery', 'financial']),
  fromDate: z.string().datetime().optional(),
  toDate: z.string().datetime().optional(),
  establishmentId: z.number().int().positive().optional(),
  businessKindCode: z.number().int().optional(),
  consortiumId: z.number().int().positive().optional(),
});

export const exportPdfSchema = z.object({
  reportType: z.enum(['delivery', 'financial', 'invoice']),
  fromDate: z.string().datetime().optional(),
  toDate: z.string().datetime().optional(),
  establishmentId: z.number().int().positive().optional(),
  businessKindCode: z.number().int().optional(),
  consortiumId: z.number().int().positive().optional(),
  invoiceId: z.number().int().positive().optional(),
}).refine(
  (data) => data.reportType !== 'invoice' || data.invoiceId != null,
  { message: 'invoiceId is required when reportType is "invoice"' }
);
```

```typescript
// packages/client/src/pages/reports/ReportsPage.tsx

export interface ReportsPageProps {}

// Layout:
// - Header: "Reports" title
// - Report type selector: tabs or dropdown (Delivery Report, Financial Summary)
// - Parameter form: date range pickers, establishment dropdown, BK dropdown, consortium dropdown
//   (fields shown/hidden based on selected report type)
// - Preview table: displays report data in a scrollable table
// - Action bar: "Export XLSX" button, "Export PDF" button
```

## File Structure

| File | Action | Description |
|------|--------|-------------|
| `packages/server/src/reports/reports.service.ts` | create | ReportsService: deliveryReport, financialSummary data queries |
| `packages/server/src/reports/reports.handlers.ts` | create | RPC handlers wrapped with requireAdmin, Zod validation |
| `packages/server/src/reports/generators/xlsx.generator.ts` | create | ExcelJS-based XLSX generation for delivery and financial reports |
| `packages/server/src/reports/generators/pdf.generator.ts` | create | PDFKit-based PDF generation for delivery, financial, and invoice reports |
| `packages/server/src/reports/generators/pdf.layout.ts` | create | PDF layout constants: margins, fonts, column widths, branding config |
| `packages/server/src/reports/index.ts` | create | Barrel file re-exporting service, handlers, generators |
| `packages/server/src/index.ts` | modify | Register reports module with RPC engine |
| `packages/shared/src/validation/reports.ts` | create | Zod schemas for all report RPC params |
| `packages/client/src/pages/reports/ReportsPage.tsx` | create | Main reports page with type selector, parameter form, preview table |
| `packages/client/src/pages/reports/DeliveryReportTable.tsx` | create | Preview table component for delivery report data |
| `packages/client/src/pages/reports/FinancialSummaryTable.tsx` | create | Preview table component for financial summary data |
| `packages/client/src/pages/reports/useReports.ts` | create | React hooks for report RPC calls, export triggers, and state |
| `packages/client/src/pages/reports/index.ts` | create | Barrel file for reports page components |
| `packages/client/src/router.tsx` | modify | Add reports route with admin-only route guard |

## Discarded Alternatives

**Client-side XLSX/PDF generation for all reports**
Generating files entirely in the browser using SheetJS and jsPDF was considered, consistent with the invoice module's approach. This was rejected because delivery reports can contain 50K+ rows which would cause browser memory issues and UI freezing during generation. Server-side generation with ExcelJS streaming handles large datasets efficiently, and PDFKit provides more precise layout control than jsPDF for the branded invoice PDF.

**Dedicated file download HTTP endpoint instead of base64 in JSON-RPC**
A separate `GET /reports/download/:token` endpoint was considered, where the RPC method returns a temporary download token and the client fetches the file via a standard HTTP GET. This was rejected because it introduces a second transport mechanism outside JSON-RPC, requires temporary file storage or token-to-buffer mapping with expiry, and adds complexity to the architecture. The base64 approach keeps everything within the existing JSON-RPC transport and is sufficient for files under 50MB.

**Streaming PDF generation with chunked transfer encoding**
Using Node.js streams to pipe PDFKit output directly to the HTTP response was considered for very large PDFs. This was rejected because the JSON-RPC protocol expects a single JSON response object, making streaming incompatible without breaking the protocol. The buffer-then-encode approach is simpler and the 50MB limit ensures manageable response sizes.

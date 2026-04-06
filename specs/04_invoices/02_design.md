# Invoice Management — Design

## Technical Decisions

**Sequential invoice numbering with database-level locking**
Invoice numbers must be sequential per establishment with no gaps. We use a `SELECT MAX(number) FROM invoice WHERE establishmentId = ? FOR UPDATE` inside a Prisma `$transaction` to obtain the next number. The `FOR UPDATE` row-level lock prevents concurrent invoice creation for the same establishment from producing duplicate numbers. This is simpler and more reliable than an application-level mutex or a separate sequence table, and MySQL 8's InnoDB handles the lock efficiently with minimal contention since invoice creation is a low-frequency operation.

**Atomic order aggregation and status transition**
Invoice creation aggregates orders and transitions their status in a single Prisma interactive transaction (`prisma.$transaction(async (tx) => { ... })`). This ensures that if any step fails — finding orders, creating the invoice, or updating order statuses — the entire operation rolls back. The alternative of using nested writes was rejected because the logic requires conditional checks (e.g., verifying orders exist) between database operations.

**Report code pattern for search filtering**
The legacy system uses numeric `reportCode` values (0, 1, 2) to switch between different invoice views. We preserve this convention rather than introducing named filter strings to maintain compatibility with the legacy UI patterns and minimize migration friction. The mapping is: 0 = unpaid (paidAt IS NULL OR balance != 0), 1 = balance < 0 (establishment owes), 2 = balance >= 0 (credit/receivable).

**Client-side PDF/XLS export**
PDF generation uses `jsPDF` with `jspdf-autotable` and XLS export uses `xlsx` (SheetJS), both running entirely in the browser. This avoids server-side dependencies, eliminates file storage concerns, and allows instant export without network roundtrips. The trade-off is that very large datasets (>10K rows) may be slow to render client-side, but this is acceptable given typical invoice volumes.

**Decimal.js for monetary calculations**
All server-side monetary arithmetic (summing order amounts, fees, tips) uses Prisma's `Decimal` type which maps to MySQL `DECIMAL(12,2)`. In the application layer, we use Prisma's returned Decimal objects and convert to number only at the serialization boundary. This prevents floating-point rounding errors that could cause balance discrepancies.

## Interfaces

```typescript
// packages/server/src/invoices/invoices.service.ts

export interface InvoiceSearchParams {
  establishmentId?: number;
  reportCode?: number;    // 0=unpaid, 1=balance<0, 2=balance>=0
  fromDate?: string;      // ISO date string
  toDate?: string;        // ISO date string
}

export interface InvoiceSearchResult {
  id: number;
  number: number;
  establishmentId: number;
  establishmentName: string;
  amount: number;
  fee: number;
  feeOdin: number;
  tip: number;
  squareUp: number;
  balance: number;
  paidAt: string | null;
  paidBy: number | null;
  createdAt: string;
}

export interface InvoiceDetail extends InvoiceSearchResult {
  establishment: {
    id: number;
    name: string;
    businessKindCode: string;
  };
  orders: InvoiceOrder[];
  paymentLinks: InvoicePaymentLink[];
}

export interface InvoiceOrder {
  id: number;
  orderNumber: string;
  date: string;
  amount: number;
  fee: number;
  feeOdin: number;
  tip: number;
  squareUp: number;
  status: number;
}

export interface InvoicePaymentLink {
  paymentId: number;
  amount: number;
  payment: {
    id: number;
    createdAt: string;
    methods: {
      method: string;
      detail: string | null;
      amount: number;
    }[];
  };
}

export interface InvoiceCreateParams {
  establishmentId: number;
  fromDate: string;
  toDate: string;
  businessKindCode?: string;
}

export interface InvoiceService {
  search(params: InvoiceSearchParams): Promise<InvoiceSearchResult[]>;
  getById(id: number): Promise<InvoiceDetail>;
  create(params: InvoiceCreateParams, userId: number): Promise<InvoiceDetail>;
  markAsPaid(invoiceId: number, userId: number): Promise<void>;
  delete(invoiceId: number, userId: number): Promise<void>;
}

// packages/server/src/invoices/invoices.handlers.ts

import { RpcHandler } from '../rpc/engine';

export const searchHandler: RpcHandler;
export const getByIdHandler: RpcHandler;
export const createHandler: RpcHandler;
export const markAsPaidHandler: RpcHandler;
export const deleteHandler: RpcHandler;

// Registration: engine.registerModule('invoices', { search, getById, create, markAsPaid, delete })
```

```typescript
// packages/shared/src/validation/invoices.ts

import { z } from 'zod';

export const invoiceSearchSchema = z.object({
  establishmentId: z.number().int().positive().optional(),
  reportCode: z.number().int().min(0).max(2).optional(),
  fromDate: z.string().datetime().optional(),
  toDate: z.string().datetime().optional(),
});

export const invoiceCreateSchema = z.object({
  establishmentId: z.number().int().positive(),
  fromDate: z.string().datetime(),
  toDate: z.string().datetime(),
  businessKindCode: z.string().optional(),
});

export const invoiceGetByIdSchema = z.object({
  id: z.number().int().positive(),
});

export const invoiceMarkAsPaidSchema = z.object({
  invoiceId: z.number().int().positive(),
});

export const invoiceDeleteSchema = z.object({
  invoiceId: z.number().int().positive(),
});
```

```typescript
// packages/client/src/pages/invoices/InvoicesPage.tsx

export interface InvoicesPageProps {}

// Dual-list layout: left panel = invoices to pay (balance > 0, red),
// right panel = accounts receivable (balance < 0, blue).
// Each list item shows: number, establishment, amount, balance, date.
// Action buttons: Mark as Paid, Delete, Export PDF, Export XLS.
```

## File Structure

| File | Action | Description |
|------|--------|-------------|
| `packages/server/src/invoices/invoices.service.ts` | create | InvoiceService implementation: search, getById, create, markAsPaid, delete |
| `packages/server/src/invoices/invoices.handlers.ts` | create | RPC handlers wrapping InvoiceService methods with validation |
| `packages/server/src/invoices/index.ts` | create | Barrel file re-exporting service, handlers, and types |
| `packages/server/src/index.ts` | modify | Register invoices module with RPC engine |
| `packages/shared/src/validation/invoices.ts` | create | Zod schemas for all invoice RPC params |
| `packages/client/src/pages/invoices/InvoicesPage.tsx` | create | Main invoices page with dual-list layout |
| `packages/client/src/pages/invoices/InvoiceDetail.tsx` | create | Invoice detail view with orders and payment breakdown |
| `packages/client/src/pages/invoices/InvoiceCreateDialog.tsx` | create | Dialog for creating new invoices with date range and establishment selection |
| `packages/client/src/pages/invoices/useInvoices.ts` | create | React hooks for invoice RPC calls and state management |
| `packages/client/src/pages/invoices/invoiceExport.ts` | create | PDF (jsPDF) and XLS (SheetJS) export functions |
| `packages/client/src/pages/invoices/index.ts` | create | Barrel file for invoice page components |

## Discarded Alternatives

**Server-side PDF generation with Puppeteer/wkhtmltopdf**
Generating PDFs on the server using headless browser rendering was considered for consistent output across clients. This was rejected because it introduces heavy server dependencies (Chromium binary or wkhtmltopdf), increases server resource consumption, requires file storage or streaming infrastructure, and adds latency. Client-side generation with jsPDF is sufficient for invoice documents which have a predictable tabular layout, and it eliminates the need for server-side file management entirely.

**UUID-based invoice identification instead of sequential numbers**
Using UUIDs as the primary invoice identifier was considered for global uniqueness and avoiding the sequential number lock. This was rejected because the legacy system and its users rely on sequential human-readable invoice numbers for communication, accounting, and regulatory compliance. The sequential numbers per establishment are a core business requirement, not a technical convenience.

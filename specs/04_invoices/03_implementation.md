# Invoice Management — Implementation

## Status
`pending`

## Modified Files

| File | Status | Notes |
|------|--------|-------|
| `packages/server/src/invoices/invoices.service.ts` | pending | InvoiceService: search, getById, create, markAsPaid, delete |
| `packages/server/src/invoices/invoices.handlers.ts` | pending | RPC handlers with Zod validation for all invoice methods |
| `packages/server/src/invoices/index.ts` | pending | Barrel re-exports |
| `packages/server/src/index.ts` | pending | Register invoices module with RPC engine |
| `packages/shared/src/validation/invoices.ts` | pending | Zod schemas for invoice params |
| `packages/client/src/pages/invoices/InvoicesPage.tsx` | pending | Dual-list layout with pay/receivable panels |
| `packages/client/src/pages/invoices/InvoiceDetail.tsx` | pending | Detail view with orders and payment breakdown |
| `packages/client/src/pages/invoices/InvoiceCreateDialog.tsx` | pending | Create dialog with establishment and date range inputs |
| `packages/client/src/pages/invoices/useInvoices.ts` | pending | React hooks for invoice RPC calls |
| `packages/client/src/pages/invoices/invoiceExport.ts` | pending | Client-side PDF/XLS export functions |
| `packages/client/src/pages/invoices/index.ts` | pending | Barrel file |

## Implementation Notes

### Step 1: Validation schemas
Create `packages/shared/src/validation/invoices.ts` with Zod schemas for `invoiceSearchSchema`, `invoiceCreateSchema`, `invoiceGetByIdSchema`, `invoiceMarkAsPaidSchema`, `invoiceDeleteSchema`.

### Step 2: Invoice service
Create `packages/server/src/invoices/invoices.service.ts`:
- `search()`: Build Prisma `where` clause dynamically based on reportCode. reportCode 0: `OR: [{ paidAt: null }, { balance: { not: 0 } }]`. reportCode 1: `balance: { lt: 0 }`. reportCode 2: `balance: { gte: 0 }`. Filter by establishmentId, fromDate/toDate on `createdAt`. Exclude `disabledAt IS NOT NULL`. Order by `number ASC`.
- `getById()`: `prisma.invoice.findUnique({ where: { id }, include: { establishment: true, orders: true, paymentInvoices: { include: { payment: { include: { paymentInvoiceMethods: true } } } } } })`. Throw `RpcError.notFound` if missing.
- `create()`: Inside `prisma.$transaction(async (tx) => { ... })`:
  1. Find reviewed orders: `tx.order.findMany({ where: { establishmentId, status: 500, invoiceId: null, date: { gte: fromDate, lte: toDate }, ...(businessKindCode && { businessKindCode }) } })`
  2. Throw error if no orders found
  3. Get next number: `SELECT MAX(number) FROM invoice WHERE establishmentId = ? FOR UPDATE` via `tx.$queryRaw`
  4. Calculate totals by summing order fields: amount, fee, feeOdin, tip, squareUp
  5. Create invoice with `tx.invoice.create({ data: { number: nextNumber, establishmentId, amount, fee, feeOdin, tip, squareUp, balance: amount, createdBy: userId } })`
  6. Update orders: `tx.order.updateMany({ where: { id: { in: orderIds } }, data: { status: 600, invoiceId: invoice.id } })`
- `markAsPaid()`: `prisma.invoice.update({ where: { id }, data: { paidAt: new Date(), paidBy: userId, balance: 0 } })`
- `delete()`: `prisma.invoice.update({ where: { id }, data: { disabledAt: new Date(), disabledBy: userId } })`

### Step 3: RPC handlers
Create `packages/server/src/invoices/invoices.handlers.ts`:
```typescript
// searchHandler: validate with invoiceSearchSchema, call service.search()
// getByIdHandler: validate with invoiceGetByIdSchema, call service.getById()
// createHandler: validate with invoiceCreateSchema, extract userId from ctx, call service.create()
// markAsPaidHandler: validate with invoiceMarkAsPaidSchema, extract userId from ctx, call service.markAsPaid()
// deleteHandler: validate with invoiceDeleteSchema, extract userId from ctx, call service.delete()
```

### Step 4: Register module
In `packages/server/src/index.ts`:
```typescript
import { searchHandler, getByIdHandler, createHandler, markAsPaidHandler, deleteHandler } from './invoices/invoices.handlers';
engine.registerModule('invoices', {
  search: searchHandler,
  getById: getByIdHandler,
  create: createHandler,
  markAsPaid: markAsPaidHandler,
  delete: deleteHandler,
});
```

### Step 5: Client hooks
Create `packages/client/src/pages/invoices/useInvoices.ts` with hooks: `useInvoiceSearch`, `useInvoiceDetail`, `useInvoiceCreate`, `useInvoiceMarkAsPaid`, `useInvoiceDelete`. Each wraps an RPC call with loading/error state.

### Step 6: Client pages
- `InvoicesPage.tsx`: Date range filters, establishment dropdown, two panels (to-pay with red styling, receivable with blue styling). Each row shows number, establishment name, amount, balance, date. Action buttons per row.
- `InvoiceDetail.tsx`: Shows full invoice with order table and payment links with method breakdown.
- `InvoiceCreateDialog.tsx`: Modal with establishment select, date range pickers, optional business kind filter, submit button.

### Step 7: Export functions
Create `packages/client/src/pages/invoices/invoiceExport.ts`:
- `exportInvoicePdf(invoice)`: Uses jsPDF + jspdf-autotable to render invoice header, order table, totals.
- `exportInvoiceXls(invoices)`: Uses SheetJS to create workbook with invoice summary sheet.

### Step 8: Validate
- Run `npx tsc --noEmit` to confirm all types compile
- Verify invoice creation flow with seed data

## Changelog

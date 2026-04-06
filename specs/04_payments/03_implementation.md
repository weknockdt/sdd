# Payment Processing — Implementation

## Status
`pending`

## Modified Files

| File | Status | Notes |
|------|--------|-------|
| `packages/server/src/payments/payments.service.ts` | pending | PaymentService: search, create (cascade), delete (cascade reverse) |
| `packages/server/src/payments/payments.handlers.ts` | pending | RPC handlers with Zod validation |
| `packages/server/src/payments/index.ts` | pending | Barrel re-exports |
| `packages/server/src/index.ts` | pending | Register payments module with RPC engine |
| `packages/shared/src/validation/payments.ts` | pending | Zod schemas with payment method enum and refinements |
| `packages/client/src/pages/payments/PaymentsPage.tsx` | pending | 3-panel layout: payments list, methods, invoices |
| `packages/client/src/pages/payments/PaymentCreateDialog.tsx` | pending | Create dialog with invoice allocation and method inputs |
| `packages/client/src/pages/payments/usePayments.ts` | pending | React hooks for payment RPC calls |
| `packages/client/src/pages/payments/index.ts` | pending | Barrel file |

## Implementation Notes

### Step 1: Validation schemas
Create `packages/shared/src/validation/payments.ts` with `paymentSearchSchema`, `paymentCreateSchema` (with refinement for Check detail and sum validations), `paymentDeleteSchema`.

### Step 2: Payment service
Create `packages/server/src/payments/payments.service.ts`:
- `search()`:
  - reportCode 0 (default): `prisma.payment.findMany` with includes for `paymentInvoices` (with invoice and establishment) and `paymentInvoiceMethods`. Filter by date range, optional establishment name via join. Exclude `disabledAt IS NOT NULL`.
  - reportCode 1: Same query, results grouped by establishment name in application layer.
  - reportCode 2: Aggregated query using `prisma.$queryRaw` with `GROUP BY establishment.name` returning totals per establishment.
- `create()`: Inside `prisma.$transaction(async (tx) => { ... })`:
  1. Validate allocation sum equals amount: `allocations.reduce((s, a) => s + a.amount, 0) === amount`
  2. Validate method sum equals amount: `methods.reduce((s, m) => s + m.amount, 0) === amount`
  3. Verify all referenced invoices exist and are not soft-deleted
  4. Create payment: `tx.payment.create({ data: { amount, createdBy: userId } })`
  5. For each allocation: `tx.paymentInvoice.create({ data: { paymentId, invoiceId, amount } })`
  6. For each method: `tx.paymentInvoiceMethod.create({ data: { paymentId, method, detail, amount } })`
  7. CASCADE: For each allocation: `tx.invoice.update({ where: { id: invoiceId }, data: { balance: { decrement: allocationAmount } } })`
  8. Check each updated invoice: if `balance === 0`, set `paidAt: new Date(), paidBy: userId`
- `delete()`: Inside `prisma.$transaction(async (tx) => { ... })`:
  1. Load payment with all paymentInvoice records
  2. CASCADE REVERSE: For each paymentInvoice: `tx.invoice.update({ data: { balance: { increment: allocationAmount }, paidAt: null, paidBy: null } })`
  3. Soft-delete: `tx.paymentInvoiceMethod.updateMany({ where: { paymentId }, data: { disabledAt, disabledBy } })`
  4. Soft-delete: `tx.paymentInvoice.updateMany({ where: { paymentId }, data: { disabledAt, disabledBy } })`
  5. Soft-delete: `tx.payment.update({ where: { id }, data: { disabledAt, disabledBy } })`

### Step 3: RPC handlers
Create `packages/server/src/payments/payments.handlers.ts`:
```typescript
// searchHandler: validate with paymentSearchSchema, call service.search()
// createHandler: validate with paymentCreateSchema, extract userId from ctx, call service.create()
// deleteHandler: validate with paymentDeleteSchema, extract userId from ctx, call service.delete()
```

### Step 4: Register module
In `packages/server/src/index.ts`:
```typescript
import { searchHandler, createHandler, deleteHandler } from './payments/payments.handlers';
engine.registerModule('payments', {
  search: searchHandler,
  create: createHandler,
  delete: deleteHandler,
});
```

### Step 5: Client pages
- `PaymentsPage.tsx`: Date range filter bar, establishment name search input, report code tabs (Detail/By Name/Grouped). 3-panel layout: left panel for payment list, center for methods breakdown, right for associated invoices.
- `PaymentCreateDialog.tsx`: Amount input, dynamic invoice allocation rows (add/remove), dynamic method rows with dropdown (Cash/CreditCard/DebitCard/Check/Online/Zelle/Venmo), conditional detail input for Check. Running totals showing allocation sum and method sum vs payment amount.

### Step 6: Validate
- Run `npx tsc --noEmit` to confirm all types compile
- Test payment creation with multiple invoices and methods using seed data
- Verify cascade balance updates and cascade reverse on deletion

## Changelog

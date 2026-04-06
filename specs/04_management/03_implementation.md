# Management Panel — Implementation

## Status
`pending`

## Modified Files

| File | Status | Notes |
|------|--------|-------|
| `packages/server/src/management/management.service.ts` | pending | ManagementService: overview, generateInvoices, generatePayroll |
| `packages/server/src/management/management.handlers.ts` | pending | RPC handlers wrapped with requireAdmin and Zod validation |
| `packages/server/src/management/admin.guard.ts` | pending | requireAdmin HOF for admin-only access control |
| `packages/server/src/management/index.ts` | pending | Barrel re-exports |
| `packages/server/src/index.ts` | pending | Register management module with RPC engine |
| `packages/shared/src/validation/management.ts` | pending | Zod schemas for management params |
| `packages/client/src/pages/management/ManagementPage.tsx` | pending | Dashboard with action cards, footer totals, zero-value toggle |
| `packages/client/src/pages/management/GenerateInvoicesDialog.tsx` | pending | Batch invoice generation wizard dialog |
| `packages/client/src/pages/management/GeneratePayrollDialog.tsx` | pending | Payroll generation dialog with date range and optional driver filter |
| `packages/client/src/pages/management/useManagement.ts` | pending | React hooks for management RPC calls |
| `packages/client/src/pages/management/index.ts` | pending | Barrel file |
| `packages/client/src/router.tsx` | pending | Add management route with admin-only route guard |

## Implementation Notes

### Step 1: Admin guard
Create `packages/server/src/management/admin.guard.ts`:
```typescript
import { RpcHandler, RpcContext } from '../rpc/engine';
import { RpcError } from '../rpc/errors';

export function requireAdmin(handler: RpcHandler): RpcHandler {
  return async (params: unknown, ctx: RpcContext) => {
    if (!ctx.user || ctx.user.role !== 'admin') {
      throw RpcError.forbidden('Access restricted to administrators');
    }
    return handler(params, ctx);
  };
}
```

### Step 2: Validation schemas
Create `packages/shared/src/validation/management.ts` with `overviewSchema`, `generateInvoicesSchema`, `generatePayrollSchema`.

### Step 3: Management service
Create `packages/server/src/management/management.service.ts`:
- `overview()`:
  1. Build date range WHERE clause from optional `fromDate`/`toDate`, always include `disabledAt IS NULL`
  2. Execute raw aggregation query:
     ```sql
     SELECT
       COALESCE(SUM(CASE WHEN balance > 0 THEN balance ELSE 0 END), 0) AS totalToPay,
       COALESCE(SUM(CASE WHEN balance < 0 THEN ABS(balance) ELSE 0 END), 0) AS totalReceivable,
       COUNT(*) AS invoiceCount
     FROM biz_invoice
     WHERE disabledAt IS NULL
       AND (fromDate IS NULL OR createdAt >= fromDate)
       AND (toDate IS NULL OR createdAt <= toDate)
     ```
  3. Separate query for payment count:
     ```sql
     SELECT COUNT(*) AS paymentCount
     FROM biz_payment
     WHERE disabledAt IS NULL
       AND (fromDate IS NULL OR createdAt >= fromDate)
       AND (toDate IS NULL OR createdAt <= toDate)
     ```
  4. Convert Decimal results to number using `Math.round(x * 100) / 100` for display precision
  5. Return `{ totalToPay, totalReceivable, invoiceCount, paymentCount }`

- `generateInvoices()`:
  1. Find all reviewed orders (status 500) without `invoiceId` in the date range, optionally filtered by `establishmentId` and `businessKindCode`
  2. Group orders by `establishmentId` in application layer
  3. Import and call `InvoiceService.create()` for each establishment group inside a try/catch:
     ```typescript
     const results: GenerateInvoicesResult = { generatedCount: 0, establishments: [], errors: [] };
     for (const [estId, orders] of Object.entries(groupedOrders)) {
       try {
         const invoice = await invoiceService.create({
           establishmentId: Number(estId),
           fromDate: params.fromDate,
           toDate: params.toDate,
           businessKindCode: params.businessKindCode,
         }, userId);
         results.generatedCount++;
         results.establishments.push({
           establishmentId: Number(estId),
           establishmentName: invoice.establishment.name,
           invoiceId: invoice.id,
           invoiceNumber: invoice.number,
           amount: invoice.amount,
           orderCount: invoice.orders.length,
         });
       } catch (err) {
         results.errors.push({
           establishmentId: Number(estId),
           establishmentName: orders[0].establishment?.name ?? 'Unknown',
           error: err instanceof Error ? err.message : String(err),
         });
       }
     }
     ```
  4. Return the results summary

- `generatePayroll()`:
  1. Inside `prisma.$transaction(async (tx) => { ... })`:
  2. Find all eligible driver adjustments:
     ```typescript
     tx.adjustment.findMany({
       where: {
         userId: { not: null },
         payrollId: null,
         disabledAt: null,
         applyAt: { gte: fromDate, lte: toDate },
         ...(driverId && { userId: driverId }),
       },
       include: { user: { include: { person: true } } },
     })
     ```
  3. Calculate total amount: sum all adjustment amounts (Additional adds, Discount subtracts)
     ```typescript
     const totalAmount = adjustments.reduce((sum, adj) => {
       const value = adj.type === 0 ? adj.amount : -adj.amount;
       return Math.round((sum + value) * 100) / 100;
     }, 0);
     ```
  4. Create payroll record:
     ```typescript
     tx.payroll.create({
       data: {
         fromDate: new Date(fromDate),
         toDate: new Date(toDate),
         totalAmount,
         driverCount: new Set(adjustments.map(a => a.userId)).size,
         adjustmentCount: adjustments.length,
         createdBy: userId,
       },
     })
     ```
  5. Link adjustments to payroll:
     ```typescript
     tx.adjustment.updateMany({
       where: {
         id: { in: adjustments.map(a => a.id) },
         payrollId: null,  // re-check to prevent race conditions
       },
       data: { payrollId: payroll.id },
     })
     ```
  6. Return `{ payrollId, driverCount, totalAmount, adjustmentCount, period: { fromDate, toDate } }`

### Step 4: RPC handlers
Create `packages/server/src/management/management.handlers.ts`:
```typescript
// overviewHandler: validate with overviewSchema, call service.overview()
// generateInvoicesHandler: validate with generateInvoicesSchema, extract userId from ctx, call service.generateInvoices()
// generatePayrollHandler: validate with generatePayrollSchema, extract userId from ctx, call service.generatePayroll()
// All handlers wrapped with requireAdmin()
```

### Step 5: Register module
In `packages/server/src/index.ts`:
```typescript
import { overviewHandler, generateInvoicesHandler, generatePayrollHandler } from './management/management.handlers';
engine.registerModule('management', {
  overview: overviewHandler,
  generateInvoices: generateInvoicesHandler,
  generatePayroll: generatePayrollHandler,
});
```

### Step 6: Client hooks
Create `packages/client/src/pages/management/useManagement.ts` with hooks: `useOverview`, `useGenerateInvoices`, `useGeneratePayroll`. Each wraps an RPC call with loading/error/success state.

### Step 7: Client pages
- `ManagementPage.tsx`:
  1. Date range filter bar at the top
  2. Overview section displaying totalToPay, totalReceivable, invoiceCount, paymentCount as summary cards
  3. Three action cards: "Invoices" (opens GenerateInvoicesDialog), "Accounts" (navigates to invoices page with filter), "Payments" (navigates to payments page)
  4. "View zero-value transactions" checkbox toggle — filters client-side to show/hide items with balance=0 or amount=0
  5. Footer bar: "To Pay: $X,XXX.XX" (red text) | "Receivable: $X,XXX.XX" (blue text)

- `GenerateInvoicesDialog.tsx`:
  1. Date range pickers (fromDate, toDate)
  2. Establishment dropdown (optional — if omitted, generates for all with reviewed orders)
  3. Business kind filter dropdown (optional)
  4. Submit button calls `management.generateInvoices`
  5. Results view: table showing generated invoices per establishment, error rows highlighted in red
  6. Close button

- `GeneratePayrollDialog.tsx`:
  1. Date range pickers (fromDate, toDate)
  2. Optional driver search/select
  3. Submit button calls `management.generatePayroll`
  4. Results view: payrollId, driver count, total amount, adjustment count
  5. Close button

### Step 8: Route registration
In `packages/client/src/router.tsx`:
```typescript
// Add admin-only route guard
{
  path: '/management',
  element: <AdminGuard><ManagementPage /></AdminGuard>,
}
```
The `AdminGuard` component checks `authStore.user.role === 'admin'` and redirects non-admins to the dashboard.

### Step 9: Validate
- Run `npx tsc --noEmit` to confirm all types compile
- Test overview aggregation with seeded invoice and payment data
- Test batch invoice generation across multiple establishments
- Test payroll generation with driver adjustments
- Verify admin guard rejects non-admin users

## Changelog

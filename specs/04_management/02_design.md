# Management Panel — Design

## Technical Decisions

**Reusing InvoiceService.create for batch generation**
The `management.generateInvoices` method delegates to the existing `InvoiceService.create` for each establishment group rather than reimplementing invoice creation logic. This ensures consistency (same sequential numbering, same total calculation, same order status transitions) and avoids code duplication. The batch method wraps each call in a try/catch so that a failure for one establishment is logged and skipped without aborting the entire batch. The trade-off is that each establishment's invoice is a separate transaction, but this is intentional — partial batch success is preferable to all-or-nothing for a batch of potentially dozens of establishments.

**Admin role guard as a reusable handler wrapper**
Admin access is enforced via a `requireAdmin` higher-order function that wraps RPC handlers: `requireAdmin(handler)` checks `ctx.user.role === 'admin'` and throws `RpcError.forbidden` before the handler executes. This pattern is consistent with the auth middleware design and avoids duplicating role checks in every handler. The UI also checks the role client-side to hide the management route entirely, but the server-side check is the authoritative enforcement.

**Overview aggregation via raw SQL for performance**
The overview method uses `prisma.$queryRaw` with aggregate SQL (`SUM(CASE WHEN balance > 0 THEN balance ELSE 0 END)`, `SUM(CASE WHEN balance < 0 THEN ABS(balance) ELSE 0 END)`, `COUNT(*)`) rather than loading all invoices into memory. This is critical for performance with large datasets (up to 50K invoices). The raw query filters by date range and `disabledAt IS NULL` in the WHERE clause, leveraging database indexes.

**Payroll generation as a separate transaction with adjustment locking**
Payroll generation creates a payroll record and links all eligible driver adjustments (those without an existing `payrollId` and within the date range) in a single transaction. The adjustment linking uses `updateMany` with a WHERE clause that includes `payrollId IS NULL` to prevent race conditions where two concurrent payroll generations could claim the same adjustment. The payroll record stores the period dates and total amounts for auditing.

**Zero-value toggle as a client-side filter**
The "View zero-value transactions" toggle applies a client-side filter to the already-fetched data rather than making a new RPC call. This provides instant toggling without network latency. The overview totals in the footer always reflect the full dataset (including zero-value items) since they are computed server-side.

## Interfaces

```typescript
// packages/server/src/management/management.service.ts

export interface OverviewParams {
  fromDate?: string;
  toDate?: string;
}

export interface OverviewResult {
  totalToPay: number;       // sum of positive invoice balances
  totalReceivable: number;  // sum of absolute negative invoice balances
  invoiceCount: number;
  paymentCount: number;
}

export interface GenerateInvoicesParams {
  establishmentId: number;
  fromDate: string;
  toDate: string;
  businessKindCode?: string;
}

export interface GenerateInvoicesResult {
  generatedCount: number;
  establishments: {
    establishmentId: number;
    establishmentName: string;
    invoiceId: number;
    invoiceNumber: number;
    amount: number;
    orderCount: number;
  }[];
  errors: {
    establishmentId: number;
    establishmentName: string;
    error: string;
  }[];
}

export interface GeneratePayrollParams {
  fromDate: string;
  toDate: string;
  driverId?: number;
}

export interface GeneratePayrollResult {
  payrollId: number;
  driverCount: number;
  totalAmount: number;
  adjustmentCount: number;
  period: { fromDate: string; toDate: string };
}

export interface ManagementService {
  overview(params: OverviewParams): Promise<OverviewResult>;
  generateInvoices(params: GenerateInvoicesParams, userId: number): Promise<GenerateInvoicesResult>;
  generatePayroll(params: GeneratePayrollParams, userId: number): Promise<GeneratePayrollResult>;
}

// packages/server/src/management/management.handlers.ts

import { RpcHandler } from '../rpc/engine';

export const overviewHandler: RpcHandler;
export const generateInvoicesHandler: RpcHandler;
export const generatePayrollHandler: RpcHandler;

// Registration: engine.registerModule('management', { overview, generateInvoices, generatePayroll })
```

```typescript
// packages/server/src/management/admin.guard.ts

import { RpcHandler } from '../rpc/engine';

/**
 * Higher-order function that wraps an RPC handler with admin role check.
 * Throws RpcError.forbidden if ctx.user.role !== 'admin'.
 */
export function requireAdmin(handler: RpcHandler): RpcHandler;
```

```typescript
// packages/shared/src/validation/management.ts

import { z } from 'zod';

export const overviewSchema = z.object({
  fromDate: z.string().datetime().optional(),
  toDate: z.string().datetime().optional(),
});

export const generateInvoicesSchema = z.object({
  establishmentId: z.number().int().positive(),
  fromDate: z.string().datetime(),
  toDate: z.string().datetime(),
  businessKindCode: z.string().optional(),
});

export const generatePayrollSchema = z.object({
  fromDate: z.string().datetime(),
  toDate: z.string().datetime(),
  driverId: z.number().int().positive().optional(),
});
```

```typescript
// packages/client/src/pages/management/ManagementPage.tsx

export interface ManagementPageProps {}

// Layout:
// - Header: "Management" title
// - 3 action cards: "Invoices" (opens GenerateInvoicesDialog), "Accounts" (navigates to invoices page filtered),
//   "Payments" (opens PaymentCreateDialog or navigates to payments page)
// - Zero-value toggle checkbox
// - Footer bar: "To Pay: $X,XXX.XX" (red) | "Receivable: $X,XXX.XX" (blue)
```

## File Structure

| File | Action | Description |
|------|--------|-------------|
| `packages/server/src/management/management.service.ts` | create | ManagementService: overview (aggregation), generateInvoices (batch), generatePayroll |
| `packages/server/src/management/management.handlers.ts` | create | RPC handlers wrapped with requireAdmin, Zod validation |
| `packages/server/src/management/admin.guard.ts` | create | `requireAdmin(handler)` HOF for admin-only access control |
| `packages/server/src/management/index.ts` | create | Barrel file re-exporting service, handlers, guard, and types |
| `packages/server/src/index.ts` | modify | Register management module with RPC engine |
| `packages/shared/src/validation/management.ts` | create | Zod schemas for management RPC params |
| `packages/client/src/pages/management/ManagementPage.tsx` | create | Main management dashboard with action cards, totals footer, zero-value toggle |
| `packages/client/src/pages/management/GenerateInvoicesDialog.tsx` | create | Batch invoice generation wizard dialog |
| `packages/client/src/pages/management/GeneratePayrollDialog.tsx` | create | Payroll generation dialog with date range and optional driver filter |
| `packages/client/src/pages/management/useManagement.ts` | create | React hooks for management RPC calls and state management |
| `packages/client/src/pages/management/index.ts` | create | Barrel file for management page components |
| `packages/client/src/router.tsx` | modify | Add management route with admin-only route guard |

## Discarded Alternatives

**Single monolithic batch endpoint for all establishments at once**
A single `management.generateAllInvoices(fromDate, toDate)` that processes every establishment in one call was considered. This was rejected because: (1) it could timeout for large numbers of establishments, (2) it provides no visibility into which establishments succeeded or failed, (3) the user cannot selectively run generation for specific establishments, and (4) the per-establishment approach with a summary response gives administrators control and feedback. The batch still processes sequentially within one request, but failures are isolated and reported per establishment.

**Separate microservice for management/reporting**
Extracting management into a separate service was considered for scaling read-heavy aggregation queries independently. This was rejected because the management module needs direct transactional access to invoice, payment, and adjustment tables (especially for payroll generation), the query volumes do not justify the operational complexity of a separate service, and the current architecture (single Express server) is sufficient for the expected user scale.

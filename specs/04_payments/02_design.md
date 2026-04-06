# Payment Processing — Design

## Technical Decisions

**Three-table payment model (payment, payment_invoice, payment_invoice_method)**
Payments are stored across three normalized tables: `payment` holds the top-level record, `payment_invoice` links payments to invoices with per-invoice allocation amounts, and `payment_invoice_method` records how each allocation was funded. This normalization allows a single payment to split across multiple invoices and multiple payment methods while maintaining referential integrity. The alternative of denormalizing into a single table was rejected because it cannot cleanly represent the many-to-many relationship between payments and invoices with varying allocation amounts.

**Cascade balance updates within the creation transaction**
When a payment is created, the invoice balance updates happen inside the same Prisma `$transaction` as the payment creation. For each invoice allocation, we execute `tx.invoice.update({ where: { id }, data: { balance: { decrement: allocationAmount } } })` and then check if the resulting balance is 0 to set `paidAt`/`paidBy`. This ensures that a payment and its balance effects are always consistent — if the transaction fails, no balances are changed. The decrement operation is atomic at the database level, preventing race conditions from concurrent payments against the same invoice.

**Strict amount validation with no tolerance**
The sum of invoice allocations must exactly equal the payment amount, and the sum of method amounts must also exactly equal the payment amount. No rounding tolerance is permitted because all values are `DECIMAL(12,2)` and should match exactly. This validation runs before any database writes to fail fast. The comparison uses string-based decimal comparison (via Prisma Decimal or a library like `decimal.js`) to avoid floating-point artifacts.

**Cascade reverse on deletion**
Payment deletion reverses all cascade effects: each invoice's balance is incremented by the allocation amount, and `paidAt`/`paidBy` are cleared on any invoice that was marked as paid by this payment. The reverse operation loads all payment_invoice records first, then applies the inverse operations within the same transaction. Soft-delete is applied to all three tables (payment, payment_invoice, payment_invoice_method) to maintain audit trails.

**Payment method enum with conditional detail requirement**
Payment methods are stored as string codes rather than a separate reference table because the set is fixed and small (7 methods). The Check method requires a `detail` field (check number) while others do not. This conditional validation is handled in the Zod schema using a discriminated union refinement. The method string is stored directly in `payment_invoice_method.method`.

## Interfaces

```typescript
// packages/server/src/payments/payments.service.ts

export type PaymentMethod = 'Cash' | 'CreditCard' | 'DebitCard' | 'Check' | 'Online' | 'Zelle' | 'Venmo';

export interface PaymentSearchParams {
  fromDate: string;
  toDate: string;
  establishmentName?: string;
  reportCode?: number;  // 0=all detail, 1=by establishment name, 2=grouped by establishment
}

export interface PaymentSearchResult {
  id: number;
  amount: number;
  createdAt: string;
  createdBy: number;
  allocations: {
    invoiceId: number;
    invoiceNumber: number;
    establishmentName: string;
    amount: number;
  }[];
  methods: {
    method: PaymentMethod;
    detail: string | null;
    amount: number;
  }[];
}

export interface PaymentByEstablishment {
  establishmentName: string;
  totalAmount: number;
  paymentCount: number;
  payments: PaymentSearchResult[];
}

export interface InvoiceAllocation {
  invoiceId: number;
  amount: number;
}

export interface PaymentMethodEntry {
  method: PaymentMethod;
  detail?: string;
  amount: number;
}

export interface PaymentCreateParams {
  amount: number;
  invoiceAllocations: InvoiceAllocation[];
  methods: PaymentMethodEntry[];
}

export interface PaymentService {
  search(params: PaymentSearchParams): Promise<PaymentSearchResult[] | PaymentByEstablishment[]>;
  create(params: PaymentCreateParams, userId: number): Promise<PaymentSearchResult>;
  delete(paymentId: number, userId: number): Promise<void>;
}

// packages/server/src/payments/payments.handlers.ts

import { RpcHandler } from '../rpc/engine';

export const searchHandler: RpcHandler;
export const createHandler: RpcHandler;
export const deleteHandler: RpcHandler;

// Registration: engine.registerModule('payments', { search, create, delete })
```

```typescript
// packages/shared/src/validation/payments.ts

import { z } from 'zod';

export const paymentMethodEnum = z.enum([
  'Cash', 'CreditCard', 'DebitCard', 'Check', 'Online', 'Zelle', 'Venmo',
]);

export const paymentSearchSchema = z.object({
  fromDate: z.string().datetime(),
  toDate: z.string().datetime(),
  establishmentName: z.string().optional(),
  reportCode: z.number().int().min(0).max(2).optional(),
});

export const paymentCreateSchema = z.object({
  amount: z.number().positive(),
  invoiceAllocations: z.array(z.object({
    invoiceId: z.number().int().positive(),
    amount: z.number().positive(),
  })).min(1),
  methods: z.array(z.object({
    method: paymentMethodEnum,
    detail: z.string().optional(),
    amount: z.number().positive(),
  })).min(1),
}).refine(
  (data) => data.methods.every(m => m.method !== 'Check' || (m.detail && m.detail.length > 0)),
  { message: 'Check payment method requires a check number in detail field' }
);

export const paymentDeleteSchema = z.object({
  paymentId: z.number().int().positive(),
});
```

## File Structure

| File | Action | Description |
|------|--------|-------------|
| `packages/server/src/payments/payments.service.ts` | create | PaymentService: search (3 report modes), create (with cascade), delete (with cascade reverse) |
| `packages/server/src/payments/payments.handlers.ts` | create | RPC handlers wrapping PaymentService with validation |
| `packages/server/src/payments/index.ts` | create | Barrel file re-exporting service, handlers, and types |
| `packages/server/src/index.ts` | modify | Register payments module with RPC engine |
| `packages/shared/src/validation/payments.ts` | create | Zod schemas for payment RPC params with method enum |
| `packages/client/src/pages/payments/PaymentsPage.tsx` | create | Main payments page with 3-panel layout |
| `packages/client/src/pages/payments/PaymentCreateDialog.tsx` | create | Dialog for creating payments with invoice allocation and method selection |
| `packages/client/src/pages/payments/usePayments.ts` | create | React hooks for payment RPC calls and state management |
| `packages/client/src/pages/payments/index.ts` | create | Barrel file for payment page components |

## Discarded Alternatives

**Event-driven balance updates via database triggers**
MySQL triggers on the `payment_invoice` table could automatically update invoice balances on insert/delete. This was rejected because: (1) triggers are invisible to the application layer and make debugging difficult, (2) Prisma does not support trigger management in migrations, (3) the cascade logic includes conditional updates (setting paidAt only when balance reaches 0) which are cumbersome in trigger SQL, and (4) keeping the logic in the application service makes it explicitly testable and visible in code reviews.

**Ledger/double-entry accounting model**
A full double-entry ledger where every payment creates debit/credit journal entries was considered for accounting rigor. This was rejected because the legacy system uses simple balance fields on invoices, the business requirements do not demand formal accounting standards (no chart of accounts, no trial balance), and introducing a ledger would significantly increase complexity without corresponding user-facing value. The current model of direct balance manipulation within transactions provides the needed consistency guarantees.

# Order Payments & Tips — Design

## Technical Decisions

**Payments and tips as separate tables with identical structure**
The legacy system stores payments in `biz_delivery_order_payment` and tips in `biz_delivery_order_tip` as separate tables despite having nearly identical schemas (orderId, method, amount, detail, createdAt, deletedAt). We preserve this separation rather than merging into a single table with a `type` discriminator because: (1) it matches the legacy schema and simplifies data migration, (2) payments and tips have different business rules (payments must match order amount; tips feed into driver compensation), and (3) separate tables make the Prisma include queries clearer (`include: { payments, tips }`).

**Soft delete with deletedAt timestamp**
Removal of payments and tips sets a `deletedAt` timestamp rather than physically deleting the row. This preserves audit history and allows recovery if a deletion was accidental. All queries for active payments/tips filter with `WHERE deletedAt IS NULL`. The `totalPayments` and `totalTips` aggregations only sum active records. This matches the legacy system's behavior.

**Payment total validation as warning, not error**
When adding or removing a payment, the system computes the new total and compares it to the order amount. If they don't match, the response includes a `warning` field rather than throwing an error. This allows the user to add payments incrementally (first payment of $15, then second payment of $10 for a $25 order) without being blocked at the first payment. The `orders.review` workflow enforces the final validation.

**Handlers registered under the existing orders module namespace**
The payment and tip RPC methods are registered as `orders.addPayment`, `orders.removePayment`, `orders.addTip`, `orders.removeTip` — extending the `orders` module rather than creating a separate `payments` module. This keeps the API surface organized around the order entity (the primary workflow object) and avoids confusion with the Phase 4 `payments` module which handles establishment-level payment processing.

**Shared payment method validation**
Payment method strings are validated against a constant list defined in `@finanzas/shared/constants.ts`. This list includes: cash, card, check, zelle, venmo, online, other. The validation is shared between client (dropdown options) and server (Zod enum). If establishment-specific payment methods need to be supported later, the validation can be extended to check `biz_payment_method_by_establishment`.

## Interfaces

```typescript
// packages/server/src/modules/orders/payments.service.ts

export interface AddPaymentParams {
  orderId: number;
  method: string;
  amount: number;
  detail?: string;
}

export interface AddPaymentResult {
  payment: OrderPayment;
  totalPayments: number;
  orderAmount: number | null;
  warning?: string; // "Payment total ($X) does not match order amount ($Y)"
}

export interface RemovePaymentParams {
  paymentId: number;
}

export interface AddTipParams {
  orderId: number;
  method: string;
  amount: number;
  detail?: string;
}

export interface AddTipResult {
  tip: OrderTip;
  totalTips: number;
}

export interface RemoveTipParams {
  tipId: number;
}

export interface PaymentsService {
  addPayment(params: AddPaymentParams, ctx: RpcContext): Promise<AddPaymentResult>;
  removePayment(params: RemovePaymentParams, ctx: RpcContext): Promise<void>;
  addTip(params: AddTipParams, ctx: RpcContext): Promise<AddTipResult>;
  removeTip(params: RemoveTipParams, ctx: RpcContext): Promise<void>;

  /** Get total active payments for an order */
  getTotalPayments(orderId: number): Promise<number>;
  /** Get total active tips for an order */
  getTotalTips(orderId: number): Promise<number>;
}
```

```typescript
// packages/server/src/modules/orders/payments.handlers.ts

import { RpcHandler } from '../../rpc/engine';

export const addPaymentHandler: RpcHandler;
export const removePaymentHandler: RpcHandler;
export const addTipHandler: RpcHandler;
export const removeTipHandler: RpcHandler;

// Registration extends the orders module:
// engine.registerModule('orders', {
//   ...existingOrderHandlers,
//   addPayment: addPaymentHandler,
//   removePayment: removePaymentHandler,
//   addTip: addTipHandler,
//   removeTip: removeTipHandler,
// })
```

```typescript
// packages/shared/src/validation.ts (additions)

export const addPaymentParamsSchema = z.object({
  orderId: z.number().int(),
  method: z.enum(['cash', 'card', 'check', 'zelle', 'venmo', 'online', 'other']),
  amount: z.number().positive().multipleOf(0.01),
  detail: z.string().max(500).optional(),
});

export const removePaymentParamsSchema = z.object({
  paymentId: z.number().int(),
});

export const addTipParamsSchema = z.object({
  orderId: z.number().int(),
  method: z.enum(['cash', 'card', 'check', 'zelle', 'venmo', 'online', 'other']),
  amount: z.number().positive().multipleOf(0.01),
  detail: z.string().max(500).optional(),
});

export const removeTipParamsSchema = z.object({
  tipId: z.number().int(),
});
```

```typescript
// packages/shared/src/constants.ts (additions)

export const PAYMENT_METHODS = [
  'cash', 'card', 'check', 'zelle', 'venmo', 'online', 'other',
] as const;

export type PaymentMethod = typeof PAYMENT_METHODS[number];
```

## File Structure

| File | Action | Description |
|------|--------|-------------|
| `packages/server/src/modules/orders/payments.service.ts` | create | PaymentsService: addPayment, removePayment, addTip, removeTip, totals |
| `packages/server/src/modules/orders/payments.handlers.ts` | create | RPC handlers for orders.addPayment, removePayment, addTip, removeTip |
| `packages/server/src/modules/orders/index.ts` | modify | Re-export payment handlers alongside order CRUD handlers |
| `packages/server/src/index.ts` | modify | Register payment/tip handlers in the orders module |
| `packages/shared/src/validation.ts` | modify | Add addPaymentParamsSchema, removePaymentParamsSchema, addTipParamsSchema, removeTipParamsSchema |
| `packages/shared/src/constants.ts` | modify | Add PAYMENT_METHODS constant array and PaymentMethod type |

## Discarded Alternatives

**Single addTransaction method with a type discriminator**
A unified `orders.addTransaction({ orderId, type: 'payment' | 'tip', method, amount })` method was considered to reduce the API surface. This was rejected because payments and tips have different validation rules (payments validate against order amount; tips do not), different downstream effects (payments affect invoice balances; tips affect driver compensation), and separating them makes the RPC method names self-documenting. The minimal code duplication (similar Prisma create calls) is an acceptable trade-off for API clarity.

**Strict payment total enforcement on addPayment**
Rejecting `addPayment` when the running total exceeds the order amount was considered to prevent overpayment. This was rejected because: (1) the order amount may not be finalized when payments are being entered (fees are calculated at review time), (2) split payments require adding multiple records sequentially, and the intermediate state will always have a mismatch, and (3) the legacy system allows overpayment and underpayment to be resolved at review time. The warning-based approach provides visibility without blocking the workflow.

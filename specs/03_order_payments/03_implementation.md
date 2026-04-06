# Order Payments & Tips — Implementation

## Status
`pending`

## Modified Files

| File | Status | Notes |
|------|--------|-------|
| `packages/server/src/modules/orders/payments.service.ts` | pending | PaymentsService: addPayment, removePayment, addTip, removeTip, totals |
| `packages/server/src/modules/orders/payments.handlers.ts` | pending | RPC handlers for payment/tip operations |
| `packages/server/src/modules/orders/index.ts` | pending | Re-export payment handlers |
| `packages/server/src/index.ts` | pending | Register payment/tip handlers in orders module |
| `packages/shared/src/validation.ts` | pending | Add payment/tip Zod schemas |
| `packages/shared/src/constants.ts` | pending | Add PAYMENT_METHODS constant |

## Implementation Notes

### Step 1: Constants and validation
Add `PAYMENT_METHODS` to `packages/shared/src/constants.ts`.
Add Zod schemas to `packages/shared/src/validation.ts`.

### Step 2: Payments service
Create `packages/server/src/modules/orders/payments.service.ts`:

```typescript
// addPayment
async addPayment(params: AddPaymentParams, ctx: RpcContext): Promise<AddPaymentResult> {
  const order = await prisma.deliveryOrder.findUnique({ where: { id: params.orderId } });
  if (!order) throw RpcError.notFound('Order not found');
  if (order.statusCode === 600) throw RpcError.forbidden('Cannot modify payments on an invoiced order');

  const payment = await prisma.deliveryOrderPayment.create({
    data: {
      orderId: params.orderId,
      method: params.method,
      amount: params.amount,
      detail: params.detail ?? null,
    },
  });

  const totalPayments = await this.getTotalPayments(params.orderId);
  const orderAmount = order.finances?.feeOrder ?? null;
  const warning = orderAmount !== null && totalPayments !== orderAmount
    ? `Payment total ($${totalPayments}) does not match order amount ($${orderAmount})`
    : undefined;

  return { payment, totalPayments, orderAmount, warning };
}

// removePayment
async removePayment(params: RemovePaymentParams, ctx: RpcContext): Promise<void> {
  const payment = await prisma.deliveryOrderPayment.findUnique({
    where: { id: params.paymentId },
    include: { order: true },
  });
  if (!payment) throw RpcError.notFound('Payment not found');
  if (payment.deletedAt) throw RpcError.notFound('Payment already removed');
  if (payment.order.statusCode === 600) throw RpcError.forbidden('Cannot modify payments on an invoiced order');

  await prisma.deliveryOrderPayment.update({
    where: { id: params.paymentId },
    data: { deletedAt: new Date() },
  });
}

// addTip — similar to addPayment but targets biz_delivery_order_tip
// removeTip — similar to removePayment but targets biz_delivery_order_tip

// getTotalPayments
async getTotalPayments(orderId: number): Promise<number> {
  const result = await prisma.deliveryOrderPayment.aggregate({
    where: { orderId, deletedAt: null },
    _sum: { amount: true },
  });
  return result._sum.amount ?? 0;
}

// getTotalTips — same pattern
```

### Step 3: RPC handlers
Create `packages/server/src/modules/orders/payments.handlers.ts`:
- Each handler: validate params with Zod, extract ctx, call service, return result

### Step 4: Register handlers
In `packages/server/src/index.ts`, extend the orders module registration:
```typescript
engine.registerModule('orders', {
  ...orderCrudHandlers,
  addPayment: addPaymentHandler,
  removePayment: removePaymentHandler,
  addTip: addTipHandler,
  removeTip: removeTipHandler,
});
```

### Step 5: Validate
- Run `npx tsc --noEmit`
- Test split payment scenarios
- Test soft delete preserves records

## Changelog

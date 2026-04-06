# Order Workflow & Status Transitions — Implementation

## Status
`pending`

## Modified Files

| File | Status | Notes |
|------|--------|-------|
| `packages/server/src/modules/orders/workflow.service.ts` | pending | WorkflowService: review, cancel, authorize, isAuthorized, checkAuthorizationRequired |
| `packages/server/src/modules/orders/workflow.handlers.ts` | pending | RPC handlers for orders.review, orders.cancel, orders.authorize |
| `packages/server/src/modules/orders/status-transitions.ts` | pending | Status transition map, canTransitionTo, getCancelStatus, isInvoiced |
| `packages/server/src/modules/orders/role-guard.ts` | pending | validateRolePermissions with restricted field lists per role |
| `packages/server/src/modules/orders/index.ts` | pending | Re-export workflow handlers |
| `packages/server/src/index.ts` | pending | Register workflow handlers in orders module |
| `packages/shared/src/validation.ts` | pending | Add review, cancel, authorize Zod schemas |

## Implementation Notes

### Step 1: Status transitions module
Create `packages/server/src/modules/orders/status-transitions.ts`:
```typescript
export const STATUS_TRANSITIONS: Record<number, number[]> = {
  500: [400],  // Reviewed can only come from Processing
  // 600 (Invoiced) is set by the invoice module in Phase 4
};

export function canTransitionTo(currentStatus: number, targetStatus: number): boolean {
  const validSources = STATUS_TRANSITIONS[targetStatus];
  return validSources ? validSources.includes(currentStatus) : false;
}

export function getCancelStatus(businessKindCode: number): number {
  return businessKindCode + 1000;
}

export function isInvoiced(statusCode: number): boolean {
  return statusCode === 600;
}

export function isCanceled(statusCode: number): boolean {
  return statusCode >= 1000;
}
```

### Step 2: Role guard module
Create `packages/server/src/modules/orders/role-guard.ts`:
```typescript
import { UserRole } from '@finanzas/shared';
import { RpcError } from '../../rpc/engine';

export const RESTAURANT_RESTRICTED_FIELDS = [
  'driverId', 'feeOrder', 'feeOrderDriver', 'compensation',
  'cateringPersons', 'qtyMeals', 'mealsDelivered',
] as const;

export function validateRolePermissions(role: string, changedFields: string[]): void {
  if (role === 'driver') {
    throw RpcError.forbidden('Driver users have read-only access to orders');
  }

  if (role === 'restaurant') {
    const restricted = changedFields.filter(f =>
      (RESTAURANT_RESTRICTED_FIELDS as readonly string[]).includes(f)
    );
    if (restricted.length > 0) {
      throw RpcError.forbidden(
        `Restaurant users cannot modify: ${restricted.join(', ')}`
      );
    }
  }
}
```

### Step 3: Validation schemas
Add to `packages/shared/src/validation.ts`:
```typescript
export const reviewOrderParamsSchema = z.object({
  orderId: z.number().int(),
});

export const cancelOrderParamsSchema = z.object({
  orderId: z.number().int(),
  reason: z.string().max(1000).optional(),
});

export const authorizeOrderParamsSchema = z.object({
  orderId: z.number().int(),
  password: z.string().min(1),
  action: z.enum(['approve_more_fee', 'approve_less_fee', 'manipulate_old_orders']),
});
```

### Step 4: Workflow service
Create `packages/server/src/modules/orders/workflow.service.ts`:

```typescript
import { calculateFees, normalizeBillingConfig } from './fee-calculator';
import { canTransitionTo, getCancelStatus, isInvoiced } from './status-transitions';
import { createAuditEntry } from '../../utils/audit';
import { RpcError } from '../../rpc/engine';

const AUTHORIZATION_PASSWORDS: Record<string, string> = {
  approve_more_fee: '#aprovemorefee#',
  approve_less_fee: '#aprovelessfee#',
  manipulate_old_orders: '#icanmanipulateoldorders#',
};

const AUTH_FLAG_TTL = 300; // 5 minutes in seconds

// review(orderId, ctx)
async review(orderId: number, ctx: RpcContext): Promise<ReviewResult> {
  return prisma.$transaction(async (tx) => {
    // 1. Load order with payments, tips, establishment (including billingConfig)
    const order = await tx.deliveryOrder.findUnique({
      where: { id: orderId },
      include: {
        establishment: true,
        payments: { where: { deletedAt: null } },
        tips: { where: { deletedAt: null } },
      },
    });
    if (!order) throw RpcError.notFound('Order not found');

    // 2. Validate current status is 400 (Processing)
    if (!canTransitionTo(order.statusCode, 500)) {
      throw RpcError.forbidden(`Cannot review order in status ${order.statusCode}. Must be Processing (400).`);
    }

    // 3. Validate prerequisites
    if (!order.driverId) {
      throw RpcError.badRequest('Cannot review: no driver assigned');
    }
    if (order.payments.length === 0) {
      throw RpcError.badRequest('Cannot review: at least one payment is required');
    }
    if (!order.ticket) {
      throw RpcError.badRequest('Cannot review: ticket number is required');
    }

    // 4. Calculate fees
    const billingConfig = normalizeBillingConfig(
      order.establishment.billingConfig as Record<string, unknown> | null,
      order.businessKindCode
    );

    const totalPayments = order.payments.reduce((sum, p) => sum + p.amount.toNumber(), 0);
    const totalTips = order.tips.reduce((sum, t) => sum + t.amount.toNumber(), 0);

    const finances = calculateFees({
      businessKindCode: order.businessKindCode,
      orderMiles: order.orderMiles?.toNumber() ?? 0,
      qtyMeals: order.qtyMeals ?? 0,
      cateringPersons: order.cateringPersons ?? 0,
      orderFixed: order.orderFixed ?? false,
      isOnlinePayment: order.payments.some(p => p.method === 'online'),
      isReposition: order.isReposition ?? false,
      totalTips,
      totalPayments,
      extraMilesEstablishment: order.extraMilesEstablishment?.toNumber() ?? 0,
      extraMilesDriver: order.extraMilesDriver?.toNumber() ?? 0,
    }, billingConfig);

    // 5. Check fee authorization requirements
    // feeDriver > feeOrder * 1.25 requires approve_more_fee
    if (finances.feeOrderDriver > finances.feeOrder * 1.25) {
      const authorized = await isAuthorized(orderId, 'approve_more_fee');
      if (!authorized) {
        throw RpcError.forbidden(
          'Driver fee exceeds 125% of order fee. Authorization required.',
          { requiredAction: 'approve_more_fee' }
        );
      }
    }

    // 6. Snapshot old state for audit
    const oldData = {
      statusCode: order.statusCode,
      tag: order.tag,
      finances: order.finances,
    };

    // 7. Update order: status → 500, store finances, set tag
    const updated = await tx.deliveryOrder.update({
      where: { id: orderId },
      data: {
        statusCode: 500,
        tag: '#Reviewed#',
        finances: finances as any,
        updatedBy: ctx.userId,
      },
    });

    // 8. Create status history entry
    await tx.deliveryOrderStatusHistory.create({
      data: {
        orderId,
        statusCode: 500,
        userId: ctx.userId,
        tag: '#Reviewed#',
      },
    });

    // 9. Create audit log entry
    await createAuditEntry(tx, {
      entityType: 'delivery_order',
      entityId: orderId,
      action: 'review',
      userId: ctx.userId,
      oldData,
      newData: {
        statusCode: 500,
        tag: '#Reviewed#',
        finances,
      },
    });

    // 10. Return full order detail
    return { order: await ordersService.getById(orderId, ctx), finances };
  });
}

// cancel(params, ctx)
async cancel(params: CancelParams, ctx: RpcContext): Promise<OrderDetail> {
  return prisma.$transaction(async (tx) => {
    const order = await tx.deliveryOrder.findUnique({ where: { id: params.orderId } });
    if (!order) throw RpcError.notFound('Order not found');

    if (isInvoiced(order.statusCode)) {
      throw RpcError.forbidden('Cannot cancel an invoiced order');
    }

    const cancelStatus = getCancelStatus(order.businessKindCode);
    const oldData = {
      statusCode: order.statusCode,
      canceledBy: order.canceledBy,
      canceledAt: order.canceledAt,
    };

    await tx.deliveryOrder.update({
      where: { id: params.orderId },
      data: {
        statusCode: cancelStatus,
        canceledBy: ctx.userId,
        canceledAt: new Date(),
        updatedBy: ctx.userId,
      },
    });

    await tx.deliveryOrderStatusHistory.create({
      data: {
        orderId: params.orderId,
        statusCode: cancelStatus,
        userId: ctx.userId,
        tag: '#Canceled#',
        description: params.reason ?? null,
      },
    });

    await createAuditEntry(tx, {
      entityType: 'delivery_order',
      entityId: params.orderId,
      action: 'cancel',
      userId: ctx.userId,
      oldData,
      newData: {
        statusCode: cancelStatus,
        canceledBy: ctx.userId,
        canceledAt: new Date().toISOString(),
        reason: params.reason ?? null,
      },
    });

    return ordersService.getById(params.orderId, ctx);
  });
}

// authorize(params, ctx)
async authorize(params: AuthorizeParams, ctx: RpcContext): Promise<boolean> {
  const expected = AUTHORIZATION_PASSWORDS[params.action];
  if (!expected) throw RpcError.badRequest(`Unknown authorization action: ${params.action}`);

  if (params.password !== expected) {
    return false;
  }

  // Store authorization flag in Redis with 5-minute TTL
  const key = `auth:order:${params.orderId}:${params.action}`;
  await redis.set(key, ctx.userId.toString(), 'EX', AUTH_FLAG_TTL);
  return true;
}

// isAuthorized(orderId, action)
async isAuthorized(orderId: number, action: string): Promise<boolean> {
  const key = `auth:order:${orderId}:${action}`;
  const value = await redis.get(key);
  return value !== null;
}

// checkAuthorizationRequired(order, calculatedFinances, userFinances?)
checkAuthorizationRequired(
  order: OrderDetail,
  calculatedFinances: OrderFinances,
  userFinances?: Partial<OrderFinances>
): AuthorizationAction | null {
  // Check if driver fee exceeds 125% of order fee
  if (calculatedFinances.feeOrderDriver > calculatedFinances.feeOrder * 1.25) {
    return 'approve_more_fee';
  }

  // Check if user manually lowered fee below calculated
  if (userFinances?.feeOrder !== undefined && userFinances.feeOrder < calculatedFinances.feeOrder) {
    return 'approve_less_fee';
  }

  // Check if order is from a previous date
  const orderDate = new Date(order.createdAt).toDateString();
  const today = new Date().toDateString();
  if (orderDate !== today) {
    return 'manipulate_old_orders';
  }

  return null;
}
```

### Step 5: Workflow handlers
Create `packages/server/src/modules/orders/workflow.handlers.ts`:
```typescript
// reviewHandler: validate reviewOrderParamsSchema, check role (reject driver), call workflowService.review
// cancelHandler: validate cancelOrderParamsSchema, check role (reject driver, reject restaurant), call workflowService.cancel
// authorizeHandler: validate authorizeOrderParamsSchema, call workflowService.authorize
```

### Step 6: Register handlers
In `packages/server/src/modules/orders/index.ts`, re-export workflow handlers.
In `packages/server/src/index.ts`, extend orders module:
```typescript
engine.registerModule('orders', {
  ...orderCrudHandlers,
  ...paymentHandlers,
  review: reviewHandler,
  cancel: cancelHandler,
  authorize: authorizeHandler,
});
```

### Step 7: Validate
- Run `npx tsc --noEmit` to confirm types
- Test review flow end-to-end: create order → assign driver → add payment → add ticket → review
- Test cancel flow: create order → cancel → verify status = BK+1000
- Test authorization flow: attempt action → get auth error → authorize with password → retry succeeds

## Changelog

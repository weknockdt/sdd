# Order Workflow & Status Transitions — Design

## Technical Decisions

**State machine pattern for status transitions**
Rather than scattering transition logic across multiple methods, we define a `STATUS_TRANSITIONS` map that declares which source statuses are valid for each target status. The `review` method checks `STATUS_TRANSITIONS[500].includes(order.statusCode)` and the `cancel` method checks `order.statusCode !== 600`. This centralized definition makes the valid transitions self-documenting and prevents accidental transition from invalid states. The map is defined as a constant object, not a full state machine library, since the order lifecycle has only 4 possible transitions.

**Fee calculation as a synchronous step within review transaction**
The `orders.review` method loads the establishment's billing config, constructs the FeeCalculatorInput from the order and its payments/tips, calls `calculateFees()`, and stores the result — all within a single Prisma `$transaction`. This ensures that if fee calculation fails (e.g., missing billing config), the status transition is rolled back. The fee calculator itself is a pure function that completes in microseconds, so including it in the transaction does not risk lock contention.

**Authorization passwords as a pre-check pattern**
The legacy system uses hardcoded "authorization passwords" (e.g., `#aprovemorefee#`) that must be provided by a supervisor to unlock certain actions. In the new system, this is implemented as a two-step flow: (1) the client attempts the action and receives an error indicating authorization is required, including which password type is needed; (2) the client prompts the user for the password and calls `orders.authorize({ orderId, password, action })` which sets a time-limited flag (valid for 5 minutes) in Redis; (3) the client retries the original action, which now succeeds because the authorization flag exists. This avoids sending passwords as part of every request.

**Authorization flags stored in Redis with TTL**
When `orders.authorize` validates a password, it sets a Redis key `auth:order:{orderId}:{action}` with a 5-minute TTL. Subsequent operations check for this key's existence. This is more secure than passing the password on every request (which would expose it in logs) and provides a natural expiration so authorization doesn't persist indefinitely. If Redis is unavailable, authorization checks fail closed (require authorization but cannot grant it), maintaining security.

**Audit log captures full entity snapshots**
Each workflow transition captures the complete order state before and after the change, serialized as JSON in `sys_audit_log.oldData` and `sys_audit_log.newData`. While this is more storage-intensive than storing only diffs, it provides: (1) the ability to reconstruct the exact order state at any point in history, (2) simpler audit trail viewing in the UI (no need to reconstruct state from diffs), and (3) consistency with the legacy system's audit approach. The JSON columns in MySQL 8 handle this efficiently.

**Role-based field restrictions via a guard function**
A `validateRolePermissions(role, changedFields)` function checks whether the user's role allows modifying the specified fields. Restaurant users are blocked from changing: `driverId`, `feeOrder`, `feeOrderDriver`, `compensation`, `cateringPersons`, `qtyMeals`. Driver users are blocked from all mutations. This function is called at the start of `orders.update` and `orders.review` (for fee overrides) and throws `RpcError.forbidden` with a descriptive message listing the disallowed fields.

## Interfaces

```typescript
// packages/server/src/modules/orders/workflow.service.ts

export interface ReviewResult {
  order: OrderDetail;
  finances: OrderFinances;
}

export interface CancelParams {
  orderId: number;
  reason?: string;
}

export interface AuthorizeParams {
  orderId: number;
  password: string;
  action: AuthorizationAction;
}

export type AuthorizationAction = 'approve_more_fee' | 'approve_less_fee' | 'manipulate_old_orders';

export const AUTHORIZATION_PASSWORDS: Record<AuthorizationAction, string> = {
  approve_more_fee: '#aprovemorefee#',
  approve_less_fee: '#aprovelessfee#',
  manipulate_old_orders: '#icanmanipulateoldorders#',
};

export interface WorkflowService {
  /**
   * Review an order: validate prerequisites, calculate fees, transition 400→500.
   * Throws if driver not assigned, no payments, no ticket, or wrong status.
   */
  review(orderId: number, ctx: RpcContext): Promise<ReviewResult>;

  /**
   * Cancel an order: transition to businessKindCode+1000.
   * Throws if order is invoiced (600).
   */
  cancel(params: CancelParams, ctx: RpcContext): Promise<OrderDetail>;

  /**
   * Validate an authorization password and set a time-limited flag.
   * Returns true if the password is correct.
   */
  authorize(params: AuthorizeParams, ctx: RpcContext): Promise<boolean>;

  /**
   * Check if an authorization flag exists for the given order and action.
   */
  isAuthorized(orderId: number, action: AuthorizationAction): Promise<boolean>;

  /**
   * Check if an action requires authorization based on order data.
   * Returns the required action type, or null if no authorization needed.
   */
  checkAuthorizationRequired(
    order: OrderDetail,
    calculatedFinances: OrderFinances,
    userFinances?: Partial<OrderFinances>
  ): AuthorizationAction | null;
}
```

```typescript
// packages/server/src/modules/orders/workflow.handlers.ts

import { RpcHandler } from '../../rpc/engine';

export const reviewHandler: RpcHandler;
export const cancelHandler: RpcHandler;
export const authorizeHandler: RpcHandler;

// Registration extends orders module:
// engine.registerModule('orders', {
//   ...existing,
//   review: reviewHandler,
//   cancel: cancelHandler,
//   authorize: authorizeHandler,
// })
```

```typescript
// packages/server/src/modules/orders/status-transitions.ts

export const STATUS_TRANSITIONS: Record<number, number[]> = {
  500: [400],        // Reviewed ← Processing only
  // 600 is set by invoice module (Phase 4)
  // Cancel transitions are handled separately (any except 600)
};

export function canTransitionTo(currentStatus: number, targetStatus: number): boolean;
export function getCancelStatus(businessKindCode: number): number;
export function isInvoiced(statusCode: number): boolean;
```

```typescript
// packages/server/src/modules/orders/role-guard.ts

export const RESTAURANT_RESTRICTED_FIELDS = [
  'driverId', 'feeOrder', 'feeOrderDriver', 'compensation',
  'cateringPersons', 'qtyMeals', 'mealsDelivered',
] as const;

/**
 * Validates that the user's role permits modifying the given fields.
 * Throws RpcError.forbidden if any restricted field is being changed.
 */
export function validateRolePermissions(
  role: UserRole,
  changedFields: string[]
): void;
```

```typescript
// packages/shared/src/validation.ts (additions)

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

## File Structure

| File | Action | Description |
|------|--------|-------------|
| `packages/server/src/modules/orders/workflow.service.ts` | create | WorkflowService: review, cancel, authorize, isAuthorized, checkAuthorizationRequired |
| `packages/server/src/modules/orders/workflow.handlers.ts` | create | RPC handlers for orders.review, orders.cancel, orders.authorize |
| `packages/server/src/modules/orders/status-transitions.ts` | create | Status transition map, canTransitionTo, getCancelStatus, isInvoiced |
| `packages/server/src/modules/orders/role-guard.ts` | create | validateRolePermissions with restricted field lists per role |
| `packages/server/src/modules/orders/index.ts` | modify | Re-export workflow handlers |
| `packages/server/src/index.ts` | modify | Register workflow handlers in orders module |
| `packages/shared/src/validation.ts` | modify | Add reviewOrderParamsSchema, cancelOrderParamsSchema, authorizeOrderParamsSchema |

## Discarded Alternatives

**XState or statechart library for order lifecycle**
Using a formal state machine library like XState was considered for managing the order status transitions. This was rejected because: (1) the order lifecycle has only 4 states and 3 transitions (plus cancellation), which is trivially manageable with a lookup table, (2) XState adds a significant learning curve and bundle size for minimal complexity, and (3) the transition logic includes business validation (driver assigned, payment exists) that is better expressed as explicit code than as state machine guards. A full state machine would be justified if the order lifecycle had 10+ states with complex branching.

**Authorization passwords as database-configurable values**
Storing the authorization password strings in a `sys_config` table instead of hardcoding them was considered to allow admins to change passwords without deployment. This was rejected because: (1) these passwords have not changed in 5+ years in the legacy system, (2) storing security-sensitive strings in the database increases the attack surface (SQL injection could reveal them), (3) hardcoding them in server code means they are only accessible to developers with repository access, and (4) changing them would require coordinating with all supervisors who know the current passwords, which inherently requires a planned deployment anyway.

**Optimistic locking for concurrent workflow operations**
Using a version column or `updatedAt` check for optimistic locking during status transitions was considered to prevent race conditions (e.g., two users reviewing the same order simultaneously). This was rejected in favor of Prisma's `$transaction` with a `WHERE statusCode = expectedStatus` condition in the UPDATE statement. If the status has already changed (another user transitioned it first), the update affects 0 rows and the transaction throws a conflict error. This achieves the same concurrency safety without adding a version column to the schema.

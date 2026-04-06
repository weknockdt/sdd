# Audit Log — Design

## Technical Decisions

**Asynchronous audit log insertion via fire-and-forget**
Audit log writes must not block the primary business operation. The `AuditService.log()` method is called after the main transaction commits, using `Promise.resolve().then(() => ...)` (or `setImmediate`) to defer the insert. Errors in audit logging are caught and sent to the application logger but never propagated to the caller. This ensures that a failure in audit persistence (e.g., JSON too large, database connectivity blip) does not cause the business operation to fail.

**Before/after JSON snapshots stored as JSON columns**
The `beforeData` and `afterData` columns use MySQL's `JSON` column type, storing the full entity state at the time of the change. This provides a complete audit trail without requiring schema-aware diffing logic on the server. The diff computation is performed client-side by comparing the two JSON objects, which keeps the server simple and allows the client to render diffs with any visualization library. The 64KB limit per field is enforced at the application layer before insertion, with oversized payloads truncated and a warning flag set.

**Centralized AuditService injected into business modules**
Rather than each module implementing its own audit logging, a shared `AuditService` provides a single `log(entityType, entityId, action, userId, before, after)` method. Business modules import and call this service after mutations. This centralizes audit schema management, ensures consistent entry format, and makes it easy to add audit logging to new modules. The service is stateless and can be called from any module without circular dependencies.

**Legacy event codes mapped to action strings**
The legacy audit events (`#SUCCESS_ORDER_CANCELED#`, etc.) are mapped to human-readable action strings ("order.canceled", "order.driverChanged", "order.compensationChanged", "order.personQuantityChanged"). The mapping is defined in a constant object for easy extension. The action string is stored in the `action` column and used for filtering and display.

**Client-side JSON diff rendering**
The AuditDialog computes and renders diffs entirely client-side. The `beforeData` and `afterData` JSON objects are compared key-by-key, and differences are displayed with green highlighting for additions/changes and red highlighting for removals. A lightweight diff utility function handles nested objects by flattening to dot-notation paths. No external diff library is required; the comparison logic is under 100 lines.

## Interfaces

```typescript
// packages/server/src/audit/audit.service.ts

export interface AuditLogEntry {
  id: number;
  entityType: string;
  entityId: number;
  action: string;
  userId: number;
  userName: string;
  beforeData: Record<string, unknown> | null;
  afterData: Record<string, unknown> | null;
  createdAt: string;
}

export interface AuditSearchParams {
  entityType?: string;
  entityId?: number;
  userId?: number;
  fromDate?: string;
  toDate?: string;
  page?: number;
  pageSize?: number;
}

export interface AuditSearchResult {
  items: AuditLogEntry[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AuditService {
  search(params: AuditSearchParams): Promise<AuditSearchResult>;
  getByEntity(entityType: string, entityId: number): Promise<AuditLogEntry[]>;
  log(
    entityType: string,
    entityId: number,
    action: string,
    userId: number,
    beforeData: Record<string, unknown> | null,
    afterData: Record<string, unknown> | null
  ): void; // fire-and-forget, no return
}

// packages/server/src/audit/audit.handlers.ts

import { RpcHandler } from '../rpc/engine';

export const searchHandler: RpcHandler;
export const getByEntityHandler: RpcHandler;

// Registration: engine.registerModule('audit', { search, getByEntity })
```

```typescript
// packages/server/src/audit/audit.constants.ts

export const AUDIT_ACTIONS = {
  ORDER_CANCELED: 'order.canceled',
  ORDER_DRIVER_CHANGED: 'order.driverChanged',
  ORDER_COMPENSATION_CHANGED: 'order.compensationChanged',
  ORDER_PERSON_QUANTITY_CHANGED: 'order.personQuantityChanged',
  ORDER_CREATED: 'order.created',
  ORDER_UPDATED: 'order.updated',
  INVOICE_CREATED: 'invoice.created',
  INVOICE_PAID: 'invoice.paid',
  INVOICE_DELETED: 'invoice.deleted',
  PAYMENT_CREATED: 'payment.created',
  PAYMENT_DELETED: 'payment.deleted',
  ADJUSTMENT_CREATED: 'adjustment.created',
  ADJUSTMENT_UPDATED: 'adjustment.updated',
  ADJUSTMENT_DELETED: 'adjustment.deleted',
} as const;

// Legacy event code mapping
export const LEGACY_EVENT_MAP: Record<string, string> = {
  '#SUCCESS_ORDER_CANCELED#': AUDIT_ACTIONS.ORDER_CANCELED,
  '#SUCCESS_ORDER_CHANGED_DRIVER#': AUDIT_ACTIONS.ORDER_DRIVER_CHANGED,
  '#SUCCESS_ORDER_COMPENSATION_CHANGED#': AUDIT_ACTIONS.ORDER_COMPENSATION_CHANGED,
  '#SUCCESS_ORDER_CHANGED_PERSON_QUANTITY#': AUDIT_ACTIONS.ORDER_PERSON_QUANTITY_CHANGED,
};
```

```typescript
// packages/shared/src/validation/audit.ts

import { z } from 'zod';

export const auditSearchSchema = z.object({
  entityType: z.string().optional(),
  entityId: z.number().int().positive().optional(),
  userId: z.number().int().positive().optional(),
  fromDate: z.string().datetime().optional(),
  toDate: z.string().datetime().optional(),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(200).default(50),
});

export const auditGetByEntitySchema = z.object({
  entityType: z.string(),
  entityId: z.number().int().positive(),
});
```

```typescript
// packages/client/src/components/audit/AuditDialog.tsx

export interface AuditDialogProps {
  entityType: string;
  entityId: number;
  open: boolean;
  onClose: () => void;
}

// Layout:
// - Modal dialog with title "Audit History — {entityType} #{entityId}"
// - Vertical timeline, newest entries at top
// - Each entry: timestamp, user name, action label
// - Expandable section showing JSON diff: left column = before, right column = after
//   Additions in green, removals in red, unchanged in gray
// - Pagination controls at bottom if many entries
```

```typescript
// packages/client/src/components/audit/jsonDiff.ts

export interface DiffEntry {
  path: string;
  type: 'added' | 'removed' | 'changed';
  oldValue?: unknown;
  newValue?: unknown;
}

export function computeJsonDiff(
  before: Record<string, unknown> | null,
  after: Record<string, unknown> | null
): DiffEntry[];
```

## File Structure

| File | Action | Description |
|------|--------|-------------|
| `packages/server/src/audit/audit.service.ts` | create | AuditService: search, getByEntity, log (fire-and-forget) |
| `packages/server/src/audit/audit.handlers.ts` | create | RPC handlers wrapped with requireAdmin, Zod validation |
| `packages/server/src/audit/audit.constants.ts` | create | Action string constants and legacy event code mapping |
| `packages/server/src/audit/index.ts` | create | Barrel file re-exporting service, handlers, constants |
| `packages/server/src/index.ts` | modify | Register audit module with RPC engine |
| `packages/server/src/modules/orders/index.ts` | modify | Add AuditService.log calls on order cancel, driver change, compensation change, person quantity change |
| `packages/server/src/invoices/invoices.service.ts` | modify | Add AuditService.log calls on invoice create, markAsPaid, delete |
| `packages/server/src/modules/payments/index.ts` | modify | Add AuditService.log calls on payment create, delete |
| `packages/server/src/modules/adjustments/index.ts` | modify | Add AuditService.log calls on adjustment create, update, delete |
| `packages/shared/src/validation/audit.ts` | create | Zod schemas for audit RPC params |
| `packages/client/src/components/audit/AuditDialog.tsx` | create | Modal dialog with timeline view and JSON diff rendering |
| `packages/client/src/components/audit/AuditTimeline.tsx` | create | Vertical timeline component for audit entries |
| `packages/client/src/components/audit/JsonDiffView.tsx` | create | JSON diff visualization with add/remove/change highlighting |
| `packages/client/src/components/audit/jsonDiff.ts` | create | Utility function for computing JSON object diffs |
| `packages/client/src/components/audit/useAudit.ts` | create | React hooks for audit RPC calls |
| `packages/client/src/components/audit/index.ts` | create | Barrel file for audit components |
| `packages/client/src/pages/orders/OrderDetail.tsx` | modify | Add "Audit History" button that opens AuditDialog |
| `prisma/schema.prisma` | modify | Add sys_audit_log and sys_event_log models |

## Discarded Alternatives

**Database triggers for automatic audit logging**
MySQL triggers on INSERT/UPDATE/DELETE for audited tables were considered. This was rejected because: (1) triggers cannot access application-level context (userId, action type), (2) they are harder to test and debug, (3) they tightly couple audit logic to the database layer rather than the application layer, and (4) Prisma does not support trigger management, requiring raw migration scripts.

**Event sourcing instead of snapshot-based audit**
Storing every mutation as an immutable event and reconstructing state by replaying events was considered. This was rejected because it introduces massive architectural complexity (event store, projections, eventual consistency) that is not justified for an audit trail requirement. The before/after snapshot approach provides the same traceability with a far simpler implementation.

**Server-side JSON diff computation**
Computing the diff on the server and storing it as a third column (`diffData`) was considered to reduce client computation. This was rejected because: (1) it would triple the storage requirement, (2) the diff format would be locked to a specific representation, and (3) client-side diffing of two JSON objects is trivial and fast (under 1ms for typical entity sizes).

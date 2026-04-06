# Audit Log — Implementation

## Status
`pending`

## Modified Files

| File | Status | Notes |
|------|--------|-------|
| `packages/server/src/audit/audit.service.ts` | pending | AuditService: search, getByEntity, log |
| `packages/server/src/audit/audit.handlers.ts` | pending | RPC handlers with requireAdmin and Zod validation |
| `packages/server/src/audit/audit.constants.ts` | pending | Action constants and legacy event mapping |
| `packages/server/src/audit/index.ts` | pending | Barrel re-exports |
| `packages/server/src/index.ts` | pending | Register audit module with RPC engine |
| `packages/server/src/modules/orders/index.ts` | pending | Add AuditService.log calls on order mutations |
| `packages/server/src/invoices/invoices.service.ts` | pending | Add AuditService.log calls on invoice mutations |
| `packages/server/src/modules/payments/index.ts` | pending | Add AuditService.log calls on payment mutations |
| `packages/server/src/modules/adjustments/index.ts` | pending | Add AuditService.log calls on adjustment mutations |
| `packages/shared/src/validation/audit.ts` | pending | Zod schemas for audit params |
| `packages/client/src/components/audit/AuditDialog.tsx` | pending | Modal with timeline and JSON diff |
| `packages/client/src/components/audit/AuditTimeline.tsx` | pending | Vertical timeline component |
| `packages/client/src/components/audit/JsonDiffView.tsx` | pending | JSON diff visualization |
| `packages/client/src/components/audit/jsonDiff.ts` | pending | JSON diff computation utility |
| `packages/client/src/components/audit/useAudit.ts` | pending | React hooks for audit RPC calls |
| `packages/client/src/components/audit/index.ts` | pending | Barrel file |
| `packages/client/src/pages/orders/OrderDetail.tsx` | pending | Add "Audit History" button |
| `prisma/schema.prisma` | pending | Add sys_audit_log and sys_event_log models |

## Implementation Notes

### Step 1: Database schema
Add to `prisma/schema.prisma`:
```prisma
model SysAuditLog {
  id         Int      @id @default(autoincrement())
  entityType String   @db.VarChar(50)
  entityId   Int
  action     String   @db.VarChar(100)
  userId     Int
  userName   String   @db.VarChar(200)
  beforeData Json?    @db.Json
  afterData  Json?    @db.Json
  createdAt  DateTime @default(now())

  @@index([entityType, entityId])
  @@index([userId])
  @@index([createdAt])
  @@map("sys_audit_log")
}

model SysEventLog {
  id         Int      @id @default(autoincrement())
  eventType  String   @db.VarChar(100)
  entityType String?  @db.VarChar(50)
  entityId   Int?
  userId     Int?
  metadata   Json?    @db.Json
  createdAt  DateTime @default(now())

  @@index([eventType])
  @@index([entityType, entityId])
  @@index([createdAt])
  @@map("sys_event_log")
}
```
Run `npx prisma migrate dev --name add_audit_tables`.

### Step 2: Audit constants
Create `packages/server/src/audit/audit.constants.ts` with `AUDIT_ACTIONS` object and `LEGACY_EVENT_MAP` as defined in the design.

### Step 3: Validation schemas
Create `packages/shared/src/validation/audit.ts` with `auditSearchSchema` and `auditGetByEntitySchema`.

### Step 4: Audit service
Create `packages/server/src/audit/audit.service.ts`:
- `search(params)`:
  1. Build Prisma `where` clause dynamically:
     ```typescript
     const where: Prisma.SysAuditLogWhereInput = {
       ...(params.entityType && { entityType: params.entityType }),
       ...(params.entityId && { entityId: params.entityId }),
       ...(params.userId && { userId: params.userId }),
       ...((params.fromDate || params.toDate) && {
         createdAt: {
           ...(params.fromDate && { gte: new Date(params.fromDate) }),
           ...(params.toDate && { lte: new Date(params.toDate) }),
         },
       }),
     };
     ```
  2. Execute count and findMany in parallel:
     ```typescript
     const [total, items] = await Promise.all([
       prisma.sysAuditLog.count({ where }),
       prisma.sysAuditLog.findMany({
         where,
         orderBy: { createdAt: 'desc' },
         skip: (page - 1) * pageSize,
         take: pageSize,
       }),
     ]);
     ```
  3. Return `{ items, total, page, pageSize }`

- `getByEntity(entityType, entityId)`:
  ```typescript
  return prisma.sysAuditLog.findMany({
    where: { entityType, entityId },
    orderBy: { createdAt: 'desc' },
  });
  ```

- `log(entityType, entityId, action, userId, beforeData, afterData)`:
  1. Fire-and-forget: wrap in `Promise.resolve().then(async () => { ... }).catch(err => logger.error(...))`
  2. Look up user name from userId (cache in memory map to avoid repeated queries)
  3. Validate JSON size: `JSON.stringify(beforeData).length <= 65536` and same for afterData; truncate if exceeded
  4. Insert:
     ```typescript
     await prisma.sysAuditLog.create({
       data: {
         entityType,
         entityId,
         action,
         userId,
         userName,
         beforeData: beforeData ?? Prisma.JsonNull,
         afterData: afterData ?? Prisma.JsonNull,
       },
     });
     ```

### Step 5: RPC handlers
Create `packages/server/src/audit/audit.handlers.ts`:
```typescript
// searchHandler: wrapped with requireAdmin(), validate with auditSearchSchema, call service.search()
// getByEntityHandler: wrapped with requireAdmin(), validate with auditGetByEntitySchema, call service.getByEntity()
```

### Step 6: Register module
In `packages/server/src/index.ts`:
```typescript
import { searchHandler, getByEntityHandler } from './audit/audit.handlers';
engine.registerModule('audit', {
  search: searchHandler,
  getByEntity: getByEntityHandler,
});
```

### Step 7: Integrate audit logging into business modules
In `packages/server/src/modules/orders/index.ts` (order cancel handler):
```typescript
import { auditService } from '../audit/audit.service';
import { AUDIT_ACTIONS } from '../audit/audit.constants';

// After order cancel transaction completes:
const afterState = { ...order, status: canceledStatus };
auditService.log('order', order.id, AUDIT_ACTIONS.ORDER_CANCELED, ctx.user.id, beforeState, afterState);
```

Same pattern for:
- Order driver change: capture before/after driver fields, log `ORDER_DRIVER_CHANGED`
- Order compensation change: capture before/after compensation fields, log `ORDER_COMPENSATION_CHANGED`
- Order person quantity change: capture before/after quantity, log `ORDER_PERSON_QUANTITY_CHANGED`

In `packages/server/src/invoices/invoices.service.ts`:
- After `create()`: log `INVOICE_CREATED` with null before and full invoice after
- After `markAsPaid()`: log `INVOICE_PAID` with before (unpaid state) and after (paid state)
- After `delete()`: log `INVOICE_DELETED` with before state and null after

Same pattern for payments and adjustments modules.

### Step 8: Client-side JSON diff utility
Create `packages/client/src/components/audit/jsonDiff.ts`:
```typescript
export function computeJsonDiff(before, after): DiffEntry[] {
  const diffs: DiffEntry[] = [];
  const allKeys = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]);
  for (const key of allKeys) {
    const inBefore = before && key in before;
    const inAfter = after && key in after;
    if (!inBefore && inAfter) {
      diffs.push({ path: key, type: 'added', newValue: after[key] });
    } else if (inBefore && !inAfter) {
      diffs.push({ path: key, type: 'removed', oldValue: before[key] });
    } else if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) {
      diffs.push({ path: key, type: 'changed', oldValue: before[key], newValue: after[key] });
    }
  }
  return diffs;
}
```
Handle nested objects by recursing and joining paths with dots.

### Step 9: Client components
- `useAudit.ts`: Hook `useAuditByEntity(entityType, entityId)` that calls `audit.getByEntity` RPC when dialog opens. Returns `{ entries, loading, error }`.
- `AuditTimeline.tsx`: Renders a vertical timeline using TailwindCSS. Each entry: circle marker on left, timestamp and user on right, action label in bold, expandable diff section below.
- `JsonDiffView.tsx`: Renders `DiffEntry[]` as a table. Path column, Old Value column (red background for removed/changed), New Value column (green background for added/changed). Values formatted as JSON strings.
- `AuditDialog.tsx`: Modal (using `<dialog>` or a portal div with backdrop). Header with entity type and ID. Body contains AuditTimeline. Footer with close button. Opens via `useAudit` hook triggered by `open` prop change.

### Step 10: Integrate AuditDialog into entity views
In `packages/client/src/pages/orders/OrderDetail.tsx`:
```typescript
// Add state: const [auditOpen, setAuditOpen] = useState(false);
// Add button: <button onClick={() => setAuditOpen(true)}>Audit History</button>
// Add dialog: <AuditDialog entityType="order" entityId={order.id} open={auditOpen} onClose={() => setAuditOpen(false)} />
```

### Step 11: Validate
- Run `npx prisma migrate dev` to create audit tables
- Run `npx tsc --noEmit` to confirm all types compile
- Test audit.search with various filters
- Test audit.getByEntity for an order with multiple changes
- Verify fire-and-forget logging does not block order mutations
- Verify JSON diff rendering in AuditDialog

## Changelog

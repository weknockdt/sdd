# Orders CRUD — Implementation

## Status
`pending`

## Modified Files

| File | Status | Notes |
|------|--------|-------|
| `packages/server/src/modules/orders/orders.service.ts` | pending | OrdersService: search, getById, create, update |
| `packages/server/src/modules/orders/orders.handlers.ts` | pending | RPC handlers: searchHandler, getByIdHandler, createHandler, updateHandler |
| `packages/server/src/modules/orders/search-fields.ts` | pending | SEARCH_FIELD_MAP lookup for dynamic search filtering |
| `packages/server/src/modules/orders/index.ts` | pending | Barrel file |
| `packages/server/src/utils/audit.ts` | pending | createAuditEntry generic utility |
| `packages/server/src/index.ts` | pending | Register orders module with RPC engine |
| `packages/shared/src/validation.ts` | pending | Add order Zod schemas |
| `packages/shared/src/types.ts` | pending | Add OrderFinances, OrderListItem, OrderDetail types |
| `packages/shared/src/constants.ts` | pending | Add ORDER_STATUS_NAMES map |

## Implementation Notes

### Step 1: Shared types and constants
Add to `packages/shared/src/constants.ts`:
```typescript
export const ORDER_STATUS = {
  PROCESSING: 400,
  REVIEWED: 500,
  INVOICED: 600,
} as const;

export const ORDER_STATUS_NAMES: Record<number, string> = {
  400: 'Processing',
  500: 'Reviewed',
  600: 'Invoiced',
  1100: 'Canceled (On-Demand)',
  1200: 'Canceled (Exclusive)',
  1300: 'Canceled (Catering)',
  1400: 'Canceled (On-Route)',
};

export const ORDER_TAG_CREATED = '#Created_from_Finanzas_V2#';
export const DEFAULT_PAGE_SIZE = 50;
export const MAX_PAGE_SIZE = 200;
```

Add to `packages/shared/src/types.ts` the OrderFinances, OrderListItem, OrderDetail, and related interfaces.

### Step 2: Validation schemas
Add to `packages/shared/src/validation.ts` the `orderSearchParamsSchema`, `createOrderParamsSchema`, and `updateOrderParamsSchema` as defined in design.

### Step 3: Search field map
Create `packages/server/src/modules/orders/search-fields.ts`:
```typescript
type WhereBuilder = (value: string) => Record<string, unknown>;

export const SEARCH_FIELD_MAP: Record<string, WhereBuilder> = {
  address: (v) => ({ destinationAddress: { contains: v } }),
  driver: (v) => ({ driver: { person: { OR: [
    { firstName: { contains: v } },
    { lastName: { contains: v } },
  ] } } }),
  comment: (v) => ({ comment: { contains: v } }),
  establishment: (v) => ({ establishment: { name: { contains: v } } }),
  phone: (v) => ({ destinationPhone: { contains: v } }),
  status: (v) => ({ statusCode: parseInt(v, 10) || 0 }),
  ticket: (v) => ({ ticket: { contains: v } }),
  customer: (v) => ({ customerName: { contains: v } }),
  id: (v) => ({ id: parseInt(v, 10) || 0 }),
  system: (v) => ({ tag: { contains: v } }),
};
```

### Step 4: Audit utility
Create `packages/server/src/utils/audit.ts`:
- Accept entityType, entityId, action, userId, oldData, newData
- Compute diff by comparing old and new keys
- Insert into `sys_audit_log` via Prisma

### Step 5: Orders service
Create `packages/server/src/modules/orders/orders.service.ts`:
- `search()`: Build where clause from params. If restaurant role, pre-fetch allowed establishment IDs from `biz_establishment_in_user_group`. Apply search field filter, businessKindCode, statusCode, date, establishmentId. Use `prisma.deliveryOrder.findMany()` with `skip/take` pagination. Return items with `count` for total.
- `getById()`: Use `prisma.deliveryOrder.findUnique()` with includes for establishment, driver.person, businessKind, payments (where deletedAt is null), tips (where deletedAt is null), statusHistory (ordered by createdAt desc), auditLog (ordered by createdAt desc). Check restaurant role access.
- `create()`: Validate establishment exists. Create order with status 400, tag `#Created_from_Finanzas_V2#`. Create status history entry. Return via getById.
- `update()`: Load current order. Check status !== 600. Compute changed fields. Update order. Create audit log entry. Return via getById.

### Step 6: RPC handlers
Create `packages/server/src/modules/orders/orders.handlers.ts`:
- Each handler: validate params with Zod schema, extract ctx, call service method, return result

### Step 7: Register module
In `packages/server/src/index.ts`:
```typescript
import { searchHandler, getByIdHandler, createHandler, updateHandler } from './modules/orders';
engine.registerModule('orders', {
  search: searchHandler,
  getById: getByIdHandler,
  create: createHandler,
  update: updateHandler,
});
```

### Step 8: Validate
- Run `npx tsc --noEmit` to confirm all types compile
- Test search with various filter combinations
- Test restaurant-role filtering

## Changelog

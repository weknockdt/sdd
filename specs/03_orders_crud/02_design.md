# Orders CRUD — Design

## Technical Decisions

**Dynamic search field mapping with a lookup table**
The `orders.search` method supports 10 different `searchBy` fields that map to different database columns and join conditions. Rather than a long `if/else` chain, we implement a `SEARCH_FIELD_MAP` lookup object that maps each searchBy value (e.g., "driver", "establishment", "phone") to a Prisma `where` clause fragment builder. This keeps the search logic declarative and easily extendable when new search fields are needed. Each entry specifies the Prisma relation path and the comparison operator (contains, equals, startsWith). The "id" and "system" fields use exact numeric matching; all text fields use case-insensitive `contains`.

**Restaurant-role filtering via subquery on establishment links**
For restaurant-role users, the search query adds a `WHERE establishment_id IN (SELECT establishment_id FROM biz_establishment_in_user_group WHERE user_group_id = ?)` condition. This is injected at the Prisma query level using `establishmentId: { in: allowedEstablishmentIds }` where `allowedEstablishmentIds` is pre-fetched from the user group's establishment links. Pre-fetching the allowed IDs (typically 1-5 per restaurant user) and using an `IN` clause is more efficient than a dynamic subquery for the small cardinality of establishment links per group.

**Separate service layer from RPC handlers**
The orders module follows the same pattern as auth: thin RPC handlers that validate params and call an `OrdersService` class. The service contains all business logic (status checks, audit logging, establishment filtering) and is independently testable without the RPC transport. The service receives a Prisma client instance via constructor injection for testability.

**Audit log as a generic utility**
The audit logging for `orders.update` uses a shared `createAuditEntry(prisma, { entityType, entityId, action, userId, oldData, newData })` utility from `packages/server/src/utils/audit.ts`. This utility computes the JSON diff between old and new data and stores it in `sys_audit_log`. The same utility will be reused by order workflow, payments, and other modules that require audit trails.

**Status history as append-only log**
The `biz_delivery_order_status_history` table is treated as an append-only log. Each status transition creates a new row with the status code, timestamp, and user who triggered it. The current status is always read from the `biz_delivery_order.statusCode` field (denormalized), not derived from the history. This matches the legacy system's behavior and avoids expensive aggregate queries to determine current status.

## Interfaces

```typescript
// packages/server/src/modules/orders/orders.service.ts

import { OrderStatus, BusinessKindCode, UserRole } from '@finanzas/shared';

export interface OrderSearchParams {
  page: number;
  pageSize: number;
  searchBy?: 'address' | 'driver' | 'comment' | 'establishment' | 'phone' | 'status' | 'ticket' | 'customer' | 'id' | 'system';
  searchValue?: string;
  businessKindCode?: number;
  statusCode?: number;
  date?: string; // ISO date string YYYY-MM-DD
  establishmentId?: number;
}

export interface OrderSearchResult {
  items: OrderListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface OrderListItem {
  id: number;
  establishmentName: string;
  destinationPhone: string | null;
  statusCode: number;
  statusName: string;
  destinationAddress: string;
  driverName: string | null;
  ticket: string | null;
  customerName: string | null;
  comment: string | null;
  businessKindCode: number;
  businessKindName: string;
  deliveryAt: string | null;
  createdAt: string;
}

export interface OrderDetail {
  id: number;
  establishmentId: number;
  establishment: {
    id: number;
    name: string;
    address: string;
    phone: string | null;
  };
  driverId: number | null;
  driver: {
    id: number;
    firstName: string;
    lastName: string;
    phone: string | null;
  } | null;
  businessKindCode: number;
  businessKind: {
    code: number;
    name: string;
  };
  deliveryZoneId: number | null;
  statusCode: number;
  statusName: string;
  destinationAddress: string;
  destinationPhone: string | null;
  customerName: string | null;
  ticket: string | null;
  comment: string | null;
  tag: string | null;
  orderMiles: number | null;
  qtyMeals: number | null;
  cateringPersons: number | null;
  finances: OrderFinances | null;
  payments: OrderPayment[];
  tips: OrderTip[];
  statusHistory: StatusHistoryEntry[];
  auditLog: AuditLogEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface OrderFinances {
  feeOrder: number;
  feeOrderDriver: number;
  feeKK: number;
  extraMilesEstablishment: number;
  extraMilesDriver: number;
  compensation: number;
  feeOutTown: number;
  totalPayments: number;
  totalTips: number;
}

export interface OrderPayment {
  id: number;
  method: string;
  amount: number;
  detail: string | null;
  createdAt: string;
  deletedAt: string | null;
}

export interface OrderTip {
  id: number;
  method: string;
  amount: number;
  detail: string | null;
  createdAt: string;
  deletedAt: string | null;
}

export interface StatusHistoryEntry {
  id: number;
  statusCode: number;
  statusName: string;
  userId: number;
  userName: string;
  createdAt: string;
}

export interface AuditLogEntry {
  id: number;
  action: string;
  userId: number;
  userName: string;
  oldData: Record<string, unknown> | null;
  newData: Record<string, unknown> | null;
  createdAt: string;
}

export interface CreateOrderParams {
  businessKindCode: number;
  establishmentId: number;
  deliveryZoneId?: number;
  destinationAddress: string;
  destinationPhone?: string;
  customerName?: string;
  ticket?: string;
  comment?: string;
  orderMiles?: number;
  qtyMeals?: number;
  cateringPersons?: number;
  finances?: Partial<OrderFinances>;
}

export interface UpdateOrderParams {
  id: number;
  establishmentId?: number;
  driverId?: number | null;
  deliveryZoneId?: number | null;
  destinationAddress?: string;
  destinationPhone?: string | null;
  customerName?: string | null;
  ticket?: string | null;
  comment?: string | null;
  orderMiles?: number | null;
  qtyMeals?: number | null;
  cateringPersons?: number | null;
  finances?: Partial<OrderFinances>;
}

export interface OrdersService {
  search(params: OrderSearchParams, ctx: RpcContext): Promise<OrderSearchResult>;
  getById(id: number, ctx: RpcContext): Promise<OrderDetail>;
  create(params: CreateOrderParams, ctx: RpcContext): Promise<OrderDetail>;
  update(params: UpdateOrderParams, ctx: RpcContext): Promise<OrderDetail>;
}
```

```typescript
// packages/server/src/modules/orders/orders.handlers.ts

import { RpcHandler } from '../../rpc/engine';

export const searchHandler: RpcHandler;
export const getByIdHandler: RpcHandler;
export const createHandler: RpcHandler;
export const updateHandler: RpcHandler;

// Registration: engine.registerModule('orders', { search, getById, create, update })
```

```typescript
// packages/shared/src/validation.ts (additions)

export const orderSearchParamsSchema = z.object({
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(200).default(50),
  searchBy: z.enum(['address', 'driver', 'comment', 'establishment', 'phone', 'status', 'ticket', 'customer', 'id', 'system']).optional(),
  searchValue: z.string().optional(),
  businessKindCode: z.number().int().optional(),
  statusCode: z.number().int().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  establishmentId: z.number().int().optional(),
});

export const createOrderParamsSchema = z.object({
  businessKindCode: z.number().int(),
  establishmentId: z.number().int(),
  deliveryZoneId: z.number().int().optional(),
  destinationAddress: z.string().min(1, 'Destination address is required'),
  destinationPhone: z.string().optional(),
  customerName: z.string().optional(),
  ticket: z.string().optional(),
  comment: z.string().optional(),
  orderMiles: z.number().optional(),
  qtyMeals: z.number().int().optional(),
  cateringPersons: z.number().int().optional(),
  finances: z.object({}).passthrough().optional(),
});

export const updateOrderParamsSchema = z.object({
  id: z.number().int(),
  // all other fields optional
}).passthrough();
```

```typescript
// packages/server/src/utils/audit.ts

export interface CreateAuditEntryParams {
  entityType: string;
  entityId: number;
  action: string;
  userId: number;
  oldData?: Record<string, unknown>;
  newData?: Record<string, unknown>;
}

export function createAuditEntry(
  prisma: PrismaClient,
  params: CreateAuditEntryParams
): Promise<void>;
```

## File Structure

| File | Action | Description |
|------|--------|-------------|
| `packages/server/src/modules/orders/orders.service.ts` | create | OrdersService: search, getById, create, update with business logic |
| `packages/server/src/modules/orders/orders.handlers.ts` | create | RPC handlers for orders.search, orders.getById, orders.create, orders.update |
| `packages/server/src/modules/orders/search-fields.ts` | create | SEARCH_FIELD_MAP lookup table mapping searchBy values to Prisma where clauses |
| `packages/server/src/modules/orders/index.ts` | create | Barrel file re-exporting handlers and service |
| `packages/server/src/utils/audit.ts` | create | Generic audit log utility: createAuditEntry with JSON diff computation |
| `packages/server/src/index.ts` | modify | Import orders handlers and register with RPC engine via `registerModule('orders', ...)` |
| `packages/shared/src/validation.ts` | modify | Add orderSearchParamsSchema, createOrderParamsSchema, updateOrderParamsSchema |
| `packages/shared/src/types.ts` | modify | Add OrderStatus enum values, OrderFinances interface, OrderListItem, OrderDetail types |
| `packages/shared/src/constants.ts` | modify | Add ORDER_STATUS_NAMES map (400 → "Processing", 500 → "Reviewed", etc.) |

## Discarded Alternatives

**Full-text search with MySQL FULLTEXT index**
Using MySQL FULLTEXT indexing on address, comment, and customer name fields was considered for the search functionality. This was rejected because: (1) the legacy system uses simple `LIKE '%term%'` matching and users expect the same behavior, (2) FULLTEXT search has different tokenization rules that could miss partial matches (e.g., searching for "123" in an address), and (3) the order volume (< 50,000 active records) does not require full-text optimization — indexed `LIKE` queries with proper column indexes perform adequately. If search performance degrades at scale, Elasticsearch can be introduced as a dedicated search layer.

**GraphQL for the getById deep query**
Using a GraphQL-style approach with client-specified field selection was considered for `orders.getById`, which joins 6+ tables. This was rejected because the system uses JSON-RPC 2.0 as decided in architecture, and the full order detail is always needed when viewing an order (there is no use case for partial order loading in the east panel). A single Prisma `findUnique` with `include` clauses loads all related data in one query, which is simpler and sufficient.

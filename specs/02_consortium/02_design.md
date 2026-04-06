# Consortium — CRUD — Design

## Technical Decisions

**Join table for many-to-many relationship**
The `EstablishmentInConsortium` join table with a composite primary key `(establishmentId, consortiumId)` manages the many-to-many relationship between consortiums and establishments. This follows the existing database schema. Prisma's `connectOrCreate` is not used for the add operation; instead, a direct `upsert` on the join table ensures idempotency without a separate existence check.

**Idempotent add/remove operations**
`consortium.addEstablishment` uses `createMany` with `skipDuplicates: true` (or catches unique constraint violations) to make the operation idempotent. `consortium.removeEstablishment` uses `deleteMany` with the composite key filter, which returns `{ count: 0 }` if the link does not exist rather than throwing an error. This simplifies client-side logic by eliminating the need to check link status before acting.

**Establishment count as a computed field**
The search result includes an `establishmentCount` field computed via Prisma's `_count` relation. This avoids a separate query and provides the count inline with each consortium row.

**Establishment assignment as a sub-list in the detail view**
Rather than a separate page for establishment management, the consortium dialog/detail view includes a section showing linked establishments with add/remove actions. Available establishments are loaded from a separate RPC call (`establishments.search`) and displayed as selectable items.

## Interfaces

```typescript
// packages/server/src/modules/consortium/consortium.handlers.ts

import { RpcHandler } from '../../rpc/engine';

export interface ConsortiumSearchParams {
  search?: string;
}

export interface ConsortiumCreateParams {
  name: string;
  email?: string;
  phone?: string;
  contact?: string;
  businessKindId: number;
}

export interface ConsortiumUpdateParams {
  id: number;
  name?: string;
  email?: string;
  phone?: string;
  contact?: string;
  businessKindId?: number;
}

export interface ConsortiumDisableParams {
  id: number;
}

export interface ConsortiumAddEstablishmentParams {
  consortiumId: number;
  establishmentId: number;
}

export interface ConsortiumRemoveEstablishmentParams {
  consortiumId: number;
  establishmentId: number;
}

export interface ConsortiumRow {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  contact: string | null;
  businessKindId: number;
  businessKind?: { id: number; name: string; code: number };
  establishmentCount: number;
  createdAt: string;
  updatedAt: string;
}

export const consortiumSearch: RpcHandler<ConsortiumSearchParams, ConsortiumRow[]>;
export const consortiumCreate: RpcHandler<ConsortiumCreateParams, ConsortiumRow>;
export const consortiumUpdate: RpcHandler<ConsortiumUpdateParams, ConsortiumRow>;
export const consortiumDisable: RpcHandler<ConsortiumDisableParams, { success: boolean }>;
export const consortiumAddEstablishment: RpcHandler<ConsortiumAddEstablishmentParams, { success: boolean }>;
export const consortiumRemoveEstablishment: RpcHandler<ConsortiumRemoveEstablishmentParams, { success: boolean }>;
```

```typescript
// packages/web/src/pages/consortium/ConsortiumPage.tsx

import { FC } from 'react';

export const ConsortiumPage: FC;
```

```typescript
// packages/web/src/pages/consortium/ConsortiumDialog.tsx

import { FC } from 'react';

export interface ConsortiumDialogProps {
  open: boolean;
  onClose: () => void;
  editId?: number | null;
}

export const ConsortiumDialog: FC<ConsortiumDialogProps>;
```

```typescript
// packages/web/src/pages/consortium/EstablishmentAssignmentList.tsx

import { FC } from 'react';

export interface EstablishmentAssignmentListProps {
  consortiumId: number;
}

export const EstablishmentAssignmentList: FC<EstablishmentAssignmentListProps>;
```

## File Structure

| File | Action | Description |
|------|--------|-------------|
| `packages/server/src/modules/consortium/consortium.handlers.ts` | create | RPC handlers for search, create, update, disable, addEstablishment, removeEstablishment |
| `packages/server/src/modules/consortium/consortium.validation.ts` | create | Zod schemas for all operations |
| `packages/server/src/modules/consortium/index.ts` | create | Module registration for RPC engine |
| `packages/web/src/pages/consortium/ConsortiumPage.tsx` | create | List page with search, table, actions |
| `packages/web/src/pages/consortium/ConsortiumDialog.tsx` | create | Dialog form for consortium details |
| `packages/web/src/pages/consortium/EstablishmentAssignmentList.tsx` | create | Sub-component for managing establishment links |
| `packages/web/src/pages/consortium/index.ts` | create | Route export |

## Discarded Alternatives

**Nested establishment management in a separate page**
A dedicated `/consortium/:id/establishments` page was considered for managing establishment assignments. Rejected because it adds navigation complexity for what is a simple list operation. An inline assignment list within the consortium dialog keeps the workflow in one place and reduces page transitions.

**Batch add/remove establishment operations**
An API that accepts arrays of establishment IDs for batch assignment was considered. Rejected for Phase 2 in favor of single add/remove operations. The UI can call multiple RPCs in sequence if needed, and the typical use case involves adding one establishment at a time. Batch operations can be added later if there is demand.

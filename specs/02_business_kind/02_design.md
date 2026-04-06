# Business Kind — CRUD — Design

## Technical Decisions

**Simple CRUD with Prisma direct queries**
Business kinds are a low-volume reference table (typically 4-10 rows). No pagination is needed. The search endpoint returns all active records filtered optionally by a `search` term using Prisma's `contains` filter with `mode: 'insensitive'`. This avoids over-engineering a simple catalog table with full-text search or complex query builders.

**Soft-disable via extraData convention**
The current `BusinessKind` Prisma model lacks `disabledAt`/`disabledBy` fields. Rather than altering the schema for a reference table that rarely changes, the disable operation will add `disabledAt` and `disabledBy` fields to the model (schema migration). This follows the same pattern used by `Establishment`, `Consortium`, and other entities in the system.

**Unique code validation at both application and database level**
The `code` field has a `@unique` constraint in Prisma. The handler also validates uniqueness before insert to provide a user-friendly error message rather than exposing a raw database constraint violation.

**Shared list page pattern**
The UI follows the same pattern as other catalog pages: a single page component with a data table, search input, and a dialog for create/edit. The dialog component is reused for both create and edit modes, distinguished by whether an `id` is passed.

## Interfaces

```typescript
// packages/server/src/modules/business-kind/business-kind.handlers.ts

import { RpcHandler } from '../../rpc/engine';

export interface BusinessKindSearchParams {
  search?: string;
}

export interface BusinessKindCreateParams {
  name: string;
  code: number;
  comment?: string;
}

export interface BusinessKindUpdateParams {
  id: number;
  name?: string;
  code?: number;
  comment?: string;
}

export interface BusinessKindDisableParams {
  id: number;
}

export interface BusinessKindRow {
  id: number;
  name: string;
  code: number;
  comment: string | null;
  createdAt: string;
  updatedAt: string;
}

export const businessKindSearch: RpcHandler<BusinessKindSearchParams, BusinessKindRow[]>;
export const businessKindCreate: RpcHandler<BusinessKindCreateParams, BusinessKindRow>;
export const businessKindUpdate: RpcHandler<BusinessKindUpdateParams, BusinessKindRow>;
export const businessKindDisable: RpcHandler<BusinessKindDisableParams, { success: boolean }>;
```

```typescript
// packages/web/src/pages/business-kind/BusinessKindPage.tsx

import { FC } from 'react';

export const BusinessKindPage: FC;
```

```typescript
// packages/web/src/pages/business-kind/BusinessKindDialog.tsx

import { FC } from 'react';

export interface BusinessKindDialogProps {
  open: boolean;
  onClose: () => void;
  editId?: number | null;
}

export const BusinessKindDialog: FC<BusinessKindDialogProps>;
```

## File Structure

| File | Action | Description |
|------|--------|-------------|
| `packages/server/src/modules/business-kind/business-kind.handlers.ts` | create | RPC handlers for search, create, update, disable |
| `packages/server/src/modules/business-kind/business-kind.validation.ts` | create | Zod schemas for input validation |
| `packages/server/src/modules/business-kind/index.ts` | create | Module registration: exports handler map for RPC engine |
| `packages/web/src/pages/business-kind/BusinessKindPage.tsx` | create | List page with search, table, add/edit/disable actions |
| `packages/web/src/pages/business-kind/BusinessKindDialog.tsx` | create | Dialog form for create/edit business kind |
| `packages/web/src/pages/business-kind/index.ts` | create | Route export |
| `packages/server/prisma/schema.prisma` | modify | Add `disabledAt`/`disabledBy` fields to `BusinessKind` model if not present |

## Discarded Alternatives

**Hardcoded business kinds without CRUD**
Since the system has only four known business kinds, one option was to hardcode them as constants and skip the database table entirely. This was rejected because the legacy system stores them in the database, other tables have foreign keys to `biz_business_kind`, and the client may add new business kinds in the future. A CRUD interface provides flexibility without significant development cost.

**Full-text search with MySQL FULLTEXT index**
Considered adding a FULLTEXT index for searching business kinds. Rejected because the table has fewer than 10 rows typically, making a simple `LIKE` / `contains` query more than sufficient and avoiding the complexity of FULLTEXT index maintenance.

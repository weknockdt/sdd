# User Groups — CRUD — Design

## Technical Decisions

**Simple CRUD without pagination**
User groups are a low-volume reference table (typically 5-30 rows). The search endpoint returns all active records filtered optionally by a `search` term using Prisma's `contains` filter with `mode: 'insensitive'`. No pagination is needed given the expected data volume.

**Role as a string enum validated by Zod**
The `role` field is stored as a `VARCHAR` in MySQL and validated at the handler level using a Zod enum (`z.enum(['admin', 'restaurant', 'driver'])`). This avoids MySQL `ENUM` type which is harder to migrate when new roles are added. The shared types package exports the `UserRole` type for client and server alignment.

**Establishment links managed separately**
The `biz_establishment_in_user_group` join table connects user groups to establishments, but management of these links is not included in Phase 2 user group CRUD. The join table exists in the schema for future use by the establishment assignment feature. This keeps the scope focused on core group management.

**Soft-disable with audit fields**
The `sys_user_group` model includes `disabledAt` and `disabledBy` fields following the standard soft-delete pattern. The search handler filters by `disabledAt: null` by default.

## Interfaces

```typescript
// packages/server/src/modules/user-groups/user-groups.handlers.ts

import { RpcHandler } from '../../rpc/engine';

export interface UserGroupSearchParams {
  search?: string;
}

export interface UserGroupCreateParams {
  name: string;
  role: 'admin' | 'restaurant' | 'driver';
  shortId: string;
  comment?: string;
  expireAt?: string | null; // ISO 8601 datetime
}

export interface UserGroupUpdateParams {
  id: number;
  name?: string;
  role?: 'admin' | 'restaurant' | 'driver';
  shortId?: string;
  comment?: string;
  expireAt?: string | null;
}

export interface UserGroupDisableParams {
  id: number;
}

export interface UserGroupRow {
  id: number;
  name: string;
  shortId: string;
  role: string;
  expireAt: string | null;
  comment: string | null;
  extraData: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

export const userGroupsSearch: RpcHandler<UserGroupSearchParams, UserGroupRow[]>;
export const userGroupsCreate: RpcHandler<UserGroupCreateParams, UserGroupRow>;
export const userGroupsUpdate: RpcHandler<UserGroupUpdateParams, UserGroupRow>;
export const userGroupsDisable: RpcHandler<UserGroupDisableParams, { success: boolean }>;
```

```typescript
// packages/web/src/pages/user-groups/UserGroupPage.tsx

import { FC } from 'react';

export const UserGroupPage: FC;
```

```typescript
// packages/web/src/pages/user-groups/UserGroupDialog.tsx

import { FC } from 'react';

export interface UserGroupDialogProps {
  open: boolean;
  onClose: () => void;
  editId?: number | null;
}

export const UserGroupDialog: FC<UserGroupDialogProps>;
```

## File Structure

| File | Action | Description |
|------|--------|-------------|
| `packages/server/src/modules/user-groups/user-groups.handlers.ts` | create | RPC handlers for search, create, update, disable |
| `packages/server/src/modules/user-groups/user-groups.validation.ts` | create | Zod schemas with role enum validation |
| `packages/server/src/modules/user-groups/index.ts` | create | Module registration for RPC engine |
| `packages/web/src/pages/user-groups/UserGroupPage.tsx` | create | List page with search, table, actions |
| `packages/web/src/pages/user-groups/UserGroupDialog.tsx` | create | Dialog form for create/edit user group |
| `packages/web/src/pages/user-groups/index.ts` | create | Route export |
| `packages/server/prisma/schema.prisma` | modify | Verify `sys_user_group` model has disabledAt/disabledBy fields |

## Discarded Alternatives

**Role as a MySQL ENUM type**
Storing `role` as a MySQL `ENUM('admin', 'restaurant', 'driver')` was considered. Rejected because altering a MySQL ENUM column requires a table rebuild, which is slow on large tables and error-prone. A `VARCHAR` with application-level validation provides the same safety with easier extensibility.

**Combined user + group management page**
A single page managing both groups and their member users was considered. Rejected because it overloads a single view with two concerns. Keeping user groups and users as separate modules with separate pages follows the separation of concerns principle and matches the legacy system's navigation structure.

**Hierarchical group nesting**
Supporting parent-child group relationships for inherited permissions was considered. Rejected because the legacy system uses a flat group model, and hierarchical permissions add significant complexity. Flat groups with direct role assignment are sufficient for the current use cases.

# Users — CRUD — Design

## Technical Decisions

**Transactional person + user creation**
Creating a user requires inserting into both `sys_person` and `sys_user` tables. A Prisma `$transaction` block ensures atomicity: if either insert fails, both are rolled back. The person record is created first, then the user record references it via `personId`. This matches the legacy system's two-table structure where personal information is separated from authentication credentials.

**Bcrypt with PHP-compatible prefix**
The legacy system uses PHP's `password_hash()` which produces `$2y$` prefixed hashes. Node.js `bcryptjs` produces `$2a$` prefixes by default, but these are interchangeable for verification. For new hashes created in v2, the standard `$2b$` prefix from `bcrypt` is acceptable since the legacy system is being replaced. The cost factor of 10 balances security with performance.

**Password exclusion via Prisma select**
Rather than using a `.omit()` or post-query deletion of the password field, all user queries use explicit `select` clauses that enumerate the fields to return, deliberately excluding `password`. This ensures the password hash never leaves the database layer, even in development or debugging scenarios.

**Paginated search with offset pagination**
Users can number in the hundreds to low thousands. Offset pagination with `page` and `pageSize` provides random page access for the admin UI. The default page size of 50 is smaller than establishments (100) because user rows include group relation data and are visually denser.

**Username immutability after creation**
The `userName` field cannot be changed after creation via `users.update`. This prevents confusion with audit trails and login credentials. If a username change is needed, the administrator must disable the old user and create a new one.

## Interfaces

```typescript
// packages/server/src/modules/users/users.handlers.ts

import { RpcHandler } from '../../rpc/engine';

export interface UserSearchParams {
  search?: string;
  page?: number;
  pageSize?: number;
}

export interface UserCreateParams {
  userName: string;
  password: string;
  firstName: string;
  lastName: string;
  nickName?: string;
  phone?: string;
  email?: string;
  groupId: number;
}

export interface UserUpdateParams {
  id: number;
  firstName?: string;
  lastName?: string;
  nickName?: string;
  phone?: string;
  email?: string;
  groupId?: number;
}

export interface UserDisableParams {
  id: number;
}

export interface UserRow {
  id: number;
  userName: string;
  firstName: string;
  lastName: string;
  nickName: string | null;
  phone: string | null;
  email: string | null;
  groupId: number;
  group?: { id: number; name: string; role: string };
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export const usersSearch: RpcHandler<UserSearchParams, PaginatedResult<UserRow>>;
export const usersCreate: RpcHandler<UserCreateParams, UserRow>;
export const usersUpdate: RpcHandler<UserUpdateParams, UserRow>;
export const usersDisable: RpcHandler<UserDisableParams, { success: boolean }>;
```

```typescript
// packages/web/src/pages/users/UsersPage.tsx

import { FC } from 'react';

export const UsersPage: FC;
```

```typescript
// packages/web/src/pages/users/UserDialog.tsx

import { FC } from 'react';

export interface UserDialogProps {
  open: boolean;
  onClose: () => void;
  editId?: number | null;
}

export const UserDialog: FC<UserDialogProps>;
```

## File Structure

| File | Action | Description |
|------|--------|-------------|
| `packages/server/src/modules/users/users.handlers.ts` | create | RPC handlers for search, create, update, disable |
| `packages/server/src/modules/users/users.validation.ts` | create | Zod schemas for all operations |
| `packages/server/src/modules/users/index.ts` | create | Module registration for RPC engine |
| `packages/web/src/pages/users/UsersPage.tsx` | create | Paginated list page with search and actions |
| `packages/web/src/pages/users/UserDialog.tsx` | create | Dialog form for create (with password) and edit (without password) |
| `packages/web/src/pages/users/index.ts` | create | Route export |
| `packages/server/prisma/schema.prisma` | modify | Verify `sys_person` and `sys_user` models have required fields |

## Discarded Alternatives

**Single user table without person separation**
Merging `sys_person` and `sys_user` into a single table was considered for simplicity. Rejected because the legacy system uses two tables with foreign keys from other modules referencing `sys_person`, and other tables (e.g., driver positions, order assignments) reference the person record independently of the user account.

**Password change in the update handler**
Including password update in `users.update` was considered. Rejected because password changes require additional validation (current password verification, strength checks) and should be audited separately. The existing `auth.changePassword` method handles this with proper security controls.

**Client-side password hashing**
Hashing the password on the client before sending was considered to avoid transmitting plaintext. Rejected because the connection uses HTTPS (transport-level encryption), client-side hashing adds complexity without real security benefit (the hash becomes the new "password"), and server-side hashing ensures consistent cost factor and algorithm.

**Cursor-based pagination**
Cursor-based pagination was considered for better performance on large datasets. Rejected because the user count is expected to be in the hundreds, not millions, and cursor-based pagination does not support random page access which the admin UI requires (jump to page N).

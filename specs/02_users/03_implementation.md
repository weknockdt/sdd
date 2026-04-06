# Users — CRUD — Implementation

## Status
`pending`

## Modified Files

| File | Status | Notes |
|------|--------|-------|
| `packages/server/src/modules/users/users.handlers.ts` | pending | RPC handlers for search, create, update, disable |
| `packages/server/src/modules/users/users.validation.ts` | pending | Zod schemas for all operations |
| `packages/server/src/modules/users/index.ts` | pending | Module registration |
| `packages/web/src/pages/users/UsersPage.tsx` | pending | Paginated list page with search |
| `packages/web/src/pages/users/UserDialog.tsx` | pending | Create/edit dialog |
| `packages/web/src/pages/users/index.ts` | pending | Route export |

## Implementation Notes

### Step 1: Validation schemas
Create `users.validation.ts`:
```typescript
import { z } from 'zod';

export const searchSchema = z.object({
  search: z.string().optional(),
  page: z.number().int().positive().default(1),
  pageSize: z.number().int().min(1).max(200).default(50),
});

export const createSchema = z.object({
  userName: z.string().min(3).max(100),
  password: z.string().min(6).max(100),
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  nickName: z.string().max(100).optional(),
  phone: z.string().max(50).optional(),
  email: z.string().email().max(150).optional(),
  groupId: z.number().int().positive(),
});

export const updateSchema = z.object({
  id: z.number().int().positive(),
  firstName: z.string().min(1).max(100).optional(),
  lastName: z.string().min(1).max(100).optional(),
  nickName: z.string().max(100).optional(),
  phone: z.string().max(50).optional(),
  email: z.string().email().max(150).optional(),
  groupId: z.number().int().positive().optional(),
});

export const disableSchema = z.object({
  id: z.number().int().positive(),
});
```

### Step 2: Handlers
Create `users.handlers.ts`:
```typescript
// users.search:
//   - Build where clause: user.disabledAt is null
//   - If search provided, OR filter on userName, person.firstName, person.lastName (contains, insensitive)
//   - Count total, calculate offset = (page - 1) * pageSize
//   - Query with skip/take, include person fields and group (id, name, role)
//   - IMPORTANT: Use select to explicitly exclude password field
//   - Flatten person fields into the response (firstName, lastName from sys_person)
//   - Return { data, total, page, pageSize, totalPages }

// users.create:
//   - Validate groupId exists and is not disabled
//   - Check userName uniqueness (query existing)
//   - Hash password with bcrypt (cost factor 10)
//   - Use prisma.$transaction:
//     1. Create sys_person with firstName, lastName, nickName, phone, email
//     2. Create sys_user with userName, password (hashed), personId, groupId, createdBy
//   - Return user row WITHOUT password

// users.update:
//   - Find user by id, throw not-found if missing
//   - If groupId provided, validate exists and is not disabled
//   - Update sys_person fields (firstName, lastName, nickName, phone, email)
//   - Update sys_user fields (groupId) if provided
//   - Set updatedBy from ctx.userId
//   - Return updated row WITHOUT password

// users.disable:
//   - Find by id, set disabledAt=now(), disabledBy=ctx.userId on sys_user
//   - Return { success: true }
```

### Step 3: Module registration
Create `index.ts`:
```typescript
export const usersModule = {
  'users.search': usersSearch,
  'users.create': usersCreate,
  'users.update': usersUpdate,
  'users.disable': usersDisable,
};
```

### Step 4: UI page
Create `UsersPage.tsx`:
```typescript
// - useState for search term, page, dialog state, editId
// - useRpc('users.search', { search, page, pageSize: 50 }) with debounced search
// - DataTable with columns: userName, firstName, lastName, group.name, email, phone
// - Pagination controls: page X of Y, total count, prev/next
// - Actions: Edit (opens dialog with editId), Disable (confirmation then RPC call)
// - Add button opens dialog with editId=null
```

### Step 5: UI dialog
Create `UserDialog.tsx`:
```typescript
// - If editId is null (create mode):
//   - Show all fields including userName and password
//   - Password field with show/hide toggle
// - If editId is set (edit mode):
//   - Fetch current data, pre-fill form
//   - Hide userName (read-only display) and password fields
//   - Show editable: firstName, lastName, nickName, phone, email, groupId
// - groupId rendered as a dropdown populated from userGroups.search
// - On submit: call users.create or users.update
// - On success: close dialog, trigger list refresh
```

## Changelog

# User Groups — CRUD — Implementation

## Status
`pending`

## Modified Files

| File | Status | Notes |
|------|--------|-------|
| `packages/server/src/modules/user-groups/user-groups.handlers.ts` | pending | RPC handlers for search, create, update, disable |
| `packages/server/src/modules/user-groups/user-groups.validation.ts` | pending | Zod schemas with role enum validation |
| `packages/server/src/modules/user-groups/index.ts` | pending | Module registration |
| `packages/web/src/pages/user-groups/UserGroupPage.tsx` | pending | List page with search, table, actions |
| `packages/web/src/pages/user-groups/UserGroupDialog.tsx` | pending | Create/edit dialog form |
| `packages/web/src/pages/user-groups/index.ts` | pending | Route export |

## Implementation Notes

### Step 1: Validation schemas
Create `user-groups.validation.ts`:
```typescript
import { z } from 'zod';

export const roleEnum = z.enum(['admin', 'restaurant', 'driver']);

export const searchSchema = z.object({
  search: z.string().optional(),
});

export const createSchema = z.object({
  name: z.string().min(1).max(200),
  role: roleEnum,
  shortId: z.string().min(1).max(50),
  comment: z.string().max(500).optional(),
  expireAt: z.string().datetime().nullable().optional(),
});

export const updateSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().min(1).max(200).optional(),
  role: roleEnum.optional(),
  shortId: z.string().min(1).max(50).optional(),
  comment: z.string().max(500).optional(),
  expireAt: z.string().datetime().nullable().optional(),
});

export const disableSchema = z.object({
  id: z.number().int().positive(),
});
```

### Step 2: Handlers
Create `user-groups.handlers.ts`:
```typescript
// userGroups.search — query UserGroup where disabledAt is null,
//   optionally filter by name, shortId, or role contains search (insensitive)
//   return all matching rows ordered by name ASC

// userGroups.create — validate input, create row,
//   set createdBy from ctx.userId, return created row

// userGroups.update — find by id, throw not-found if missing,
//   update provided fields, set updatedBy from ctx.userId, return updated row

// userGroups.disable — find by id, set disabledAt=now(), disabledBy=ctx.userId
//   return { success: true }
```

### Step 3: Module registration
Create `index.ts`:
```typescript
export const userGroupsModule = {
  'userGroups.search': userGroupsSearch,
  'userGroups.create': userGroupsCreate,
  'userGroups.update': userGroupsUpdate,
  'userGroups.disable': userGroupsDisable,
};
```

### Step 4: UI page
Create `UserGroupPage.tsx`:
```typescript
// - useState for search term, dialog open state, editId
// - useRpc('userGroups.search', { search }) with debounced search
// - DataTable with columns: name, shortId, role, comment, expireAt
// - Role column uses a colored badge (admin=red, restaurant=blue, driver=green)
// - Actions: Edit (opens dialog with editId), Disable (confirmation then RPC call)
// - Add button opens dialog with editId=null
```

### Step 5: UI dialog
Create `UserGroupDialog.tsx`:
```typescript
// - If editId is set, fetch current data and pre-fill form
// - Form fields: name (text), shortId (text), role (select dropdown), comment (textarea), expireAt (date picker, optional)
// - On submit: call userGroups.create or userGroups.update
// - On success: close dialog, trigger list refresh
```

## Changelog

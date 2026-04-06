# Business Kind — CRUD — Implementation

## Status
`pending`

## Modified Files

| File | Status | Notes |
|------|--------|-------|
| `packages/server/src/modules/business-kind/business-kind.handlers.ts` | pending | RPC handlers for search, create, update, disable |
| `packages/server/src/modules/business-kind/business-kind.validation.ts` | pending | Zod schemas for all four operations |
| `packages/server/src/modules/business-kind/index.ts` | pending | Module registration with RPC engine |
| `packages/web/src/pages/business-kind/BusinessKindPage.tsx` | pending | List page with search, table, actions |
| `packages/web/src/pages/business-kind/BusinessKindDialog.tsx` | pending | Create/edit dialog form |
| `packages/web/src/pages/business-kind/index.ts` | pending | Route export |

## Implementation Notes

### Step 1: Validation schemas
Create `business-kind.validation.ts`:
```typescript
import { z } from 'zod';

export const searchSchema = z.object({
  search: z.string().optional(),
});

export const createSchema = z.object({
  name: z.string().min(1).max(100),
  code: z.number().int().positive(),
  comment: z.string().optional(),
});

export const updateSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().min(1).max(100).optional(),
  code: z.number().int().positive().optional(),
  comment: z.string().optional(),
});

export const disableSchema = z.object({
  id: z.number().int().positive(),
});
```

### Step 2: Handlers
Create `business-kind.handlers.ts`:
```typescript
// businessKind.search — query BusinessKind where disabledAt is null,
//   optionally filter by name contains search (insensitive)
//   return all matching rows ordered by code ASC

// businessKind.create — validate uniqueness of name and code,
//   create row, set createdBy from ctx.userId, return created row

// businessKind.update — find by id, validate uniqueness if name/code changed,
//   update fields, set updatedBy from ctx.userId, return updated row

// businessKind.disable — find by id, set disabledAt=now(), disabledBy=ctx.userId
//   return { success: true }
```

### Step 3: Module registration
Create `index.ts`:
```typescript
export const businessKindModule = {
  'businessKind.search': businessKindSearch,
  'businessKind.create': businessKindCreate,
  'businessKind.update': businessKindUpdate,
  'businessKind.disable': businessKindDisable,
};
```

### Step 4: UI page
Create `BusinessKindPage.tsx`:
```typescript
// - useState for search term, dialog open state, editId
// - useRpc('businessKind.search', { search }) with debounced search
// - DataTable with columns: name, code, comment, actions
// - Actions: Edit (opens dialog with editId), Disable (confirmation then RPC call)
// - Add button opens dialog with editId=null
```

### Step 5: UI dialog
Create `BusinessKindDialog.tsx`:
```typescript
// - If editId is set, fetch current data and pre-fill form
// - Form fields: name (text), code (number), comment (textarea)
// - On submit: call businessKind.create or businessKind.update
// - On success: close dialog, trigger list refresh
```

## Changelog

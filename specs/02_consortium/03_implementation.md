# Consortium — CRUD — Implementation

## Status
`pending`

## Modified Files

| File | Status | Notes |
|------|--------|-------|
| `packages/server/src/modules/consortium/consortium.handlers.ts` | pending | RPC handlers for all consortium operations |
| `packages/server/src/modules/consortium/consortium.validation.ts` | pending | Zod schemas for all operations |
| `packages/server/src/modules/consortium/index.ts` | pending | Module registration |
| `packages/web/src/pages/consortium/ConsortiumPage.tsx` | pending | List page |
| `packages/web/src/pages/consortium/ConsortiumDialog.tsx` | pending | Create/edit dialog |
| `packages/web/src/pages/consortium/EstablishmentAssignmentList.tsx` | pending | Establishment linking component |
| `packages/web/src/pages/consortium/index.ts` | pending | Route export |

## Implementation Notes

### Step 1: Validation schemas
Create `consortium.validation.ts`:
```typescript
import { z } from 'zod';

export const searchSchema = z.object({
  search: z.string().optional(),
});

export const createSchema = z.object({
  name: z.string().min(1).max(200),
  email: z.string().email().max(150).optional(),
  phone: z.string().max(50).optional(),
  contact: z.string().max(200).optional(),
  businessKindId: z.number().int().positive(),
});

export const updateSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().min(1).max(200).optional(),
  email: z.string().email().max(150).optional(),
  phone: z.string().max(50).optional(),
  contact: z.string().max(200).optional(),
  businessKindId: z.number().int().positive().optional(),
});

export const disableSchema = z.object({
  id: z.number().int().positive(),
});

export const addEstablishmentSchema = z.object({
  consortiumId: z.number().int().positive(),
  establishmentId: z.number().int().positive(),
});

export const removeEstablishmentSchema = z.object({
  consortiumId: z.number().int().positive(),
  establishmentId: z.number().int().positive(),
});
```

### Step 2: Handlers
Create `consortium.handlers.ts`:
```typescript
// consortium.search:
//   - Query Consortium where disabledAt is null
//   - If search provided, OR filter on name, email, phone, contact (contains, insensitive)
//   - Include _count.establishmentInConsortiums as establishmentCount
//   - Include businessKind (id, name, code)
//   - Order by name ASC

// consortium.create:
//   - Validate businessKindId exists
//   - Create consortium, set createdBy from ctx.userId
//   - Return created row with relations

// consortium.update:
//   - Find by id, throw not-found if missing
//   - If businessKindId provided, validate exists
//   - Update fields, set updatedBy from ctx.userId

// consortium.disable:
//   - Set disabledAt=now(), disabledBy=ctx.userId

// consortium.addEstablishment:
//   - Validate both consortiumId and establishmentId exist
//   - Use createMany with skipDuplicates or try/catch unique constraint
//   - Return { success: true }

// consortium.removeEstablishment:
//   - Use deleteMany with composite key filter
//   - Return { success: true } regardless of whether the link existed
```

### Step 3: UI
```typescript
// ConsortiumPage:
//   - Search + DataTable: name, businessKind, contact, phone, email, establishment count
//   - Add/Edit/Disable actions

// ConsortiumDialog:
//   - Form: name, email, phone, contact, businessKindId (dropdown)
//   - When editing, show EstablishmentAssignmentList below the form

// EstablishmentAssignmentList:
//   - Two sections: "Linked Establishments" (with remove button) and "Available Establishments" (with add button)
//   - Search/filter within available establishments
//   - Calls consortium.addEstablishment / consortium.removeEstablishment
```

## Changelog

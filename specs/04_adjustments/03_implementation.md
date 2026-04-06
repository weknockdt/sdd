# Financial Adjustments — Implementation

## Status
`pending`

## Modified Files

| File | Status | Notes |
|------|--------|-------|
| `packages/server/src/adjustments/adjustments.service.ts` | pending | AdjustmentService: search, create, update, delete, searchConcepts |
| `packages/server/src/adjustments/adjustments.guard.ts` | pending | guardMutable function for immutability checks |
| `packages/server/src/adjustments/adjustments.handlers.ts` | pending | RPC handlers with Zod validation |
| `packages/server/src/adjustments/index.ts` | pending | Barrel re-exports |
| `packages/server/src/index.ts` | pending | Register adjustments module with RPC engine |
| `packages/shared/src/validation/adjustments.ts` | pending | Zod schemas for adjustment params |
| `packages/client/src/pages/adjustments/AdjustmentsPage.tsx` | pending | Main page with search filters and results table |
| `packages/client/src/pages/adjustments/AdjustmentEditor.tsx` | pending | Editor with role selection, concept dropdown, multi-select |
| `packages/client/src/pages/adjustments/useAdjustments.ts` | pending | React hooks for adjustment RPC calls |
| `packages/client/src/pages/adjustments/index.ts` | pending | Barrel file |

## Implementation Notes

### Step 1: Validation schemas
Create `packages/shared/src/validation/adjustments.ts` with schemas: `adjustmentSearchSchema`, `adjustmentCreateSchema`, `adjustmentUpdateSchema`, `adjustmentDeleteSchema`, `adjustmentConceptSearchSchema`.

### Step 2: Immutability guard
Create `packages/server/src/adjustments/adjustments.guard.ts`:
```typescript
import { RpcError } from '../rpc/errors';

export function guardMutable(adjustment: { invoiceId: number | null; payrollId: number | null; disabledAt: Date | null }): void {
  if (adjustment.invoiceId !== null) {
    throw RpcError.forbidden('Adjustment cannot be modified: already invoiced');
  }
  if (adjustment.payrollId !== null) {
    throw RpcError.forbidden('Adjustment cannot be modified: already paid via payroll');
  }
  if (adjustment.disabledAt !== null) {
    throw RpcError.forbidden('Adjustment cannot be modified: already canceled');
  }
}
```

### Step 3: Adjustment service
Create `packages/server/src/adjustments/adjustments.service.ts`:
- `search()`:
  - reportCode 0: `prisma.adjustment.findMany({ where: { userId: { not: null }, applyAt: { gte: fromDate, lte: toDate }, ...(showDisabled ? {} : { disabledAt: null }) }, include: { user: { include: { person: true } } } })`. Map `person.firstName + person.lastName` to `driverName`.
  - reportCode 1: Same but `where: { userId: null }`, include establishment.
  - reportCode 2: Filter by `description: { contains: searchValue, mode: 'insensitive' }`.
  - reportCode 3: Filter by `invoiceId: parseInt(searchValue)`.
- `create()`: Inside `prisma.$transaction(async (tx) => { ... })`:
  1. If `adjustmentConceptId` provided, load concept and use its defaults (amount, type, tag) where params are not explicitly set
  2. If concept has `useBusinessKind=true` and `userIds`/`userId` provided, validate `establishmentId` is present
  3. Determine target users: normalize `userId` into `userIds` array (single element), or use provided `userIds`
  4. If no userIds (establishment adjustment): create single adjustment with `establishmentId`
  5. If userIds present: for each userId, `tx.adjustment.create({ data: { description, detail, type, amount, applyAt, userId, establishmentId, businessKindCode, comment, tag, createdBy } })`
  6. Return all created adjustments
- `update()`:
  1. Load adjustment by id
  2. Call `guardMutable(adjustment)`
  3. `prisma.adjustment.update({ where: { id }, data: { ...onlyProvidedFields } })`
- `delete()`:
  1. Load adjustment by id
  2. Call `guardMutable(adjustment)`
  3. `prisma.adjustment.update({ where: { id }, data: { disabledAt: new Date(), disabledBy: userId } })`
- `searchConcepts()`:
  1. `prisma.adjustmentConcept.findMany({ where: { ...(search && { OR: [{ name: { contains: search } }, { description: { contains: search } }] }), ...(activeOnly && { active: true }) } })`

### Step 4: RPC handlers
Create `packages/server/src/adjustments/adjustments.handlers.ts`:
```typescript
// searchHandler: validate with adjustmentSearchSchema, call service.search()
// createHandler: validate with adjustmentCreateSchema, extract userId from ctx, call service.create()
// updateHandler: validate with adjustmentUpdateSchema, extract userId from ctx, call service.update()
// deleteHandler: validate with adjustmentDeleteSchema, extract userId from ctx, call service.delete()
// searchConceptsHandler: validate with adjustmentConceptSearchSchema, call service.searchConcepts()
```

### Step 5: Register module
In `packages/server/src/index.ts`:
```typescript
import { searchHandler, createHandler, updateHandler, deleteHandler, searchConceptsHandler } from './adjustments/adjustments.handlers';
engine.registerModule('adjustments', {
  search: searchHandler,
  create: createHandler,
  update: updateHandler,
  delete: deleteHandler,
  searchConcepts: searchConceptsHandler,
});
```

### Step 6: Client pages
- `AdjustmentsPage.tsx`: Report code tabs (Driver/Establishment/By Description/By Invoice), date range filters, search input, results table with edit/delete actions. Disabled adjustments shown with strikethrough if `showDisabled` is toggled.
- `AdjustmentEditor.tsx`:
  1. Role radio group: Driver / Establishment
  2. If Driver: driver search input with debounce, results list with checkboxes for multi-select, `byHour` toggle filter
  3. If Establishment: establishment dropdown, business kind filter dropdown
  4. Concept dropdown: fetches concepts via `adjustments.searchConcepts`, on selection auto-fills amount/description/type/tag
  5. Type radio: Additional (0) / Discount (1)
  6. Amount number input, Detail text input, applyAt date picker, Comment textarea
  7. Submit creates via `adjustments.create`

### Step 7: Validate
- Run `npx tsc --noEmit` to confirm all types compile
- Test creation for both driver and establishment adjustments
- Verify immutability guard rejects updates/deletes on invoiced/paid/canceled adjustments

## Changelog

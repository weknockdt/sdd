# Financial Adjustments — Design

## Technical Decisions

**Type field as integer code (0=Additional, 1=Discount) rather than string enum**
The legacy system uses integer codes for adjustment types. We preserve this convention to maintain database compatibility and minimize migration complexity. The application layer maps these codes to human-readable labels for the UI. A TypeScript enum `AdjustmentType { Additional = 0, Discount = 1 }` provides type safety while matching the stored values. The type determines how the amount is applied during invoice/payroll generation: Additional adds to the total, Discount subtracts from it.

**Immutability guard as a service-layer check rather than database trigger**
Adjustments become immutable once invoiced or paid. This is enforced in the service layer via a `guardMutable(adjustment)` function that checks `invoiceId`, `payrollId`, and `disabledAt` before allowing updates or deletes. A database trigger was considered but rejected because: (1) Prisma cannot manage triggers in migrations, (2) trigger error messages are harder to surface as structured RPC errors, and (3) the guard function is trivially unit-testable. The guard runs at the beginning of both `update()` and `delete()` methods.

**Multi-driver creation with Prisma createMany in a transaction**
When creating adjustments for multiple drivers, the system uses `prisma.$transaction` with individual `create` calls rather than `createMany` because each adjustment needs to return its created record for the response. The transaction ensures atomicity — if any single create fails (e.g., invalid userId), all are rolled back. For typical multi-select sizes (1-20 drivers), the sequential creates within a transaction are performant.

**Adjustment concepts as a lookup table with default values**
Adjustment concepts serve as templates: they store a default description, default amount, type, tag, and a `useBusinessKind` flag. When a user selects a concept in the UI, the concept's values pre-fill the form but can be overridden. The `tag` field supports special markers like `#ByHour#` that the driver search UI uses to filter for hourly workers. Concepts are managed separately and can be activated/deactivated without affecting existing adjustments that reference them.

**Report code pattern consistent with invoices and payments modules**
The numeric `reportCode` parameter follows the same convention used across all Phase 4 modules. For adjustments: 0=driver adjustments, 1=establishment adjustments, 2=search by description, 3=search by invoiceId. This consistency reduces cognitive load for developers and makes the API predictable across the financial modules.

## Interfaces

```typescript
// packages/server/src/adjustments/adjustments.service.ts

export enum AdjustmentType {
  Additional = 0,
  Discount = 1,
}

export interface AdjustmentSearchParams {
  reportCode: number;     // 0=driver, 1=establishment, 2=by description, 3=by invoiceId
  fromDate: string;
  toDate: string;
  searchValue?: string;
  showDisabled?: boolean;
}

export interface AdjustmentSearchResult {
  id: number;
  description: string;
  detail: string | null;
  type: AdjustmentType;
  amount: number;
  applyAt: string;
  userId: number | null;
  driverName: string | null;
  establishmentId: number | null;
  establishmentName: string | null;
  businessKindCode: string | null;
  invoiceId: number | null;
  payrollId: number | null;
  comment: string | null;
  tag: string | null;
  disabledAt: string | null;
  createdAt: string;
}

export interface AdjustmentCreateParams {
  adjustmentConceptId?: number;
  description: string;
  detail?: string;
  type: AdjustmentType;
  amount: number;
  applyAt: string;
  userIds?: number[];         // multi-select for drivers
  userId?: number;            // single driver
  establishmentId?: number;
  businessKindCode?: string;
  comment?: string;
  tag?: string;
}

export interface AdjustmentUpdateParams {
  id: number;
  detail?: string;
  amount?: number;
  applyAt?: string;
}

export interface AdjustmentConcept {
  id: number;
  name: string;
  description: string;
  defaultAmount: number;
  type: AdjustmentType;
  tag: string | null;
  useBusinessKind: boolean;
  active: boolean;
}

export interface AdjustmentConceptSearchParams {
  search?: string;
  activeOnly?: boolean;
}

export interface AdjustmentService {
  search(params: AdjustmentSearchParams): Promise<AdjustmentSearchResult[]>;
  create(params: AdjustmentCreateParams, userId: number): Promise<AdjustmentSearchResult[]>;
  update(params: AdjustmentUpdateParams, userId: number): Promise<AdjustmentSearchResult>;
  delete(id: number, userId: number): Promise<void>;
  searchConcepts(params: AdjustmentConceptSearchParams): Promise<AdjustmentConcept[]>;
}

// packages/server/src/adjustments/adjustments.handlers.ts

import { RpcHandler } from '../rpc/engine';

export const searchHandler: RpcHandler;
export const createHandler: RpcHandler;
export const updateHandler: RpcHandler;
export const deleteHandler: RpcHandler;
export const searchConceptsHandler: RpcHandler;

// Registration: engine.registerModule('adjustments', { search, create, update, delete, searchConcepts })
```

```typescript
// packages/shared/src/validation/adjustments.ts

import { z } from 'zod';

export const adjustmentSearchSchema = z.object({
  reportCode: z.number().int().min(0).max(3),
  fromDate: z.string().datetime(),
  toDate: z.string().datetime(),
  searchValue: z.string().optional(),
  showDisabled: z.boolean().optional(),
});

export const adjustmentCreateSchema = z.object({
  adjustmentConceptId: z.number().int().positive().optional(),
  description: z.string().min(1),
  detail: z.string().optional(),
  type: z.number().int().min(0).max(1),
  amount: z.number().positive(),
  applyAt: z.string().datetime(),
  userIds: z.array(z.number().int().positive()).optional(),
  userId: z.number().int().positive().optional(),
  establishmentId: z.number().int().positive().optional(),
  businessKindCode: z.string().optional(),
  comment: z.string().optional(),
  tag: z.string().optional(),
});

export const adjustmentUpdateSchema = z.object({
  id: z.number().int().positive(),
  detail: z.string().optional(),
  amount: z.number().positive().optional(),
  applyAt: z.string().datetime().optional(),
});

export const adjustmentDeleteSchema = z.object({
  id: z.number().int().positive(),
});

export const adjustmentConceptSearchSchema = z.object({
  search: z.string().optional(),
  activeOnly: z.boolean().optional(),
});
```

```typescript
// packages/client/src/pages/adjustments/AdjustmentEditor.tsx

export interface AdjustmentEditorProps {
  onSave: () => void;
  onCancel: () => void;
}

// Role radio: Driver / Establishment
// If Driver: driver search with multi-select checkmark list, byHour filter toggle
// If Establishment: establishment dropdown filtered by businessKindCode
// Concept dropdown: auto-fills amount, description, type, tag
// Type selector: Additional (0) / Discount (1)
// Amount input, Detail input, Date picker (applyAt), Comment textarea
```

## File Structure

| File | Action | Description |
|------|--------|-------------|
| `packages/server/src/adjustments/adjustments.service.ts` | create | AdjustmentService: search (4 report modes), create (with multi-driver), update (with guard), delete (with guard), searchConcepts |
| `packages/server/src/adjustments/adjustments.guard.ts` | create | `guardMutable(adjustment)` function checking invoiceId, payrollId, disabledAt |
| `packages/server/src/adjustments/adjustments.handlers.ts` | create | RPC handlers wrapping AdjustmentService with validation |
| `packages/server/src/adjustments/index.ts` | create | Barrel file re-exporting service, handlers, guard, and types |
| `packages/server/src/index.ts` | modify | Register adjustments module with RPC engine |
| `packages/shared/src/validation/adjustments.ts` | create | Zod schemas for all adjustment RPC params |
| `packages/client/src/pages/adjustments/AdjustmentsPage.tsx` | create | Main adjustments page with search filters and results table |
| `packages/client/src/pages/adjustments/AdjustmentEditor.tsx` | create | Editor component with role selection, driver/establishment pickers, concept dropdown |
| `packages/client/src/pages/adjustments/useAdjustments.ts` | create | React hooks for adjustment RPC calls and state management |
| `packages/client/src/pages/adjustments/index.ts` | create | Barrel file for adjustment page components |

## Discarded Alternatives

**Separate endpoints for driver vs establishment adjustments**
Having `adjustments.createForDriver` and `adjustments.createForEstablishment` as distinct RPC methods was considered for clearer API semantics. This was rejected because the underlying data model is identical (same table, same fields), the only difference is whether `userId` is set, and the legacy system treats them as a single entity with a role switch. A single `adjustments.create` with conditional validation (based on presence of `userId`/`userIds` vs `establishmentId`) is simpler, reduces code duplication, and matches the legacy behavior that users are familiar with.

**Storing adjustment type as string ("Additional"/"Discount") instead of integer**
Using descriptive strings would improve readability in raw database queries. This was rejected because: (1) the legacy database stores types as integers 0 and 1, (2) changing the type would require a data migration, (3) integer comparison is marginally faster for indexing and filtering, and (4) the TypeScript enum provides the readable mapping at the application layer without altering the storage format.

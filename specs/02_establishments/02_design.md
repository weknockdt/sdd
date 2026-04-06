# Establishments — CRUD — Design

## Technical Decisions

**Paginated search with cursor-free offset pagination**
Establishments can number in the hundreds, so pagination is necessary. Simple offset/limit pagination (page + pageSize) is used rather than cursor-based pagination because the dataset is small enough that offset performance is not a concern, and the UI needs random page access (jump to page N). The default page size of 100 matches the legacy system's behavior.

**BillingConfig as a typed JSON blob**
The billing configuration is stored as a single JSON column rather than a normalized set of tables. This mirrors the legacy system's approach and makes it easy to read/write the entire config atomically. A Zod schema validates the structure at the handler level, ensuring type safety despite the flexible JSON storage. The structure supports per-business-kind fee configurations with nested objects.

**Tabbed billing config editor in the UI**
The dialog uses a tabbed interface where each tab corresponds to a business kind (On-Demand, Exclusive, Catering, On-Route). Each tab contains the fee fields relevant to that business kind. A general tab holds shared fields like `extraMilesPrice`, `distanceOutTown`, and `driver.minimumEarning`. This organizes a complex form into digestible sections.

**Foreign key validation at handler level**
Before creating or updating, the handler verifies that `deliveryZoneId` and `businessKindId` reference existing, non-disabled records. This provides a clear error message rather than relying on database constraint violations, which Prisma surfaces as generic `P2003` foreign key errors.

## Interfaces

```typescript
// packages/server/src/modules/establishments/establishments.handlers.ts

import { RpcHandler } from '../../rpc/engine';

export interface EstablishmentSearchParams {
  search?: string;
  page?: number;
  pageSize?: number;
}

export interface EstablishmentCreateParams {
  name: string;
  address: string;
  lat: number;
  lng: number;
  email: string;
  phone: string;
  deliveryZoneId: number;
  businessKindId: number;
  billingConfig: BillingConfig;
}

export interface EstablishmentUpdateParams {
  id: number;
  name?: string;
  address?: string;
  lat?: number;
  lng?: number;
  email?: string;
  phone?: string;
  deliveryZoneId?: number;
  businessKindId?: number;
  billingConfig?: BillingConfig;
}

export interface EstablishmentDisableParams {
  id: number;
}

export interface BillingConfig {
  onDemand: { fee: number };
  exclusive: { fee: number };
  catering: {
    person: number;
    brake: number;
  };
  onRoute: { fee: number };
  extraMilesPrice: number;
  distanceOutTown: number;
  driver: {
    minimumEarning: number;
  };
}

export interface EstablishmentRow {
  id: number;
  name: string;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  email: string | null;
  phone: string | null;
  deliveryZoneId: number | null;
  businessKindId: number | null;
  billingConfig: BillingConfig | null;
  deliveryZone?: { id: number; name: string } | null;
  businessKind?: { id: number; name: string; code: number } | null;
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

export const establishmentsSearch: RpcHandler<EstablishmentSearchParams, PaginatedResult<EstablishmentRow>>;
export const establishmentsGetById: RpcHandler<{ id: number }, EstablishmentRow>;
export const establishmentsCreate: RpcHandler<EstablishmentCreateParams, EstablishmentRow>;
export const establishmentsUpdate: RpcHandler<EstablishmentUpdateParams, EstablishmentRow>;
export const establishmentsDisable: RpcHandler<EstablishmentDisableParams, { success: boolean }>;
```

```typescript
// packages/web/src/pages/establishments/EstablishmentsPage.tsx

import { FC } from 'react';

export const EstablishmentsPage: FC;
```

```typescript
// packages/web/src/pages/establishments/EstablishmentDialog.tsx

import { FC } from 'react';

export interface EstablishmentDialogProps {
  open: boolean;
  onClose: () => void;
  editId?: number | null;
}

export const EstablishmentDialog: FC<EstablishmentDialogProps>;
```

```typescript
// packages/web/src/pages/establishments/BillingConfigEditor.tsx

import { FC } from 'react';
import { BillingConfig } from '@finanzas/shared';

export interface BillingConfigEditorProps {
  value: BillingConfig;
  onChange: (config: BillingConfig) => void;
}

export const BillingConfigEditor: FC<BillingConfigEditorProps>;
```

## File Structure

| File | Action | Description |
|------|--------|-------------|
| `packages/server/src/modules/establishments/establishments.handlers.ts` | create | RPC handlers for search, getById, create, update, disable |
| `packages/server/src/modules/establishments/establishments.validation.ts` | create | Zod schemas including BillingConfig validation |
| `packages/server/src/modules/establishments/index.ts` | create | Module registration for RPC engine |
| `packages/web/src/pages/establishments/EstablishmentsPage.tsx` | create | Paginated list page with search and actions |
| `packages/web/src/pages/establishments/EstablishmentDialog.tsx` | create | Dialog form with all fields and billing config tabs |
| `packages/web/src/pages/establishments/BillingConfigEditor.tsx` | create | Tabbed billing config editor component |
| `packages/web/src/pages/establishments/index.ts` | create | Route export |
| `packages/shared/src/types/billing-config.ts` | create | Shared BillingConfig TypeScript interface |
| `packages/shared/src/index.ts` | modify | Re-export BillingConfig type |

## Discarded Alternatives

**Normalized billing config tables**
Creating separate tables for each fee type (e.g., `biz_establishment_fee_on_demand`, `biz_establishment_fee_catering`) was considered. This was rejected because the billing config is always read and written as a whole unit, normalization would require complex joins for every order fee calculation, and the legacy system already uses a JSON blob for this data. The JSON approach is simpler and matches existing patterns.

**Infinite scroll pagination**
Infinite scroll (cursor-based, load-more) was considered for the establishments list. Rejected because administrators need to navigate to specific pages, see the total count, and the dataset (typically 50-500 establishments) is small enough that offset pagination performs well.

**Google Maps autocomplete for address**
Integrating Google Places Autocomplete for the address field was considered. Rejected for Phase 2 to keep scope manageable; addresses are entered manually and lat/lng are provided explicitly. This can be added as an enhancement later.

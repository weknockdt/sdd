# Establishments — CRUD — Implementation

## Status
`pending`

## Modified Files

| File | Status | Notes |
|------|--------|-------|
| `packages/server/src/modules/establishments/establishments.handlers.ts` | pending | RPC handlers for search, getById, create, update, disable |
| `packages/server/src/modules/establishments/establishments.validation.ts` | pending | Zod schemas including BillingConfig |
| `packages/server/src/modules/establishments/index.ts` | pending | Module registration |
| `packages/web/src/pages/establishments/EstablishmentsPage.tsx` | pending | Paginated list page |
| `packages/web/src/pages/establishments/EstablishmentDialog.tsx` | pending | Dialog with billing config tabs |
| `packages/web/src/pages/establishments/BillingConfigEditor.tsx` | pending | Tabbed billing config editor |
| `packages/web/src/pages/establishments/index.ts` | pending | Route export |
| `packages/shared/src/types/billing-config.ts` | pending | Shared BillingConfig type |
| `packages/shared/src/index.ts` | pending | Re-export BillingConfig |

## Implementation Notes

### Step 1: Shared BillingConfig type
Create `packages/shared/src/types/billing-config.ts`:
```typescript
export interface BillingConfig {
  onDemand: { fee: number };
  exclusive: { fee: number };
  catering: { person: number; brake: number };
  onRoute: { fee: number };
  extraMilesPrice: number;
  distanceOutTown: number;
  driver: { minimumEarning: number };
}
```

### Step 2: Validation schemas
Create `establishments.validation.ts`:
```typescript
import { z } from 'zod';

const billingConfigSchema = z.object({
  onDemand: z.object({ fee: z.number().min(0) }),
  exclusive: z.object({ fee: z.number().min(0) }),
  catering: z.object({
    person: z.number().min(0),
    brake: z.number().min(0),
  }),
  onRoute: z.object({ fee: z.number().min(0) }),
  extraMilesPrice: z.number().min(0),
  distanceOutTown: z.number().min(0),
  driver: z.object({ minimumEarning: z.number().min(0) }),
});

export const searchSchema = z.object({
  search: z.string().optional(),
  page: z.number().int().positive().default(1),
  pageSize: z.number().int().min(1).max(500).default(100),
});

export const createSchema = z.object({
  name: z.string().min(1).max(200),
  address: z.string().max(500),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  email: z.string().email().max(150),
  phone: z.string().max(50),
  deliveryZoneId: z.number().int().positive(),
  businessKindId: z.number().int().positive(),
  billingConfig: billingConfigSchema,
});

export const getByIdSchema = z.object({
  id: z.number().int().positive(),
});

export const updateSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().min(1).max(200).optional(),
  address: z.string().max(500).optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  email: z.string().email().max(150).optional(),
  phone: z.string().max(50).optional(),
  deliveryZoneId: z.number().int().positive().optional(),
  businessKindId: z.number().int().positive().optional(),
  billingConfig: billingConfigSchema.optional(),
});

export const disableSchema = z.object({
  id: z.number().int().positive(),
});
```

### Step 3: Handlers
Create `establishments.handlers.ts`:
```typescript
// establishments.search:
//   - Build where clause: disabledAt is null, OR filter on name/address/email/phone contains search
//   - Count total, calculate offset = (page - 1) * pageSize
//   - Query with skip/take, include deliveryZone (id, name) and businessKind (id, name, code)
//   - Return { data, total, page, pageSize, totalPages }

// establishments.getById:
//   - Find by id with includes for deliveryZone and businessKind
//   - Throw not-found if null

// establishments.create:
//   - Validate deliveryZoneId exists and is not disabled
//   - Validate businessKindId exists
//   - Create with all fields, set createdBy from ctx.userId

// establishments.update:
//   - Find by id, throw not-found if missing
//   - If deliveryZoneId provided, validate exists
//   - If businessKindId provided, validate exists
//   - Update fields, set updatedBy from ctx.userId

// establishments.disable:
//   - Set disabledAt=now(), disabledBy=ctx.userId
```

### Step 4: BillingConfigEditor
Create `BillingConfigEditor.tsx`:
```typescript
// Tabs: "On-Demand", "Exclusive", "Catering", "On-Route", "General"
// On-Demand tab: fee input
// Exclusive tab: fee input
// Catering tab: person rate input, brake amount input
// On-Route tab: fee input
// General tab: extraMilesPrice, distanceOutTown, driver.minimumEarning inputs
// All inputs are numeric with min=0
```

### Step 5: UI page and dialog
```typescript
// EstablishmentsPage: paginated DataTable with search
//   - Pagination controls showing page X of Y, total count
//   - Columns: name, address, businessKind.name, deliveryZone.name, phone, email
// EstablishmentDialog: form split into sections
//   - General info: name, address, email, phone, lat, lng
//   - References: deliveryZoneId (dropdown), businessKindId (dropdown)
//   - Billing Config: BillingConfigEditor component
```

## Changelog

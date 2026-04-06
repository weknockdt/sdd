# Delivery Zones — CRUD — Implementation

## Status
`pending`

## Modified Files

| File | Status | Notes |
|------|--------|-------|
| `packages/server/src/modules/delivery-zones/delivery-zones.handlers.ts` | pending | RPC handlers for search, create, update, disable |
| `packages/server/src/modules/delivery-zones/delivery-zones.validation.ts` | pending | Zod schemas with GeoJSON polygon validation |
| `packages/server/src/modules/delivery-zones/index.ts` | pending | Module registration |
| `packages/web/src/pages/delivery-zones/DeliveryZonesPage.tsx` | pending | List page with search, table, map preview |
| `packages/web/src/pages/delivery-zones/DeliveryZoneDialog.tsx` | pending | Dialog form with polygon editor |
| `packages/web/src/components/maps/PolygonEditor.tsx` | pending | Google Maps polygon drawing/editing component |
| `packages/web/src/pages/delivery-zones/index.ts` | pending | Route export |
| `packages/server/prisma/schema.prisma` | pending | Add disabledAt/disabledBy to DeliveryZone |

## Implementation Notes

### Step 1: Schema migration
Add to `DeliveryZone` model in `schema.prisma`:
```prisma
disabledAt DateTime? @map("disabled_at")
disabledBy Int?      @map("disabled_by")
```

### Step 2: Validation schemas
Create `delivery-zones.validation.ts`:
```typescript
import { z } from 'zod';

const geoJsonPolygonSchema = z.object({
  type: z.literal('Polygon'),
  coordinates: z.array(
    z.array(z.tuple([z.number(), z.number()]))
  ).min(1),
}).refine(data => {
  // First ring must be closed (first coord === last coord)
  const ring = data.coordinates[0];
  if (ring.length < 4) return false;
  const first = ring[0];
  const last = ring[ring.length - 1];
  return first[0] === last[0] && first[1] === last[1];
}, { message: 'Polygon ring must be closed (first and last coordinate must match)' });

export const searchSchema = z.object({
  search: z.string().optional(),
});

export const createSchema = z.object({
  name: z.string().min(1).max(200),
  address: z.string().max(500),
  polygon: geoJsonPolygonSchema.nullable().optional(),
});

export const updateSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().min(1).max(200).optional(),
  address: z.string().max(500).optional(),
  polygon: geoJsonPolygonSchema.nullable().optional(),
});

export const disableSchema = z.object({
  id: z.number().int().positive(),
});
```

### Step 3: Handlers
Create `delivery-zones.handlers.ts`:
```typescript
// deliveryZones.search — query DeliveryZone where disabledAt is null,
//   filter by name OR address contains search (insensitive)
//   return all rows ordered by name ASC

// deliveryZones.create — validate input, create row,
//   set createdBy from ctx.userId, return created row

// deliveryZones.update — find by id, update provided fields,
//   set updatedBy from ctx.userId, return updated row

// deliveryZones.disable — find by id, set disabledAt=now(), disabledBy=ctx.userId
```

### Step 4: PolygonEditor component
Create `PolygonEditor.tsx`:
```typescript
// - Load Google Maps JS API via @react-google-maps/api
// - If value is provided, render Polygon in editable mode
// - If no value, enable DrawingManager for polygon creation
// - On polygon complete or edit, convert to GeoJSON and call onChange
// - Default center: Miami (25.7617, -80.1918), zoom 10
```

### Step 5: UI page and dialog
```typescript
// DeliveryZonesPage: search + DataTable with columns: name, address, hasPolygon badge
// DeliveryZoneDialog: form with name, address inputs + PolygonEditor component
```

## Changelog

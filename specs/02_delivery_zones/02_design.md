# Delivery Zones — CRUD — Design

## Technical Decisions

**GeoJSON stored as plain JSON, not MySQL spatial**
The polygon data is stored in a Prisma `Json?` column rather than a MySQL `GEOMETRY` or `POLYGON` spatial type. This is because Prisma does not natively support MySQL spatial types, and the application does not need server-side spatial queries (e.g., point-in-polygon). All spatial operations (drawing, editing, displaying) happen client-side using the Google Maps JavaScript API. If server-side spatial queries become needed later, a raw SQL migration can add a computed spatial column.

**Google Maps Drawing Manager for polygon editing**
The UI uses the Google Maps `DrawingManager` API to allow administrators to draw polygons directly on the map. When editing an existing zone, the saved GeoJSON coordinates are rendered as a Google Maps `Polygon` object in editable mode. On save, the polygon coordinates are extracted from the Google Maps object and converted to GeoJSON format. This provides a familiar, visual experience for defining zone boundaries.

**GeoJSON validation at the handler level**
A custom Zod schema validates the polygon structure: it must be an object with `type: "Polygon"` and a `coordinates` array where each ring is an array of `[lng, lat]` pairs, and the first and last pair are identical. This catches malformed data before it reaches the database without requiring a GeoJSON library dependency.

**Schema migration for soft-disable**
The `DeliveryZone` Prisma model will be extended with `disabledAt DateTime?` and `disabledBy Int?` fields to support the standard soft-disable pattern used across the system.

## Interfaces

```typescript
// packages/server/src/modules/delivery-zones/delivery-zones.handlers.ts

import { RpcHandler } from '../../rpc/engine';

export interface DeliveryZoneSearchParams {
  search?: string;
}

export interface DeliveryZoneCreateParams {
  name: string;
  address: string;
  polygon?: GeoJsonPolygon | null;
}

export interface DeliveryZoneUpdateParams {
  id: number;
  name?: string;
  address?: string;
  polygon?: GeoJsonPolygon | null;
}

export interface DeliveryZoneDisableParams {
  id: number;
}

export interface GeoJsonPolygon {
  type: 'Polygon';
  coordinates: [number, number][][]; // [lng, lat] rings
}

export interface DeliveryZoneRow {
  id: number;
  name: string;
  address: string | null;
  polygon: GeoJsonPolygon | null;
  createdAt: string;
  updatedAt: string;
}

export const deliveryZonesSearch: RpcHandler<DeliveryZoneSearchParams, DeliveryZoneRow[]>;
export const deliveryZonesCreate: RpcHandler<DeliveryZoneCreateParams, DeliveryZoneRow>;
export const deliveryZonesUpdate: RpcHandler<DeliveryZoneUpdateParams, DeliveryZoneRow>;
export const deliveryZonesDisable: RpcHandler<DeliveryZoneDisableParams, { success: boolean }>;
```

```typescript
// packages/web/src/pages/delivery-zones/DeliveryZonesPage.tsx

import { FC } from 'react';

export const DeliveryZonesPage: FC;
```

```typescript
// packages/web/src/pages/delivery-zones/DeliveryZoneDialog.tsx

import { FC } from 'react';

export interface DeliveryZoneDialogProps {
  open: boolean;
  onClose: () => void;
  editId?: number | null;
}

export const DeliveryZoneDialog: FC<DeliveryZoneDialogProps>;
```

```typescript
// packages/web/src/components/maps/PolygonEditor.tsx

import { FC } from 'react';
import { GeoJsonPolygon } from '@finanzas/shared';

export interface PolygonEditorProps {
  value: GeoJsonPolygon | null;
  onChange: (polygon: GeoJsonPolygon | null) => void;
  center?: { lat: number; lng: number };
  zoom?: number;
}

export const PolygonEditor: FC<PolygonEditorProps>;
```

## File Structure

| File | Action | Description |
|------|--------|-------------|
| `packages/server/src/modules/delivery-zones/delivery-zones.handlers.ts` | create | RPC handlers for search, create, update, disable |
| `packages/server/src/modules/delivery-zones/delivery-zones.validation.ts` | create | Zod schemas with GeoJSON polygon validation |
| `packages/server/src/modules/delivery-zones/index.ts` | create | Module registration for RPC engine |
| `packages/web/src/pages/delivery-zones/DeliveryZonesPage.tsx` | create | List page with search, table, map preview |
| `packages/web/src/pages/delivery-zones/DeliveryZoneDialog.tsx` | create | Dialog form with name, address, and polygon editor |
| `packages/web/src/components/maps/PolygonEditor.tsx` | create | Google Maps polygon drawing/editing component |
| `packages/web/src/pages/delivery-zones/index.ts` | create | Route export |
| `packages/server/prisma/schema.prisma` | modify | Add `disabledAt`/`disabledBy` to `DeliveryZone` model |

## Discarded Alternatives

**MySQL spatial types with ST_Contains queries**
Using MySQL's native `POLYGON` and `ST_Contains()` for server-side point-in-polygon checks was considered. This was rejected because Prisma has no built-in support for spatial types (would require raw SQL for every spatial query), and the current use case only needs client-side polygon display and editing. Adding spatial columns can be done later as a raw migration if server-side geofencing is needed.

**Leaflet/OpenStreetMap instead of Google Maps**
Leaflet with OpenStreetMap tiles would avoid Google Maps API costs. Rejected because the legacy system already uses Google Maps for driver tracking, the team is familiar with the Google Maps JS API, and the business already has an active Google Maps Platform billing account.

**Mapbox GL JS**
Mapbox offers excellent polygon drawing tools via `@mapbox/mapbox-gl-draw`. Rejected for the same reason as Leaflet: the existing ecosystem is built around Google Maps, and introducing a new mapping provider would require a separate API key and billing relationship.

# Drivers — GPS Tracking & Route Management — Design

## Technical Decisions

**Drivers are a virtual entity, not a separate table**
There is no `biz_driver` table. Drivers are `sys_user` records whose associated `sys_user_group` has `role = 'driver'`. The `drivers.search` handler queries `sys_user` with a join filter on the group role. This avoids data duplication and keeps the user model as the single source of truth for authentication and identity.

**Append-only position log**
The `biz_driver_position` table is append-only by design. Each position update creates a new row rather than updating an existing one. This provides a complete GPS trail for historical analysis, audit, and potential replay of driver movements. No update or delete operations are exposed. The table is expected to grow significantly, so date-range filtering is mandatory on read queries.

**Date range limit of 7 days on getPositions**
To prevent runaway queries that scan millions of position records, `getPositions` enforces a maximum date range of 7 days. The handler validates that `to - from <= 7 days` before executing the query. For longer analysis periods, a future reporting module can aggregate positions.

**Route as a lightweight assignment record**
Routes are simple named assignments with a status field, not complex multi-stop itineraries. The `extraData` JSON column allows storing route-specific metadata (e.g., waypoints, notes) without schema changes. Route status transitions (`active` -> `completed` or `cancelled`) are validated but not enforced as a strict state machine in Phase 2.

**Google Maps markers for live positions**
The UI queries the latest position for each visible driver and renders Google Maps markers. Positions are refreshed on a polling interval (e.g., every 30 seconds) rather than WebSocket push, keeping the implementation simple for Phase 2. WebSocket-based real-time updates can be added later.

**Zone-based driver filtering**
Filtering drivers by `zoneId` requires joining through establishments: a driver's group is linked to establishments via `biz_establishment_in_user_group`, and each establishment has a `deliveryZoneId`. This is an indirect relationship, so the query uses a nested Prisma `where` with `some` on the relationship chain.

## Interfaces

```typescript
// packages/server/src/modules/drivers/drivers.handlers.ts

import { RpcHandler } from '../../rpc/engine';

export interface DriverSearchParams {
  search?: string;
  zoneId?: number;
}

export interface DriverGetByIdParams {
  id: number;
}

export interface DriverUpdatePositionParams {
  userId: number;
  lat: number;
  lon: number;
}

export interface DriverGetPositionsParams {
  userId: number;
  from: string; // ISO 8601 datetime
  to: string;   // ISO 8601 datetime
}

export interface DriverAssignRouteParams {
  userId: number;
  name: string;
}

export interface DriverGetRoutesParams {
  userId: number;
}

export interface DriverRow {
  id: number;
  userName: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  email: string | null;
  groupId: number;
  group?: { id: number; name: string; role: string };
  lastPosition?: { latitude: number; longitude: number; createdAt: string } | null;
}

export interface PositionRecord {
  id: number;
  userId: number;
  latitude: number;
  longitude: number;
  createdAt: string;
}

export interface RouteRecord {
  id: number;
  userId: number;
  name: string;
  status: string;
  extraData: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

export const driversSearch: RpcHandler<DriverSearchParams, DriverRow[]>;
export const driversGetById: RpcHandler<DriverGetByIdParams, DriverRow>;
export const driversUpdatePosition: RpcHandler<DriverUpdatePositionParams, PositionRecord>;
export const driversGetPositions: RpcHandler<DriverGetPositionsParams, PositionRecord[]>;
export const driversAssignRoute: RpcHandler<DriverAssignRouteParams, RouteRecord>;
export const driversGetRoutes: RpcHandler<DriverGetRoutesParams, RouteRecord[]>;
```

```typescript
// packages/web/src/pages/drivers/DriversPage.tsx

import { FC } from 'react';

export const DriversPage: FC;
```

```typescript
// packages/web/src/pages/drivers/DriverMapView.tsx

import { FC } from 'react';

export interface DriverMapViewProps {
  drivers: DriverRow[];
  onDriverClick?: (driverId: number) => void;
}

export const DriverMapView: FC<DriverMapViewProps>;
```

```typescript
// packages/web/src/pages/drivers/DriverDetailPanel.tsx

import { FC } from 'react';

export interface DriverDetailPanelProps {
  driverId: number;
  onClose: () => void;
}

export const DriverDetailPanel: FC<DriverDetailPanelProps>;
```

## File Structure

| File | Action | Description |
|------|--------|-------------|
| `packages/server/src/modules/drivers/drivers.handlers.ts` | create | RPC handlers for search, getById, updatePosition, getPositions, assignRoute, getRoutes |
| `packages/server/src/modules/drivers/drivers.validation.ts` | create | Zod schemas with coordinate and date range validation |
| `packages/server/src/modules/drivers/index.ts` | create | Module registration for RPC engine |
| `packages/web/src/pages/drivers/DriversPage.tsx` | create | Split view: driver list + map |
| `packages/web/src/pages/drivers/DriverMapView.tsx` | create | Google Maps with driver position markers |
| `packages/web/src/pages/drivers/DriverDetailPanel.tsx` | create | Side panel with driver info, position history, routes |
| `packages/web/src/pages/drivers/index.ts` | create | Route export |
| `packages/server/prisma/schema.prisma` | modify | Add `DriverPosition` and `DriverRoute` models if not present |

## Discarded Alternatives

**Separate biz_driver table**
Creating a dedicated `biz_driver` table with driver-specific fields (vehicle type, license, etc.) was considered. Rejected for Phase 2 because the current requirements only need GPS tracking and route assignment, both of which reference `userId` directly. A driver profile table can be added later if driver-specific metadata is needed.

**WebSocket-based real-time position streaming**
Pushing position updates via WebSocket to all admin clients was considered for true real-time tracking. Rejected for Phase 2 because the polling approach (30-second interval) is simpler, sufficient for the current use case, and avoids the complexity of managing WebSocket subscriptions and broadcasting. The WebSocket transport already exists from the RPC engine and can be leveraged later.

**PostGIS spatial queries for zone filtering**
Using PostGIS (or MySQL spatial) point-in-polygon queries to determine which zone a driver is currently in based on their GPS position was considered. Rejected because the zone assignment is indirect (through establishments), not based on real-time GPS position. Spatial queries can be added later for geofencing alerts.

**Position batching and compression**
Batching multiple position updates into a single RPC call and compressing the data was considered for mobile bandwidth optimization. Rejected for Phase 2 in favor of simple per-position updates. Mobile clients can implement client-side batching if needed, sending accumulated positions in sequence.

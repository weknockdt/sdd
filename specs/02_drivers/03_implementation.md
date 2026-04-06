# Drivers — GPS Tracking & Route Management — Implementation

## Status
`pending`

## Modified Files

| File | Status | Notes |
|------|--------|-------|
| `packages/server/src/modules/drivers/drivers.handlers.ts` | pending | RPC handlers for all driver operations |
| `packages/server/src/modules/drivers/drivers.validation.ts` | pending | Zod schemas with coordinate and date range validation |
| `packages/server/src/modules/drivers/index.ts` | pending | Module registration |
| `packages/web/src/pages/drivers/DriversPage.tsx` | pending | Split view: driver list + map |
| `packages/web/src/pages/drivers/DriverMapView.tsx` | pending | Google Maps with driver markers |
| `packages/web/src/pages/drivers/DriverDetailPanel.tsx` | pending | Driver info, position history, routes |
| `packages/web/src/pages/drivers/index.ts` | pending | Route export |
| `packages/server/prisma/schema.prisma` | pending | Add DriverPosition and DriverRoute models |

## Implementation Notes

### Step 1: Schema models
Add to `schema.prisma` if not present:
```prisma
model DriverPosition {
  id        Int      @id @default(autoincrement())
  userId    Int      @map("user_id")
  latitude  Float
  longitude Float
  createdAt DateTime @default(now()) @map("created_at")

  user User @relation(fields: [userId], references: [id])

  @@map("biz_driver_position")
  @@index([userId, createdAt])
}

model DriverRoute {
  id        Int       @id @default(autoincrement())
  userId    Int       @map("user_id")
  name      String    @db.VarChar(200)
  status    String    @default("active") @db.VarChar(50)
  extraData Json?     @map("extra_data")
  createdBy Int?      @map("created_by")
  createdAt DateTime  @default(now()) @map("created_at")
  updatedBy Int?      @map("updated_by")
  updatedAt DateTime  @updatedAt @map("updated_at")
  disabledBy Int?     @map("disabled_by")
  disabledAt DateTime? @map("disabled_at")

  user User @relation(fields: [userId], references: [id])

  @@map("biz_driver_route")
  @@index([userId])
}
```

### Step 2: Validation schemas
Create `drivers.validation.ts`:
```typescript
import { z } from 'zod';

export const searchSchema = z.object({
  search: z.string().optional(),
  zoneId: z.number().int().positive().optional(),
});

export const getByIdSchema = z.object({
  id: z.number().int().positive(),
});

export const updatePositionSchema = z.object({
  userId: z.number().int().positive(),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
});

export const getPositionsSchema = z.object({
  userId: z.number().int().positive(),
  from: z.string().datetime(),
  to: z.string().datetime(),
}).refine(data => {
  const fromDate = new Date(data.from);
  const toDate = new Date(data.to);
  const diffMs = toDate.getTime() - fromDate.getTime();
  const maxMs = 7 * 24 * 60 * 60 * 1000; // 7 days
  return diffMs > 0 && diffMs <= maxMs;
}, { message: 'Date range must be between 0 and 7 days (to must be after from)' });

export const assignRouteSchema = z.object({
  userId: z.number().int().positive(),
  name: z.string().min(1).max(200),
});

export const getRoutesSchema = z.object({
  userId: z.number().int().positive(),
});
```

### Step 3: Handlers
Create `drivers.handlers.ts`:
```typescript
// drivers.search:
//   - Query sys_user where group.role = 'driver' AND disabledAt is null
//   - If search provided, filter by person.firstName OR person.lastName contains (insensitive)
//   - If zoneId provided, filter by group.establishmentLinks.establishment.deliveryZoneId = zoneId
//   - For each driver, include latest position via subquery (orderBy createdAt desc, take 1)
//   - Include person fields (firstName, lastName, phone, email) and group
//   - Return DriverRow[]

// drivers.getById:
//   - Find sys_user by id where group.role = 'driver'
//   - Include person, group, latest position
//   - Throw not-found if missing or not a driver

// drivers.updatePosition:
//   - Validate user exists and is a driver
//   - Authorization: ctx.userId must equal userId OR ctx.role must be admin
//   - Create new biz_driver_position record
//   - Return created position record

// drivers.getPositions:
//   - Validate user exists and is a driver
//   - Authorization: ctx.userId must equal userId OR ctx.role must be admin
//   - Query biz_driver_position where userId AND createdAt between from and to
//   - Order by createdAt ASC
//   - Return PositionRecord[]

// drivers.assignRoute:
//   - Validate user exists and is a driver
//   - Admin only
//   - Create biz_driver_route with status='active', set createdBy from ctx.userId
//   - Return created route record

// drivers.getRoutes:
//   - Validate user exists and is a driver
//   - Authorization: ctx.userId must equal userId OR ctx.role must be admin
//   - Query biz_driver_route where userId, order by createdAt DESC
//   - Return RouteRecord[]
```

### Step 4: Module registration
Create `index.ts`:
```typescript
export const driversModule = {
  'drivers.search': driversSearch,
  'drivers.getById': driversGetById,
  'drivers.updatePosition': driversUpdatePosition,
  'drivers.getPositions': driversGetPositions,
  'drivers.assignRoute': driversAssignRoute,
  'drivers.getRoutes': driversGetRoutes,
};
```

### Step 5: UI - DriversPage
Create `DriversPage.tsx`:
```typescript
// Split layout: left panel (driver list), right area (map)
// Left panel:
//   - Search input for driver name
//   - Zone filter dropdown (from deliveryZones.search)
//   - Scrollable driver list showing: name, group, last position time
//   - Click a driver to select and show detail panel
// Right area:
//   - DriverMapView component showing all driver positions as markers
//   - On marker click, open DriverDetailPanel
```

### Step 6: UI - DriverMapView
Create `DriverMapView.tsx`:
```typescript
// - Google Maps component via @react-google-maps/api
// - Render a Marker for each driver with a valid lastPosition
// - Marker icon: custom pin with driver initial or default driver icon
// - InfoWindow on hover/click: driver name, last update time
// - Default center: Miami (25.7617, -80.1918), zoom 10
// - Auto-fit bounds to include all visible driver markers
// - Polling: re-fetch driver positions every 30 seconds via setInterval + useRpc refetch
```

### Step 7: UI - DriverDetailPanel
Create `DriverDetailPanel.tsx`:
```typescript
// Side panel that opens when a driver is selected:
// - Driver info: name, phone, email, group
// - Current position: lat/lon, last updated timestamp
// - Position history: date range picker (max 7 days), call drivers.getPositions
//   - Render polyline on map connecting position points chronologically
// - Routes: list of assigned routes with name, status, created date
//   - Assign route button (admin only): input for route name, calls drivers.assignRoute
```

## Changelog

# Real-Time GPS Driver Tracking -- Implementation

## Status
`pending`

## Modified Files

| File | Status | Notes |
|------|--------|-------|
| `packages/server/src/realtime/gps-manager.ts` | pending | GpsManager with Redis sorted set, Pub/Sub, and DB flush |
| `packages/server/src/realtime/gps.handlers.ts` | pending | RPC handlers for GPS operations |
| `packages/server/src/realtime/index.ts` | pending | Add GPS exports |
| `packages/server/src/index.ts` | pending | Wire GpsManager, flush interval, register GPS handlers |
| `packages/shared/src/validation/gps.ts` | pending | Zod schemas for GPS params |
| `packages/client/src/hooks/use-driver-positions.ts` | pending | useDriverPositions hook |
| `packages/client/src/pages/delivery-map/DeliveryMapPage.tsx` | pending | Google Maps page with live markers |
| `packages/client/src/pages/delivery-map/DriverMarker.tsx` | pending | Driver marker with info popup |
| `packages/client/src/pages/delivery-map/RoutePolyline.tsx` | pending | Route polyline component |
| `packages/client/src/pages/delivery-map/index.ts` | pending | Barrel file |
| `packages/client/src/components/layout/Sidebar.tsx` | pending | Add Delivery Map nav entry |

## Implementation Notes

### Step 1: Validation schemas
Create `packages/shared/src/validation/gps.ts`:
```typescript
import { z } from 'zod';

export const updatePositionSchema = z.object({
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
});

export const getLivePositionsSchema = z.object({
  zoneId: z.number().int().positive().optional(),
});

export const subscribeGpsSchema = z.object({
  zoneId: z.number().int().positive().optional(),
});
```

### Step 2: GpsManager
Create `packages/server/src/realtime/gps-manager.ts`:
- Dependencies: Redis client (main + subscriber), Prisma client, SubscriptionManager
- `updatePosition(userId, lat, lon, deliveryZoneId)`:
  1. Build member JSON: `JSON.stringify({ userId, lat, lon })`
  2. `redis.zadd('driver_positions', Date.now(), member)` -- overwrites previous entry for same userId
  3. Also store zone mapping: `redis.hset('driver_zones', userId.toString(), deliveryZoneId.toString())`
  4. Publish to channel: `subscriptionManager.publish('gps:' + deliveryZoneId, { userId, lat, lon, timestamp: Date.now() })`
- `getLivePositions(zoneId?)`:
  1. `redis.zrangebyscore('driver_positions', Date.now() - 600000, '+inf')` -- last 10 minutes
  2. Parse each member JSON into DriverPosition objects
  3. If zoneId provided: `redis.hgetall('driver_zones')` and filter positions by matching zone
  4. Enrich with driver names from a cached lookup (Redis hash `driver_names` or quick DB query)
  5. Return filtered positions array
- `flushToDatabase()`:
  1. `redis.zrangebyscore('driver_positions', '-inf', '+inf')` -- get all positions
  2. If empty, return 0
  3. Build batch INSERT: `INSERT INTO biz_driver_position (user_id, latitude, longitude, created_at) VALUES ($1, $2, $3, $4), ...`
  4. Execute via `prisma.$executeRawUnsafe(query, ...params)`
  5. Return count of flushed positions
- `startFlushInterval()`: `this.flushTimer = setInterval(() => this.flushToDatabase().catch(log), 60_000)`
- `stopFlushInterval()`: `clearInterval(this.flushTimer)`, await final `flushToDatabase()`

### Step 3: GPS RPC handlers
Create `packages/server/src/realtime/gps.handlers.ts`:
- `updatePositionHandler`:
  1. Validate params with `updatePositionSchema`
  2. Require driver or admin role from context
  3. Resolve driver's deliveryZoneId: query user's establishment -> delivery zone mapping (cache in Redis)
  4. Call `gpsManager.updatePosition(ctx.userId, params.lat, params.lon, deliveryZoneId)`
  5. Return `{ recorded: true }`
- `getLivePositionsHandler`:
  1. Validate params with `getLivePositionsSchema`
  2. Require admin role
  3. Call `gpsManager.getLivePositions(params.zoneId)`
  4. Return positions array
- `subscribeGpsHandler`:
  1. Verify WebSocket transport
  2. Require admin role
  3. Validate params with `subscribeGpsSchema`
  4. If zoneId: subscribe to `gps:{zoneId}`
  5. If no zoneId: query all zone IDs, subscribe to all `gps:*` channels
  6. Return `{ subscribed: true }`
- `unsubscribeGpsHandler`: Mirror logic, unsubscribe from channels

### Step 4: Register handlers
In `packages/server/src/index.ts`:
```typescript
import { createGpsManager } from './realtime/gps-manager';
import { updatePositionHandler, getLivePositionsHandler, subscribeGpsHandler, unsubscribeGpsHandler } from './realtime/gps.handlers';

const gpsManager = createGpsManager();
gpsManager.startFlushInterval();

// Register under existing drivers namespace
engine.registerModule('drivers', {
  ...existingDriverHandlers,
  updatePosition: updatePositionHandler,
  getLivePositions: getLivePositionsHandler,
});

// Add to subscribe/unsubscribe modules
engine.registerModule('subscribe', {
  ...existingSubscribeHandlers,
  gps: subscribeGpsHandler,
});
engine.registerModule('unsubscribe', {
  ...existingUnsubscribeHandlers,
  gps: unsubscribeGpsHandler,
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  await gpsManager.stopFlushInterval();
});
```

### Step 5: useDriverPositions hook
Create `packages/client/src/hooks/use-driver-positions.ts`:
- On mount: call `drivers.getLivePositions({ zoneId })` via RPC to fetch initial positions
- Subscribe to `gps` channel via `subscribe.gps({ zoneId })`
- Listen for `notify.gps` notifications
- On each notification: update the position for the matching userId in state (upsert into positions map)
- When zoneId changes: unsubscribe from old channel, subscribe to new, re-fetch initial positions
- On unmount: unsubscribe from GPS channel
- Return `{ positions, isConnected, isLoading, error }`

### Step 6: DeliveryMapPage
Create `packages/client/src/pages/delivery-map/DeliveryMapPage.tsx`:
- Load Google Maps via `@react-google-maps/api` or `@vis.gl/react-google-maps`
- Delivery zone dropdown at the top, fetched from `deliveryZones.search`
- Call `useDriverPositions(selectedZoneId)` for live positions
- Render a `GoogleMap` component with center/zoom that fits all markers
- For each position, render a `DriverMarker` component
- Auto-fit bounds when positions array changes or zone filter changes

### Step 7: DriverMarker component
Create `packages/client/src/pages/delivery-map/DriverMarker.tsx`:
- Renders a `google.maps.Marker` (or AdvancedMarkerElement) at the driver's position
- Label shows driver name
- On position update: animate smoothly using `requestAnimationFrame` interpolation over 1 second
- On click: open an InfoWindow with driver name, current route name (if active), and last order summary
- Last order and route data fetched lazily on marker click via `drivers.getById`

### Step 8: RoutePolyline component (optional)
Create `packages/client/src/pages/delivery-map/RoutePolyline.tsx`:
- If a driver has an active route with origin/destination coordinates in `extraData`, render a `google.maps.Polyline`
- Polyline connects origin -> current position -> destination
- Styled with dashed line and semi-transparent color

### Step 9: Add navigation
Modify `packages/client/src/components/layout/Sidebar.tsx`:
- Add "Delivery Map" link under the admin section
- Icon: map pin or location icon
- Route: `/delivery-map`

### Step 10: Validate
- Start server, open DeliveryMapPage
- Simulate position updates via WebSocket (or a test script calling `drivers.updatePosition` repeatedly)
- Verify markers appear and move smoothly on the map
- Verify zone filter correctly scopes the displayed markers
- Verify 60-second flush writes positions to the database
- Check that stale positions (>10 min) are excluded from getLivePositions

## Changelog

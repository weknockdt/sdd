# Real-Time GPS Driver Tracking -- Design

## Technical Decisions

**Redis sorted set for live position storage**
Driver positions are stored in a Redis sorted set (`driver_positions`) where the score is the Unix timestamp in milliseconds and the member is a JSON string containing `userId`, `lat`, and `lon`. Using the userId as part of a composite key pattern (`pos:{userId}`) in a hash would also work, but a sorted set allows efficient time-range queries to identify stale entries and clean them up. Each `updatePosition` call uses `ZADD` which overwrites the previous entry for the same member (same userId JSON), keeping only the latest position per driver. The `getLivePositions` query uses `ZRANGEBYSCORE` with a minimum score of `now - 600000` (10 minutes) to exclude stale positions.

**Periodic database flush via setInterval**
A background `setInterval` task runs every 60 seconds, reads all current positions from the Redis sorted set, and performs a batch insert into the `biz_driver_position` table using `prisma.$executeRawUnsafe` with a multi-row INSERT. This decouples the high-frequency position updates from database write pressure. The alternative of writing every position update directly to the database was rejected because at 200 drivers updating every 10 seconds, that would be 20 writes/second sustained, creating unnecessary load. The 60-second batch consolidates this into a single write containing up to 200 rows.

**Reuse SubscriptionManager from realtime_orders**
The GPS channel subscription reuses the same `SubscriptionManager` infrastructure built for order events. GPS channels follow the pattern `gps:{deliveryZoneId}` and are managed identically: the manager tracks which WebSocket clients subscribe to which GPS channels, subscribes/unsubscribes from Redis as needed, and fans out messages to local clients. This avoids duplicating the Pub/Sub management logic and ensures consistent behavior across all real-time features.

**Smooth marker animation via client-side interpolation**
Rather than snapping markers to new positions on each update (which causes jarring jumps every ~10 seconds), the client interpolates marker positions using `google.maps.Marker.setPosition()` with requestAnimationFrame. When a new position arrives, the marker smoothly animates from its current position to the new one over approximately 1 second. This provides a visually fluid experience even with the relatively low update frequency.

**Zone-based Pub/Sub channels**
Position updates are published to `gps:{deliveryZoneId}` channels rather than a single global GPS channel. This allows admin clients to subscribe only to the zone they are viewing, reducing unnecessary network traffic when the system has many delivery zones. The driver's delivery zone is resolved from their assigned establishment's zone at the time of the position update.

## Interfaces

```typescript
// packages/server/src/realtime/gps-manager.ts

export interface DriverPosition {
  userId: number;
  lat: number;
  lon: number;
  timestamp: number;
  driverName?: string;
  deliveryZoneId?: number;
}

export interface GpsManager {
  /**
   * Store a driver position in Redis and publish to the GPS channel.
   * Called by drivers.updatePosition handler.
   */
  updatePosition(userId: number, lat: number, lon: number, deliveryZoneId: number): Promise<void>;

  /**
   * Get all live positions from Redis, optionally filtered by zone.
   * Excludes positions older than 10 minutes.
   */
  getLivePositions(zoneId?: number): Promise<DriverPosition[]>;

  /**
   * Flush current Redis positions to the database.
   * Called by the 60-second interval task.
   */
  flushToDatabase(): Promise<number>;

  /**
   * Start the periodic flush interval.
   */
  startFlushInterval(): void;

  /**
   * Stop the periodic flush interval and perform a final flush.
   */
  stopFlushInterval(): Promise<void>;
}

export function createGpsManager(): GpsManager;
```

```typescript
// packages/server/src/realtime/gps.handlers.ts

import { RpcHandler } from '../rpc/engine';

/**
 * drivers.updatePosition handler (WebSocket preferred, HTTP allowed).
 * Params: { lat: number, lon: number }
 * Requires: driver or admin role.
 */
export const updatePositionHandler: RpcHandler;

/**
 * drivers.getLivePositions handler.
 * Params: { zoneId?: number }
 * Requires: admin role.
 */
export const getLivePositionsHandler: RpcHandler;

/**
 * subscribe.gps handler (WebSocket only).
 * Params: { zoneId?: number }
 * Requires: admin role.
 */
export const subscribeGpsHandler: RpcHandler;

/**
 * unsubscribe.gps handler (WebSocket only).
 * Params: { zoneId?: number }
 */
export const unsubscribeGpsHandler: RpcHandler;
```

```typescript
// packages/client/src/hooks/use-driver-positions.ts

import { DriverPosition } from './types';

export interface UseDriverPositionsReturn {
  /** Current positions of all drivers in the zone */
  positions: DriverPosition[];
  /** Whether the WebSocket subscription is active */
  isConnected: boolean;
  /** Loading state for initial fetch */
  isLoading: boolean;
  /** Error from initial fetch or subscription */
  error: string | null;
}

/**
 * Subscribes to live GPS updates for drivers in a delivery zone.
 * Fetches initial positions via drivers.getLivePositions, then
 * receives incremental updates via WebSocket subscription.
 */
export function useDriverPositions(zoneId?: number): UseDriverPositionsReturn;
```

```typescript
// packages/client/src/pages/delivery-map/DeliveryMapPage.tsx

/**
 * Full-page Google Maps view with live driver markers.
 * Features:
 * - Delivery zone dropdown filter
 * - Driver markers with name labels
 * - Click marker for driver info popup (name, route, last order)
 * - Optional route polyline for active deliveries
 * - Auto-center/zoom to fit visible markers
 * - Smooth marker animation between position updates
 */
export function DeliveryMapPage(): JSX.Element;
```

## File Structure

| File | Action | Description |
|------|--------|-------------|
| `packages/server/src/realtime/gps-manager.ts` | create | GpsManager: Redis sorted set storage, Pub/Sub publishing, database flush |
| `packages/server/src/realtime/gps.handlers.ts` | create | RPC handlers for updatePosition, getLivePositions, subscribe.gps, unsubscribe.gps |
| `packages/server/src/realtime/index.ts` | modify | Re-export GpsManager and GPS handlers |
| `packages/server/src/index.ts` | modify | Create GpsManager, start flush interval, register GPS-related RPC methods, wire shutdown |
| `packages/shared/src/validation/gps.ts` | create | Zod schemas for position update and GPS subscription params |
| `packages/client/src/hooks/use-driver-positions.ts` | create | useDriverPositions hook with WS subscription and initial fetch |
| `packages/client/src/pages/delivery-map/DeliveryMapPage.tsx` | create | Google Maps page with live driver markers and zone filter |
| `packages/client/src/pages/delivery-map/DriverMarker.tsx` | create | Individual driver marker component with info popup |
| `packages/client/src/pages/delivery-map/RoutePolyline.tsx` | create | Optional route polyline component |
| `packages/client/src/pages/delivery-map/index.ts` | create | Barrel file for delivery map page |
| `packages/client/src/components/layout/Sidebar.tsx` | modify | Add "Delivery Map" navigation entry (admin only) |

## Discarded Alternatives

**WebSocket binary protocol for position updates**
Encoding position updates as binary messages (e.g., Protocol Buffers or MessagePack) would reduce bandwidth per update. However, the JSON payload per position is only ~80 bytes, and with 200 drivers updating every 10 seconds that is ~1.6 KB/s total throughput -- negligible for modern networks. Binary encoding would add serialization complexity and break the uniform JSON-RPC protocol without meaningful performance benefit.

**Redis GEO commands (GEOADD/GEOSEARCH)**
Redis provides native geospatial indexing that could replace the sorted set approach. However, GEO commands are optimized for proximity queries ("find all drivers within 5km of a point") which is not the primary use case here. The requirement is to retrieve all live positions, optionally filtered by zone, which is more naturally served by a sorted set with time-based scoring. GEO commands also do not support time-based expiry natively.

**Direct database writes per position update**
Writing each position update directly to PostgreSQL was rejected due to write volume: 200 drivers at 10-second intervals produces 1,200 inserts/minute. While PostgreSQL can handle this, it creates unnecessary sustained write pressure, increases WAL generation, and is wasteful since the primary consumer of live positions is the Redis cache anyway. The 60-second batch flush reduces this to ~3 inserts/minute (one multi-row INSERT every 60 seconds).

**Socket.IO rooms for zone-based broadcasting**
Socket.IO rooms would provide a natural abstraction for zone-based broadcasting. However, the project uses raw `ws` for WebSocket transport (decision made in `00_api_transport`), and adding Socket.IO solely for GPS would introduce a second WebSocket framework. The existing SubscriptionManager with Redis Pub/Sub channels provides equivalent functionality.

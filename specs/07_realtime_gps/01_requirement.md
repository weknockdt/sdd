# Real-Time GPS Driver Tracking

## Status
- [ ] Requirement (this document)
- [ ] Design
- [ ] Implementation
- [ ] Tests

## Description

The real-time GPS driver tracking module provides live visibility of driver positions on an interactive map. Driver mobile clients send GPS coordinates at approximately 10-second intervals over WebSocket. The server stores these positions in Redis for immediate retrieval and periodically flushes them to the database for historical records. Position updates are broadcast via Redis Pub/Sub to admin clients viewing the delivery map, where driver markers move in real-time. The UI displays a Google Maps view with live driver markers, driver info popups, optional route polylines, and delivery zone filtering.

## Acceptance Criteria

- [ ] RPC method `drivers.updatePosition({ lat, lon })` accepts latitude and longitude via WebSocket and stores the position in Redis
- [ ] `drivers.updatePosition` requires driver or admin role; other roles receive `RpcError.forbidden`
- [ ] Positions are stored in Redis sorted set `driver_positions` with score = Unix timestamp (milliseconds) and member = JSON `{ userId, lat, lon }`
- [ ] A background task flushes positions from Redis to the `biz_driver_position` database table every 60 seconds via batch insert
- [ ] Each position update publishes to Redis channel `gps:{deliveryZoneId}` where `deliveryZoneId` is derived from the driver's assigned zone
- [ ] RPC method `drivers.getLivePositions(zoneId?)` returns all current driver positions from Redis; optional `zoneId` filters by delivery zone
- [ ] `drivers.getLivePositions` requires admin role
- [ ] The DeliveryMapPage displays a Google Maps view with markers for each driver with a live position
- [ ] Driver markers update in real-time as new position events arrive via WebSocket
- [ ] Clicking a driver marker displays a popup with driver name, current route name, and last order information
- [ ] The DeliveryMapPage provides a delivery zone dropdown filter that scopes the map and subscriptions to a single zone
- [ ] Optional route polyline: when a driver has an active route with origin/destination coordinates, a polyline is drawn on the map
- [ ] The `useDriverPositions(zoneId?)` hook subscribes to the GPS channel via WebSocket and provides live position data to the map component
- [ ] Marker positions animate smoothly between updates (interpolation over the ~10s interval) rather than jumping
- [ ] The map auto-centers and auto-zooms to fit all visible driver markers when the zone filter changes

## Constraints

- Position updates are high frequency (~every 10 seconds per driver); the WebSocket handler must process them without blocking other RPC calls
- Redis sorted set `driver_positions` uses `userId` as the unique member key (latest position overwrites previous for same driver)
- Latitude must be between -90 and 90; longitude must be between -180 and 180
- The 60-second database flush must use a batch insert (single query for all accumulated positions) to minimize database load
- Redis sorted set entries older than 10 minutes are considered stale and excluded from `getLivePositions` results
- Google Maps JavaScript API key must be configured as `VITE_GOOGLE_MAPS_API_KEY` environment variable
- The map must handle up to 200 simultaneous driver markers without performance degradation
- Position data in the GPS Pub/Sub channel must be minimal: `{ userId, lat, lon, timestamp }` to reduce bandwidth

## Dependencies

- `specs/02_drivers/` -- Driver model, user-driver association, route management, biz_driver_position table
- `specs/07_realtime_orders/` -- SubscriptionManager and WebSocket notification infrastructure (reused for GPS channels)
- `specs/02_delivery_zones/` -- Delivery zone model for filtering positions by zone
- `specs/00_redis/` -- Redis client for sorted set operations and Pub/Sub
- `specs/00_api_transport/` -- WebSocket transport for high-frequency position updates
- `specs/01_auth_middleware/` -- JWT role extraction for driver/admin authorization
- `specs/00_rpc_engine/` -- RPC method registration

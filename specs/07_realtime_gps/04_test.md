# Real-Time GPS Driver Tracking -- Tests

## Test Cases

### Case 1: Update position stores in Redis sorted set
- **Input:** Authenticated driver (userId=10) sends `drivers.updatePosition({ lat: 25.7617, lon: -80.1918 })`
- **Expected:** Redis sorted set `driver_positions` contains entry with member `{"userId":10,"lat":25.7617,"lon":-80.1918}` and score approximately equal to current timestamp.
- **Type:** integration

### Case 2: Update position overwrites previous entry for same driver
- **Input:** Driver (userId=10) sends two position updates: first `{ lat: 25.76, lon: -80.19 }`, then `{ lat: 25.77, lon: -80.20 }`
- **Expected:** Redis sorted set contains only one entry for userId 10 with the latest coordinates (25.77, -80.20).
- **Type:** integration

### Case 3: Update position publishes to GPS channel
- **Input:** Driver (userId=10, deliveryZoneId=3) sends `drivers.updatePosition({ lat: 25.76, lon: -80.19 })`. Admin client is subscribed to `gps:3`.
- **Expected:** Admin client receives notification `{ jsonrpc: "2.0", method: "notify.gps", params: { userId: 10, lat: 25.76, lon: -80.19, timestamp: <number> } }`.
- **Type:** integration

### Case 4: Update position rejects invalid latitude
- **Input:** `drivers.updatePosition({ lat: 91, lon: -80.19 })`
- **Expected:** Returns `RpcError` with code -32602 (invalidParams), message indicates latitude must be between -90 and 90.
- **Type:** unit

### Case 5: Update position rejects invalid longitude
- **Input:** `drivers.updatePosition({ lat: 25.76, lon: -181 })`
- **Expected:** Returns `RpcError` with code -32602 (invalidParams), message indicates longitude must be between -180 and 180.
- **Type:** unit

### Case 6: Update position requires driver or admin role
- **Input:** Authenticated restaurant-role user sends `drivers.updatePosition({ lat: 25.76, lon: -80.19 })`
- **Expected:** Returns `RpcError.forbidden`.
- **Type:** unit

### Case 7: Get live positions returns current positions from Redis
- **Input:** Three drivers have updated positions within the last 5 minutes. Admin calls `drivers.getLivePositions({})`.
- **Expected:** Returns array of 3 DriverPosition objects with userId, lat, lon, and timestamp fields.
- **Type:** integration

### Case 8: Get live positions excludes stale entries
- **Input:** Driver A updated 2 minutes ago, Driver B updated 15 minutes ago. Admin calls `drivers.getLivePositions({})`.
- **Expected:** Returns only Driver A's position. Driver B's entry (older than 10 minutes) is excluded.
- **Type:** integration

### Case 9: Get live positions filtered by zone
- **Input:** Driver A is in zone 3, Driver B is in zone 5. Admin calls `drivers.getLivePositions({ zoneId: 3 })`.
- **Expected:** Returns only Driver A's position.
- **Type:** integration

### Case 10: Get live positions requires admin role
- **Input:** Authenticated driver-role user calls `drivers.getLivePositions({})`
- **Expected:** Returns `RpcError.forbidden`.
- **Type:** unit

### Case 11: Database flush writes positions in batch
- **Input:** 5 drivers have positions in Redis sorted set. The 60-second flush interval fires.
- **Expected:** A single batch INSERT writes 5 rows to `biz_driver_position` table. Each row has the correct userId, latitude, longitude, and createdAt timestamp. Returns count of 5.
- **Type:** integration

### Case 12: Database flush handles empty sorted set
- **Input:** No positions in Redis sorted set. Flush interval fires.
- **Expected:** No database query is executed. Returns count of 0.
- **Type:** unit

### Case 13: Subscribe to GPS channel as admin
- **Input:** Admin sends `subscribe.gps({ zoneId: 3 })` via WebSocket.
- **Expected:** Returns `{ subscribed: true }`. Client receives subsequent GPS events for zone 3.
- **Type:** integration

### Case 14: Subscribe to GPS channel without zoneId (all zones)
- **Input:** Admin sends `subscribe.gps({})` via WebSocket.
- **Expected:** Returns `{ subscribed: true }`. Client receives GPS events for all delivery zones.
- **Type:** integration

### Case 15: Subscribe to GPS rejects non-admin
- **Input:** Restaurant-role user sends `subscribe.gps({ zoneId: 3 })` via WebSocket.
- **Expected:** Returns `RpcError.forbidden`.
- **Type:** unit

### Case 16: Unsubscribe stops GPS event delivery
- **Input:** Admin subscribed to `gps:3` sends `unsubscribe.gps({ zoneId: 3 })`. A driver in zone 3 updates position.
- **Expected:** Admin does not receive the GPS notification after unsubscribing.
- **Type:** integration

### Case 17: DeliveryMapPage displays driver markers
- **Input:** Navigate to DeliveryMapPage. Two drivers have live positions.
- **Expected:** Google Maps loads with two markers at the correct coordinates. Each marker shows the driver's name label.
- **Type:** e2e

### Case 18: Markers update in real-time
- **Input:** DeliveryMapPage is open. A driver's position update event arrives.
- **Expected:** The corresponding marker animates smoothly to the new position over approximately 1 second.
- **Type:** e2e

### Case 19: Marker click shows driver info popup
- **Input:** Click on a driver marker on the DeliveryMapPage.
- **Expected:** An InfoWindow opens showing the driver's name, current active route name (or "No active route"), and last order summary.
- **Type:** e2e

### Case 20: Zone filter scopes markers and subscription
- **Input:** Select "Zone 3" from the delivery zone dropdown on DeliveryMapPage. Drivers exist in zones 3 and 5.
- **Expected:** Only zone 3 driver markers are displayed. The WebSocket subscription switches to `gps:3`. Map auto-zooms to fit zone 3 markers.
- **Type:** e2e

### Case 21: Cross-instance GPS event delivery
- **Input:** Server A has an admin subscribed to `gps:3`. Driver sends position update to Server B. Server B publishes to Redis channel `gps:3`.
- **Expected:** Server A receives the Redis message and delivers it to the admin client.
- **Type:** integration

### Case 22: Concurrent position updates from multiple drivers
- **Input:** 50 drivers simultaneously send position updates.
- **Expected:** All 50 positions are stored in Redis. All subscribed clients receive all 50 notifications. No updates are lost or corrupted.
- **Type:** integration

## Edge Cases

- Driver updates position but has no assigned establishment/zone: position is stored in Redis but not published to any GPS channel; logged as warning
- Redis sorted set grows very large (thousands of stale entries): the flush task should also clean up entries older than 24 hours with `ZREMRANGEBYSCORE`
- Database flush fails (connection error): positions remain in Redis and are retried on the next flush cycle; error is logged
- Two drivers share the same position (same lat/lon): both markers should be visible (slight offset or stacking indicator)
- Google Maps API fails to load (invalid key, network error): show a fallback message instead of a blank page
- Driver disconnects mid-route: their marker remains on the map until the position becomes stale (>10 minutes), then disappears
- Zone filter changes rapidly: ensure previous subscription is fully unsubscribed before new one starts to avoid duplicate events

## Results

| Case | Status | Date |
|------|--------|------|
| 1 | pending | |
| 2 | pending | |
| 3 | pending | |
| 4 | pending | |
| 5 | pending | |
| 6 | pending | |
| 7 | pending | |
| 8 | pending | |
| 9 | pending | |
| 10 | pending | |
| 11 | pending | |
| 12 | pending | |
| 13 | pending | |
| 14 | pending | |
| 15 | pending | |
| 16 | pending | |
| 17 | pending | |
| 18 | pending | |
| 19 | pending | |
| 20 | pending | |
| 21 | pending | |
| 22 | pending | |

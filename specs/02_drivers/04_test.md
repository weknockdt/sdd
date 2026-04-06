# Drivers — GPS Tracking & Route Management — Tests

## Test Cases

### Case 1: Search returns all active drivers
- **Input:** Call `drivers.search` with no params
- **Expected:** Returns array of all users whose group has `role = 'driver'` and `disabledAt` is null, each with optional `lastPosition`
- **Type:** integration

### Case 2: Search filters by name
- **Input:** Call `drivers.search` with `{ search: "carlos" }`
- **Expected:** Returns only drivers whose firstName or lastName contains "carlos" (case-insensitive)
- **Type:** integration

### Case 3: Search filters by zoneId
- **Input:** Call `drivers.search` with `{ zoneId: 1 }` where some drivers are linked to zone 1 establishments
- **Expected:** Returns only drivers whose group's establishment links include an establishment in zone 1
- **Type:** integration

### Case 4: Search combined filters
- **Input:** Call `drivers.search` with `{ search: "john", zoneId: 2 }`
- **Expected:** Returns drivers matching both name filter AND zone filter
- **Type:** integration

### Case 5: Search excludes non-driver users
- **Input:** Create users with admin and restaurant roles, then call `drivers.search`
- **Expected:** Only users with driver group role are returned
- **Type:** integration

### Case 6: Search includes latest position
- **Input:** Record multiple positions for a driver, then call `drivers.search`
- **Expected:** Each driver row includes `lastPosition` with the most recent position's lat, lon, and timestamp
- **Type:** integration

### Case 7: GetById returns driver with details
- **Input:** Call `drivers.getById` with `{ id: <valid_driver_id> }`
- **Expected:** Returns driver with person fields, group relation, and latest position
- **Type:** integration

### Case 8: GetById for non-driver user fails
- **Input:** Call `drivers.getById` with an id of a user whose group role is "admin"
- **Expected:** Throws `RpcError` with not-found error (user exists but is not a driver)
- **Type:** integration

### Case 9: GetById for non-existent user fails
- **Input:** Call `drivers.getById` with `{ id: 99999 }`
- **Expected:** Throws `RpcError` with not-found error
- **Type:** integration

### Case 10: UpdatePosition creates new position record
- **Input:** Call `drivers.updatePosition` with `{ userId: <driver_id>, lat: 25.7617, lon: -80.1918 }`
- **Expected:** Returns created position record with id, userId, latitude, longitude, createdAt
- **Type:** integration

### Case 11: UpdatePosition with invalid coordinates fails
- **Input:** Call `drivers.updatePosition` with `{ userId: <driver_id>, lat: 95, lon: -80 }`
- **Expected:** Throws `RpcError` with validation error (latitude must be between -90 and 90)
- **Type:** unit

### Case 12: UpdatePosition by driver for own position succeeds
- **Input:** Call `drivers.updatePosition` as a driver user where `ctx.userId` matches `userId` param
- **Expected:** Returns created position record (driver can update own position)
- **Type:** integration

### Case 13: UpdatePosition by driver for another user fails
- **Input:** Call `drivers.updatePosition` as a driver user where `ctx.userId` does NOT match `userId` param
- **Expected:** Throws `RpcError` with code -32002 (forbidden)
- **Type:** integration

### Case 14: UpdatePosition by admin for any driver succeeds
- **Input:** Call `drivers.updatePosition` as an admin user for any driver's userId
- **Expected:** Returns created position record
- **Type:** integration

### Case 15: UpdatePosition for non-driver user fails
- **Input:** Call `drivers.updatePosition` with a userId of a non-driver user
- **Expected:** Throws `RpcError` with validation error (user is not a driver)
- **Type:** integration

### Case 16: GetPositions returns history within date range
- **Input:** Record 5 positions across 3 days, then call `drivers.getPositions` with `from` and `to` covering 2 of those days
- **Expected:** Returns only the positions within the specified date range, ordered by createdAt ASC
- **Type:** integration

### Case 17: GetPositions with range exceeding 7 days fails
- **Input:** Call `drivers.getPositions` with `from: "2026-01-01"` and `to: "2026-01-15"` (14 days)
- **Expected:** Throws `RpcError` with validation error (max range is 7 days)
- **Type:** unit

### Case 18: GetPositions with to before from fails
- **Input:** Call `drivers.getPositions` with `from: "2026-03-15"` and `to: "2026-03-10"`
- **Expected:** Throws `RpcError` with validation error (to must be after from)
- **Type:** unit

### Case 19: GetPositions with no positions in range returns empty array
- **Input:** Call `drivers.getPositions` for a date range with no recorded positions
- **Expected:** Returns `[]`
- **Type:** integration

### Case 20: GetPositions authorization - driver can view own positions
- **Input:** Call `drivers.getPositions` as a driver user for own userId
- **Expected:** Returns position history
- **Type:** integration

### Case 21: GetPositions authorization - driver cannot view other driver's positions
- **Input:** Call `drivers.getPositions` as a driver user for another driver's userId
- **Expected:** Throws `RpcError` with code -32002 (forbidden)
- **Type:** integration

### Case 22: AssignRoute creates active route
- **Input:** Call `drivers.assignRoute` with `{ userId: <driver_id>, name: "Downtown Loop" }`
- **Expected:** Returns created route with `name: "Downtown Loop"`, `status: "active"`, and audit fields
- **Type:** integration

### Case 23: AssignRoute requires admin role
- **Input:** Call `drivers.assignRoute` as a driver user
- **Expected:** Throws `RpcError` with code -32002 (forbidden)
- **Type:** integration

### Case 24: AssignRoute for non-driver user fails
- **Input:** Call `drivers.assignRoute` with a userId of a non-driver user
- **Expected:** Throws `RpcError` with validation error (user is not a driver)
- **Type:** integration

### Case 25: GetRoutes returns all routes for driver
- **Input:** Assign 3 routes to a driver, then call `drivers.getRoutes`
- **Expected:** Returns all 3 routes ordered by createdAt DESC (newest first)
- **Type:** integration

### Case 26: GetRoutes for driver with no routes returns empty array
- **Input:** Call `drivers.getRoutes` for a driver with no assigned routes
- **Expected:** Returns `[]`
- **Type:** integration

### Case 27: GetRoutes authorization - driver can view own routes
- **Input:** Call `drivers.getRoutes` as a driver user for own userId
- **Expected:** Returns route list
- **Type:** integration

### Case 28: Non-admin cannot search drivers (or can they?)
- **Input:** Call `drivers.search` as a restaurant user
- **Expected:** Throws `RpcError` with code -32002 (forbidden) — driver search is admin-only
- **Type:** integration

## Edge Cases

- Driver with no recorded positions: `lastPosition` should be `null` in search results
- Position records accumulate rapidly: 1 position per 30 seconds = ~2,880 per driver per day; the `getPositions` 7-day cap limits queries to ~20,000 rows max
- Multiple position updates in rapid succession (< 1 second apart): all should be saved as separate records
- Assigning multiple routes to the same driver: all should be independent records (a driver can have multiple active routes)
- Zone filtering when a driver's group is not linked to any establishment: the driver should not appear in zone-filtered results
- Driver whose group is disabled: should the driver appear in search? The handler filters by user.disabledAt, not group.disabledAt. If the group is disabled but the user is not, the user still appears.
- UpdatePosition with exact boundary coordinates (lat: 90, lon: 180): should be accepted
- GetPositions exactly at boundary timestamps: should use inclusive range (>= from AND <= to)
- Route name with special characters and Unicode: should be accepted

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
| 23 | pending | |
| 24 | pending | |
| 25 | pending | |
| 26 | pending | |
| 27 | pending | |
| 28 | pending | |

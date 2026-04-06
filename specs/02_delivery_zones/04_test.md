# Delivery Zones — CRUD — Tests

## Test Cases

### Case 1: Search returns all active zones
- **Input:** Call `deliveryZones.search` with no params
- **Expected:** Returns array of all zones where `disabledAt` is null, ordered by name ASC
- **Type:** integration

### Case 2: Search filters by name
- **Input:** Call `deliveryZones.search` with `{ search: "miami" }`
- **Expected:** Returns zones whose name contains "miami" (case-insensitive)
- **Type:** integration

### Case 3: Search filters by address
- **Input:** Call `deliveryZones.search` with `{ search: "county" }`
- **Expected:** Returns zones whose address contains "county" (case-insensitive)
- **Type:** integration

### Case 4: Create zone without polygon
- **Input:** Call `deliveryZones.create` with `{ name: "Broward", address: "Broward County, FL" }`
- **Expected:** Returns created row with `polygon: null`
- **Type:** integration

### Case 5: Create zone with valid GeoJSON polygon
- **Input:** Call `deliveryZones.create` with `{ name: "Test Zone", address: "Test", polygon: { type: "Polygon", coordinates: [[[-80.2, 25.7], [-80.1, 25.7], [-80.1, 25.8], [-80.2, 25.8], [-80.2, 25.7]]] } }`
- **Expected:** Returns created row with the polygon stored correctly
- **Type:** integration

### Case 6: Create zone with invalid GeoJSON fails
- **Input:** Call `deliveryZones.create` with `{ name: "Bad", address: "Bad", polygon: { type: "Point", coordinates: [0, 0] } }`
- **Expected:** Throws `RpcError` with validation error (type must be "Polygon")
- **Type:** unit

### Case 7: Create zone with unclosed polygon ring fails
- **Input:** Call `deliveryZones.create` with polygon coordinates where first != last point
- **Expected:** Throws `RpcError` with validation error about unclosed ring
- **Type:** unit

### Case 8: Create zone with polygon ring fewer than 4 points fails
- **Input:** Call `deliveryZones.create` with polygon having only 3 coordinate pairs
- **Expected:** Throws `RpcError` with validation error (minimum 4 points for a closed ring)
- **Type:** unit

### Case 9: Update zone name
- **Input:** Call `deliveryZones.update` with `{ id: 1, name: "Miami-Dade Updated" }`
- **Expected:** Returns updated row with new name, other fields unchanged
- **Type:** integration

### Case 10: Update zone polygon
- **Input:** Call `deliveryZones.update` with `{ id: 1, polygon: <new valid GeoJSON> }`
- **Expected:** Returns updated row with new polygon
- **Type:** integration

### Case 11: Clear zone polygon by setting null
- **Input:** Call `deliveryZones.update` with `{ id: 1, polygon: null }`
- **Expected:** Returns updated row with `polygon: null`
- **Type:** integration

### Case 12: Update non-existent zone fails
- **Input:** Call `deliveryZones.update` with `{ id: 99999, name: "Ghost" }`
- **Expected:** Throws `RpcError` with not-found error
- **Type:** integration

### Case 13: Disable a zone
- **Input:** Call `deliveryZones.disable` with `{ id: <valid_id> }`
- **Expected:** Returns `{ success: true }`. Zone excluded from subsequent search results.
- **Type:** integration

### Case 14: Non-admin user cannot create zones
- **Input:** Call `deliveryZones.create` with a valid JWT where `role = "restaurant"`
- **Expected:** Throws `RpcError` with code -32002 (forbidden)
- **Type:** integration

### Case 15: PolygonEditor renders existing polygon on map
- **Input:** Render `PolygonEditor` with a valid GeoJSON polygon value
- **Expected:** Google Maps displays the polygon shape in editable mode at the correct coordinates
- **Type:** e2e

### Case 16: PolygonEditor emits GeoJSON on draw complete
- **Input:** User draws a polygon on the map using the DrawingManager tool
- **Expected:** `onChange` callback is called with a valid GeoJSON Polygon object with closed ring
- **Type:** e2e

## Edge Cases

- Polygon with extremely large number of coordinates (>10,000 points): should be accepted but may cause slow rendering on the map
- Zone with empty string name should fail validation (min length 1)
- Polygon coordinates at extreme values (e.g., longitude > 180 or < -180): application-level validation does not restrict coordinate ranges beyond being numeric; Google Maps handles display
- Disabling a zone that is referenced by active establishments: the disable succeeds but establishments retain their `deliveryZoneId` reference (no cascade)
- Concurrent creation of zones with identical names: both succeed since name uniqueness is not enforced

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

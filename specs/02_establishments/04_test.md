# Establishments — CRUD — Tests

## Test Cases

### Case 1: Search returns paginated results
- **Input:** Call `establishments.search` with `{ page: 1, pageSize: 10 }` when 25 establishments exist
- **Expected:** Returns `{ data: [10 items], total: 25, page: 1, pageSize: 10, totalPages: 3 }`
- **Type:** integration

### Case 2: Search filters by name
- **Input:** Call `establishments.search` with `{ search: "pizza" }`
- **Expected:** Returns only establishments whose name, address, email, or phone contains "pizza"
- **Type:** integration

### Case 3: Search with default pagination
- **Input:** Call `establishments.search` with no page/pageSize params
- **Expected:** Returns page 1 with pageSize 100
- **Type:** integration

### Case 4: Search excludes disabled establishments
- **Input:** Disable an establishment, then call `establishments.search`
- **Expected:** Disabled establishment is not in the results
- **Type:** integration

### Case 5: GetById returns full establishment
- **Input:** Call `establishments.getById` with `{ id: <valid_id> }`
- **Expected:** Returns complete establishment including `billingConfig`, `deliveryZone`, and `businessKind` relations
- **Type:** integration

### Case 6: GetById with non-existent id fails
- **Input:** Call `establishments.getById` with `{ id: 99999 }`
- **Expected:** Throws `RpcError` with not-found error
- **Type:** integration

### Case 7: Create establishment with valid data
- **Input:** Call `establishments.create` with all required fields including valid `deliveryZoneId`, `businessKindId`, and `billingConfig`
- **Expected:** Returns created row with all fields populated and relations included
- **Type:** integration

### Case 8: Create with invalid deliveryZoneId fails
- **Input:** Call `establishments.create` with `deliveryZoneId: 99999` (non-existent)
- **Expected:** Throws `RpcError` with validation error about invalid delivery zone
- **Type:** integration

### Case 9: Create with invalid businessKindId fails
- **Input:** Call `establishments.create` with `businessKindId: 99999` (non-existent)
- **Expected:** Throws `RpcError` with validation error about invalid business kind
- **Type:** integration

### Case 10: Create with invalid billingConfig fails
- **Input:** Call `establishments.create` with `billingConfig: { onDemand: { fee: -5 } }` (negative fee, missing fields)
- **Expected:** Throws `RpcError` with validation error for billingConfig structure
- **Type:** unit

### Case 11: Create with latitude out of range fails
- **Input:** Call `establishments.create` with `lat: 95` (exceeds 90)
- **Expected:** Throws `RpcError` with validation error for latitude
- **Type:** unit

### Case 12: Create with longitude out of range fails
- **Input:** Call `establishments.create` with `lng: -200` (below -180)
- **Expected:** Throws `RpcError` with validation error for longitude
- **Type:** unit

### Case 13: Update establishment name
- **Input:** Call `establishments.update` with `{ id: 1, name: "New Name" }`
- **Expected:** Returns updated row with `name: "New Name"`, other fields unchanged
- **Type:** integration

### Case 14: Update billingConfig
- **Input:** Call `establishments.update` with `{ id: 1, billingConfig: <new valid config> }`
- **Expected:** Returns updated row with new billingConfig
- **Type:** integration

### Case 15: Update with non-existent id fails
- **Input:** Call `establishments.update` with `{ id: 99999, name: "Ghost" }`
- **Expected:** Throws `RpcError` with not-found error
- **Type:** integration

### Case 16: Disable establishment
- **Input:** Call `establishments.disable` with `{ id: <valid_id> }`
- **Expected:** Returns `{ success: true }`. Establishment has `disabledAt` set.
- **Type:** integration

### Case 17: Non-admin can search but not create
- **Input:** Call `establishments.search` as restaurant user (succeeds), then `establishments.create` as restaurant user
- **Expected:** Search returns results. Create throws `RpcError` code -32002 (forbidden).
- **Type:** integration

### Case 18: Pagination page beyond total returns empty data
- **Input:** Call `establishments.search` with `{ page: 999, pageSize: 10 }` when only 5 exist
- **Expected:** Returns `{ data: [], total: 5, page: 999, pageSize: 10, totalPages: 1 }`
- **Type:** integration

### Case 19: PageSize exceeding max is clamped
- **Input:** Call `establishments.search` with `{ pageSize: 1000 }`
- **Expected:** Throws validation error (max pageSize is 500)
- **Type:** unit

### Case 20: BillingConfigEditor renders all tabs
- **Input:** Render `BillingConfigEditor` with a complete BillingConfig value
- **Expected:** Displays tabs: On-Demand, Exclusive, Catering, On-Route, General with correct values
- **Type:** e2e

## Edge Cases

- Creating an establishment with a disabled delivery zone should fail validation
- Creating an establishment with a disabled business kind should fail validation (if business kinds support disable)
- BillingConfig with zero values (fee: 0) is valid and should be accepted
- Very long establishment name (>200 chars) should fail Zod validation
- Search with empty string `""` should behave the same as no search parameter
- Updating `deliveryZoneId` to null should be allowed (establishment without a zone)
- Concurrent updates to the same establishment: last-write-wins (Prisma default)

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

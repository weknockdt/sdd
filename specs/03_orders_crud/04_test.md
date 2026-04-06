# Orders CRUD — Tests

## Test Cases

### Case 1: orders.search returns paginated results with defaults
- **Input:** `orders.search({ page: 1, pageSize: 50 })` as admin user with 120 orders in database
- **Expected:** Returns `{ items: [...50 orders], total: 120, page: 1, pageSize: 50, totalPages: 3 }`. Items are sorted by createdAt descending.
- **Type:** integration

### Case 2: orders.search filters by searchBy=address
- **Input:** `orders.search({ page: 1, pageSize: 50, searchBy: "address", searchValue: "Main St" })` with orders having addresses "123 Main St", "456 Main St", "789 Oak Ave"
- **Expected:** Returns only the 2 orders with "Main St" in their destinationAddress
- **Type:** integration

### Case 3: orders.search filters by searchBy=driver
- **Input:** `orders.search({ page: 1, pageSize: 50, searchBy: "driver", searchValue: "John" })` with orders assigned to drivers "John Smith" and "Jane Doe"
- **Expected:** Returns only orders assigned to "John Smith" (matches on firstName)
- **Type:** integration

### Case 4: orders.search filters by searchBy=id (exact match)
- **Input:** `orders.search({ page: 1, pageSize: 50, searchBy: "id", searchValue: "42" })`
- **Expected:** Returns only the order with id=42, or empty if not found
- **Type:** integration

### Case 5: orders.search filters by businessKindCode
- **Input:** `orders.search({ page: 1, pageSize: 50, businessKindCode: 300 })` with orders across all business kinds
- **Expected:** Returns only Catering (300) orders
- **Type:** integration

### Case 6: orders.search filters by statusCode
- **Input:** `orders.search({ page: 1, pageSize: 50, statusCode: 400 })` with orders in various statuses
- **Expected:** Returns only Processing (400) orders
- **Type:** integration

### Case 7: orders.search filters by date
- **Input:** `orders.search({ page: 1, pageSize: 50, date: "2026-03-15" })` with orders on multiple dates
- **Expected:** Returns only orders with deliveryAt on 2026-03-15
- **Type:** integration

### Case 8: orders.search filters by establishmentId
- **Input:** `orders.search({ page: 1, pageSize: 50, establishmentId: 5 })`
- **Expected:** Returns only orders for establishment id=5
- **Type:** integration

### Case 9: orders.search restaurant-role filtering
- **Input:** `orders.search({ page: 1, pageSize: 50 })` as restaurant user whose group is linked to establishment IDs [3, 7]
- **Expected:** Returns only orders with establishmentId 3 or 7, even though other orders exist
- **Type:** integration

### Case 10: orders.search combines multiple filters
- **Input:** `orders.search({ page: 1, pageSize: 50, searchBy: "ticket", searchValue: "T-100", businessKindCode: 100, statusCode: 400 })`
- **Expected:** Returns orders matching all three conditions simultaneously
- **Type:** integration

### Case 11: orders.getById returns full order detail
- **Input:** `orders.getById({ id: 1 })` for an order with establishment, driver, 2 payments, 1 tip, 3 status history entries
- **Expected:** Returns OrderDetail with all nested relations populated. Payments and tips exclude soft-deleted records (deletedAt is null).
- **Type:** integration

### Case 12: orders.getById restaurant-role access check
- **Input:** `orders.getById({ id: 1 })` as restaurant user whose group is NOT linked to the order's establishment
- **Expected:** Throws `RpcError` with code -32003 (forbidden)
- **Type:** integration

### Case 13: orders.getById non-existent order
- **Input:** `orders.getById({ id: 999999 })`
- **Expected:** Throws `RpcError` with code -32004 (not found)
- **Type:** integration

### Case 14: orders.create with required fields only
- **Input:** `orders.create({ businessKindCode: 100, establishmentId: 1, destinationAddress: "123 Main St" })`
- **Expected:** Returns new order with statusCode=400, tag="#Created_from_Finanzas_V2#", statusHistory containing one entry with status 400. Optional fields are null.
- **Type:** integration

### Case 15: orders.create with all fields
- **Input:** `orders.create({ businessKindCode: 300, establishmentId: 1, deliveryZoneId: 2, destinationAddress: "456 Oak Ave", destinationPhone: "555-1234", customerName: "Jane Doe", ticket: "T-200", comment: "Rush order", orderMiles: 5.5, qtyMeals: 10, cateringPersons: 50 })`
- **Expected:** Returns new order with all fields populated, statusCode=400
- **Type:** integration

### Case 16: orders.create with invalid establishmentId
- **Input:** `orders.create({ businessKindCode: 100, establishmentId: 999999, destinationAddress: "123 Main St" })`
- **Expected:** Throws `RpcError` with code -32004 (not found), message includes "Establishment not found"
- **Type:** integration

### Case 17: orders.create validation — missing required field
- **Input:** `orders.create({ businessKindCode: 100, establishmentId: 1 })` (missing destinationAddress)
- **Expected:** Throws `RpcError` with code -32602 (invalidParams), data includes "Destination address is required"
- **Type:** unit

### Case 18: orders.update modifies fields and creates audit log
- **Input:** `orders.update({ id: 1, comment: "Updated comment", ticket: "T-300" })` for an order currently with comment="Original" and ticket=null
- **Expected:** Returns updated order with new comment and ticket. `sys_audit_log` contains entry with oldData `{ comment: "Original", ticket: null }` and newData `{ comment: "Updated comment", ticket: "T-300" }`.
- **Type:** integration

### Case 19: orders.update rejects when status is 600 (Invoiced)
- **Input:** `orders.update({ id: 1, comment: "Change" })` for an order with statusCode=600
- **Expected:** Throws `RpcError` with code -32003 (forbidden), message "Cannot modify an invoiced order"
- **Type:** integration

### Case 20: orders.update non-existent order
- **Input:** `orders.update({ id: 999999, comment: "Change" })`
- **Expected:** Throws `RpcError` with code -32004 (not found)
- **Type:** integration

### Case 21: orders.search with page beyond total
- **Input:** `orders.search({ page: 100, pageSize: 50 })` with only 10 orders
- **Expected:** Returns `{ items: [], total: 10, page: 100, pageSize: 50, totalPages: 1 }`
- **Type:** integration

### Case 22: orders.search pageSize capped at 200
- **Input:** `orders.search({ page: 1, pageSize: 500 })`
- **Expected:** Throws `RpcError` with code -32602 (invalidParams) or silently caps to 200
- **Type:** unit

### Case 23: orders.create requires authentication
- **Input:** `orders.create(...)` with no JWT token
- **Expected:** Throws `RpcError` with code -32001 (unauthorized)
- **Type:** integration

### Case 24: orders.update by driver role is rejected
- **Input:** `orders.update({ id: 1, comment: "Change" })` as driver-role user
- **Expected:** Throws `RpcError` with code -32003 (forbidden)
- **Type:** integration

## Edge Cases

- Search with empty `searchValue` and a `searchBy` field set: should return all results (ignore the filter)
- Search with special characters in `searchValue` (e.g., `%`, `_`): must be escaped to prevent SQL wildcard injection in LIKE clauses
- Creating an order with a `businessKindCode` that does not exist: should return a validation error
- Updating an order with no actual changes (same values): should not create an audit log entry
- Concurrent updates to the same order: last write wins but both audit log entries are preserved
- Order with null `driverId`: search by driver should not include this order
- Date filter with timezone edge cases: `date` is compared against the date portion of `deliveryAt` in the server's timezone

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

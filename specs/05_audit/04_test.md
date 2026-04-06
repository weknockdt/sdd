# Audit Log — Tests

## Test Cases

### Case 1: Search — returns paginated results
- **Input:** `audit.search({ page: 1, pageSize: 10 })` with 25 audit entries in the database
- **Expected:** Returns `{ items: [...10 entries], total: 25, page: 1, pageSize: 10 }`
- **Type:** integration

### Case 2: Search — filter by entityType
- **Input:** `audit.search({ entityType: "order" })` with audit entries for orders, invoices, and payments
- **Expected:** Returns only entries where entityType="order"
- **Type:** integration

### Case 3: Search — filter by entityId
- **Input:** `audit.search({ entityType: "order", entityId: 42 })` with entries for orders 42, 43, 44
- **Expected:** Returns only entries for order 42
- **Type:** integration

### Case 4: Search — filter by userId
- **Input:** `audit.search({ userId: 5 })` with entries by users 5, 10, 15
- **Expected:** Returns only entries where userId=5
- **Type:** integration

### Case 5: Search — filter by date range
- **Input:** `audit.search({ fromDate: "2026-02-01", toDate: "2026-02-28" })` with entries in January and February
- **Expected:** Returns only entries with createdAt within February 2026
- **Type:** integration

### Case 6: Search — combined filters
- **Input:** `audit.search({ entityType: "order", userId: 5, fromDate: "2026-01-01", toDate: "2026-01-31" })`
- **Expected:** Returns only order audit entries by user 5 in January 2026
- **Type:** integration

### Case 7: Search — ordered by createdAt descending
- **Input:** `audit.search({})` with entries at timestamps T1, T2, T3 (T1 < T2 < T3)
- **Expected:** Items returned in order T3, T2, T1 (newest first)
- **Type:** integration

### Case 8: Search — second page
- **Input:** `audit.search({ page: 2, pageSize: 5 })` with 12 entries total
- **Expected:** Returns `{ items: [...5 entries], total: 12, page: 2, pageSize: 5 }`. Items are entries 6-10 (after skipping first 5).
- **Type:** integration

### Case 9: Search — no results
- **Input:** `audit.search({ entityType: "nonexistent" })`
- **Expected:** Returns `{ items: [], total: 0, page: 1, pageSize: 50 }`
- **Type:** integration

### Case 10: Search — default pagination
- **Input:** `audit.search({})` without specifying page or pageSize, with 100 entries
- **Expected:** Returns `{ items: [...50 entries], total: 100, page: 1, pageSize: 50 }` (defaults applied)
- **Type:** integration

### Case 11: GetByEntity — returns all entries for entity
- **Input:** `audit.getByEntity({ entityType: "order", entityId: 42 })` with 5 audit entries for order 42
- **Expected:** Returns array of 5 entries, all with entityType="order" and entityId=42, ordered by createdAt DESC
- **Type:** integration

### Case 12: GetByEntity — no entries
- **Input:** `audit.getByEntity({ entityType: "order", entityId: 99999 })`
- **Expected:** Returns empty array
- **Type:** integration

### Case 13: Audit log — order canceled creates entry
- **Input:** Cancel order 42 as user 5. Then call `audit.getByEntity({ entityType: "order", entityId: 42 })`
- **Expected:** Contains entry with action="order.canceled", userId=5, beforeData showing original status, afterData showing canceled status
- **Type:** integration

### Case 14: Audit log — order driver changed creates entry
- **Input:** Change driver on order 42 from driver 10 to driver 20 as user 5
- **Expected:** Audit entry with action="order.driverChanged", beforeData containing driverId=10, afterData containing driverId=20
- **Type:** integration

### Case 15: Audit log — order compensation changed creates entry
- **Input:** Change compensation on order 42 from 50 to 75 as user 5
- **Expected:** Audit entry with action="order.compensationChanged", beforeData showing old compensation, afterData showing new compensation
- **Type:** integration

### Case 16: Audit log — order person quantity changed creates entry
- **Input:** Change person quantity on order 42 from 2 to 4 as user 5
- **Expected:** Audit entry with action="order.personQuantityChanged", beforeData showing quantity=2, afterData showing quantity=4
- **Type:** integration

### Case 17: Audit log — invoice created creates entry
- **Input:** Create invoice for establishment 1
- **Expected:** Audit entry with action="invoice.created", entityType="invoice", beforeData=null, afterData containing full invoice data
- **Type:** integration

### Case 18: Audit log — invoice marked as paid creates entry
- **Input:** Mark invoice 10 as paid
- **Expected:** Audit entry with action="invoice.paid", beforeData showing balance > 0 and paidAt=null, afterData showing balance=0 and paidAt set
- **Type:** integration

### Case 19: Audit log — fire-and-forget does not block main operation
- **Input:** Cancel an order. Measure elapsed time of the cancel RPC call. Separately verify audit entry was created.
- **Expected:** Cancel RPC completes in normal time (not delayed by audit insert). Audit entry appears in database shortly after (within 1 second).
- **Type:** integration

### Case 20: Audit log — entry contains correct userName
- **Input:** User "John Admin" (id=5) cancels order 42. Check audit entry.
- **Expected:** Audit entry has userId=5 and userName="John Admin"
- **Type:** integration

### Case 21: Admin access — restaurant user rejected
- **Input:** Call `audit.search({})` as user with role="restaurant"
- **Expected:** Throws `RpcError` with code -32003 (forbidden)
- **Type:** integration

### Case 22: Admin access — driver user rejected
- **Input:** Call `audit.getByEntity({ entityType: "order", entityId: 1 })` as user with role="driver"
- **Expected:** Throws `RpcError` with code -32003 (forbidden)
- **Type:** integration

### Case 23: Param validation — invalid entityType format
- **Input:** `audit.search({ entityType: "" })` (empty string)
- **Expected:** Throws `RpcError` with code -32602 (invalidParams) or returns empty results (depending on validation rule)
- **Type:** unit

### Case 24: Param validation — pageSize exceeds maximum
- **Input:** `audit.search({ pageSize: 500 })`
- **Expected:** Throws `RpcError` with code -32602 (invalidParams) because max pageSize is 200
- **Type:** unit

### Case 25: Param validation — negative page number
- **Input:** `audit.search({ page: -1 })`
- **Expected:** Throws `RpcError` with code -32602 (invalidParams)
- **Type:** unit

### Case 26: JSON diff — client-side computation
- **Input:** `computeJsonDiff({ status: 500, driverId: 10, amount: 100 }, { status: 1500, driverId: 10, amount: 100, canceledAt: "2026-01-15" })`
- **Expected:** Returns `[ { path: "status", type: "changed", oldValue: 500, newValue: 1500 }, { path: "canceledAt", type: "added", newValue: "2026-01-15" } ]`. Unchanged fields (driverId, amount) not included.
- **Type:** unit

### Case 27: JSON diff — before is null (entity created)
- **Input:** `computeJsonDiff(null, { id: 1, amount: 500, status: 600 })`
- **Expected:** Returns all fields as "added" type
- **Type:** unit

### Case 28: JSON diff — after is null (entity deleted)
- **Input:** `computeJsonDiff({ id: 1, amount: 500, status: 600 }, null)`
- **Expected:** Returns all fields as "removed" type
- **Type:** unit

## Edge Cases

- Audit log write failure (e.g., database connection error): must not cause the primary business operation to fail; error logged to application logger
- beforeData or afterData exceeding 64KB: should be truncated at the application layer before insertion, with a warning flag or truncated marker
- Concurrent audit writes for the same entity: each insert is independent; no locking required since audit entries are append-only
- Entity with hundreds of audit entries: getByEntity should handle large result sets; consider pagination in future iteration
- Audit entry for an entity that has been soft-deleted: entry should still be retrievable since audit log is independent of entity lifecycle
- Search with all filters set simultaneously: should AND all conditions correctly
- User name changes after audit entry creation: userName in audit entry reflects the name at the time of the action, not current name
- Nested JSON objects in beforeData/afterData: diff computation should handle nested structures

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

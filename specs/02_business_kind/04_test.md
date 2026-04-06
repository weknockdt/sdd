# Business Kind — CRUD — Tests

## Test Cases

### Case 1: Search returns all active business kinds
- **Input:** Call `businessKind.search` with no params
- **Expected:** Returns array of all business kinds where `disabledAt` is null, ordered by code ASC
- **Type:** integration

### Case 2: Search filters by name
- **Input:** Call `businessKind.search` with `{ search: "demand" }`
- **Expected:** Returns only business kinds whose name contains "demand" (case-insensitive), e.g., "On-Demand"
- **Type:** integration

### Case 3: Search with no matches returns empty array
- **Input:** Call `businessKind.search` with `{ search: "nonexistent" }`
- **Expected:** Returns `[]`
- **Type:** integration

### Case 4: Create a new business kind
- **Input:** Call `businessKind.create` with `{ name: "Wholesale", code: 500 }`
- **Expected:** Returns created row with `id`, `name: "Wholesale"`, `code: 500`, `comment: null`
- **Type:** integration

### Case 5: Create with duplicate code fails
- **Input:** Call `businessKind.create` with `{ name: "New Kind", code: 100 }` (code 100 already exists)
- **Expected:** Throws `RpcError` with validation error indicating duplicate code
- **Type:** integration

### Case 6: Create with duplicate name fails
- **Input:** Call `businessKind.create` with `{ name: "On-Demand", code: 999 }` (name already exists)
- **Expected:** Throws `RpcError` with validation error indicating duplicate name
- **Type:** integration

### Case 7: Create with missing name fails validation
- **Input:** Call `businessKind.create` with `{ code: 500 }` (no name)
- **Expected:** Throws `RpcError` with validation error for missing required field `name`
- **Type:** unit

### Case 8: Create with negative code fails validation
- **Input:** Call `businessKind.create` with `{ name: "Test", code: -1 }`
- **Expected:** Throws `RpcError` with validation error for code (must be positive integer)
- **Type:** unit

### Case 9: Update name of existing business kind
- **Input:** Call `businessKind.update` with `{ id: 1, name: "On-Demand Updated" }`
- **Expected:** Returns updated row with `name: "On-Demand Updated"`, other fields unchanged
- **Type:** integration

### Case 10: Update with non-existent id fails
- **Input:** Call `businessKind.update` with `{ id: 99999, name: "Ghost" }`
- **Expected:** Throws `RpcError` with not-found error
- **Type:** integration

### Case 11: Update code to duplicate value fails
- **Input:** Create two kinds (code 500, 600), then update code 600 to 500
- **Expected:** Throws `RpcError` with validation error for duplicate code
- **Type:** integration

### Case 12: Disable a business kind
- **Input:** Call `businessKind.disable` with `{ id: <valid_id> }`
- **Expected:** Returns `{ success: true }`. The row now has `disabledAt` set. Subsequent `businessKind.search` excludes it.
- **Type:** integration

### Case 13: Disable already-disabled business kind is idempotent
- **Input:** Call `businessKind.disable` twice on the same `id`
- **Expected:** Both calls return `{ success: true }` without error
- **Type:** integration

### Case 14: Non-admin user cannot create
- **Input:** Call `businessKind.create` with a valid JWT where `role = "restaurant"`
- **Expected:** Throws `RpcError` with code -32002 (forbidden)
- **Type:** integration

### Case 15: Non-admin user cannot disable
- **Input:** Call `businessKind.disable` with a valid JWT where `role = "driver"`
- **Expected:** Throws `RpcError` with code -32002 (forbidden)
- **Type:** integration

## Edge Cases

- Creating a business kind with `code: 0` should fail (must be positive)
- Extremely long name (>100 chars) should fail Zod validation before reaching the database
- Concurrent creation of two business kinds with the same code: one should succeed, the other should get a duplicate error
- Search with special characters (e.g., `%`, `_`) should not break the query (Prisma escapes them)
- Updating a business kind that is referenced by establishments should succeed (no cascade restrictions on update)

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

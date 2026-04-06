# User Groups — CRUD — Tests

## Test Cases

### Case 1: Search returns all active user groups
- **Input:** Call `userGroups.search` with no params
- **Expected:** Returns array of all user groups where `disabledAt` is null, ordered by name ASC
- **Type:** integration

### Case 2: Search filters by name
- **Input:** Call `userGroups.search` with `{ search: "admin" }`
- **Expected:** Returns user groups whose name, shortId, or role contains "admin" (case-insensitive)
- **Type:** integration

### Case 3: Search filters by shortId
- **Input:** Call `userGroups.search` with `{ search: "ADM" }`
- **Expected:** Returns user groups whose shortId contains "ADM"
- **Type:** integration

### Case 4: Search with no matches returns empty array
- **Input:** Call `userGroups.search` with `{ search: "nonexistent" }`
- **Expected:** Returns `[]`
- **Type:** integration

### Case 5: Create user group with all fields
- **Input:** Call `userGroups.create` with `{ name: "Miami Admins", role: "admin", shortId: "ADM-MIA", comment: "Admin group for Miami" }`
- **Expected:** Returns created row with all fields populated, `expireAt: null`
- **Type:** integration

### Case 6: Create user group with expiration
- **Input:** Call `userGroups.create` with `{ name: "Temp Drivers", role: "driver", shortId: "DRV-TMP", expireAt: "2026-12-31T23:59:59Z" }`
- **Expected:** Returns created row with `expireAt` set to the provided datetime
- **Type:** integration

### Case 7: Create with invalid role fails
- **Input:** Call `userGroups.create` with `{ name: "Bad Role", role: "superadmin", shortId: "BAD" }`
- **Expected:** Throws `RpcError` with validation error for invalid role value
- **Type:** unit

### Case 8: Create with missing name fails
- **Input:** Call `userGroups.create` with `{ role: "admin", shortId: "X" }` (no name)
- **Expected:** Throws `RpcError` with validation error for missing required field `name`
- **Type:** unit

### Case 9: Create with empty shortId fails
- **Input:** Call `userGroups.create` with `{ name: "Test", role: "admin", shortId: "" }`
- **Expected:** Throws `RpcError` with validation error for shortId (min length 1)
- **Type:** unit

### Case 10: Update user group name
- **Input:** Call `userGroups.update` with `{ id: 1, name: "Updated Name" }`
- **Expected:** Returns updated row with new name, other fields unchanged
- **Type:** integration

### Case 11: Update user group role
- **Input:** Call `userGroups.update` with `{ id: 1, role: "restaurant" }`
- **Expected:** Returns updated row with `role: "restaurant"`
- **Type:** integration

### Case 12: Update with non-existent id fails
- **Input:** Call `userGroups.update` with `{ id: 99999, name: "Ghost" }`
- **Expected:** Throws `RpcError` with not-found error
- **Type:** integration

### Case 13: Update with invalid role fails
- **Input:** Call `userGroups.update` with `{ id: 1, role: "manager" }`
- **Expected:** Throws `RpcError` with validation error for invalid role
- **Type:** unit

### Case 14: Disable a user group
- **Input:** Call `userGroups.disable` with `{ id: <valid_id> }`
- **Expected:** Returns `{ success: true }`. Group excluded from subsequent search results.
- **Type:** integration

### Case 15: Disable already-disabled user group is idempotent
- **Input:** Call `userGroups.disable` twice on the same `id`
- **Expected:** Both calls return `{ success: true }` without error
- **Type:** integration

### Case 16: Non-admin user cannot create user groups
- **Input:** Call `userGroups.create` with a valid JWT where `role = "restaurant"`
- **Expected:** Throws `RpcError` with code -32002 (forbidden)
- **Type:** integration

### Case 17: Non-admin user cannot disable user groups
- **Input:** Call `userGroups.disable` with a valid JWT where `role = "driver"`
- **Expected:** Throws `RpcError` with code -32002 (forbidden)
- **Type:** integration

## Edge Cases

- Creating a user group with `name` exceeding 200 characters should fail Zod validation
- `shortId` with special characters (e.g., spaces, symbols) should be accepted since no format restriction is enforced
- Setting `expireAt` to a past date should be accepted (the field is informational in Phase 2)
- Clearing `expireAt` by setting it to `null` on update should work
- Disabling a user group that has active member users: the disable succeeds, users retain their groupId reference
- Search with `role` as search term (e.g., searching "driver") should match groups with role "driver" and groups with "driver" in their name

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

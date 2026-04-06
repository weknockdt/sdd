# Users — CRUD — Tests

## Test Cases

### Case 1: Search returns paginated results
- **Input:** Call `users.search` with `{ page: 1, pageSize: 10 }` when 30 users exist
- **Expected:** Returns `{ data: [10 items], total: 30, page: 1, pageSize: 10, totalPages: 3 }`
- **Type:** integration

### Case 2: Search filters by userName
- **Input:** Call `users.search` with `{ search: "jdoe" }`
- **Expected:** Returns only users whose userName, firstName, or lastName contains "jdoe" (case-insensitive)
- **Type:** integration

### Case 3: Search filters by firstName
- **Input:** Call `users.search` with `{ search: "john" }`
- **Expected:** Returns users whose firstName contains "john"
- **Type:** integration

### Case 4: Search with default pagination
- **Input:** Call `users.search` with no page/pageSize params
- **Expected:** Returns page 1 with pageSize 50
- **Type:** integration

### Case 5: Search excludes disabled users
- **Input:** Disable a user, then call `users.search`
- **Expected:** Disabled user is not in the results
- **Type:** integration

### Case 6: Search results never include password
- **Input:** Call `users.search` and inspect the returned rows
- **Expected:** No row contains a `password` field
- **Type:** integration

### Case 7: Create user with valid data
- **Input:** Call `users.create` with `{ userName: "newuser", password: "Secret123", firstName: "New", lastName: "User", groupId: <valid_group_id> }`
- **Expected:** Returns created row with all fields except password. Person record also created in database.
- **Type:** integration

### Case 8: Create user hashes password
- **Input:** Create a user, then directly query the database for the password field
- **Expected:** The stored password is a bcrypt hash (starts with `$2b$` or `$2a$`), not the plaintext
- **Type:** integration

### Case 9: Create with duplicate userName fails
- **Input:** Create a user with `userName: "existing"`, then try to create another with the same userName
- **Expected:** Second call throws `RpcError` with validation error indicating duplicate userName
- **Type:** integration

### Case 10: Create with invalid groupId fails
- **Input:** Call `users.create` with `groupId: 99999` (non-existent)
- **Expected:** Throws `RpcError` with validation error about invalid group
- **Type:** integration

### Case 11: Create with disabled groupId fails
- **Input:** Disable a user group, then try to create a user with that groupId
- **Expected:** Throws `RpcError` with validation error about disabled group
- **Type:** integration

### Case 12: Create with missing required fields fails
- **Input:** Call `users.create` with `{ userName: "test" }` (missing password, firstName, lastName, groupId)
- **Expected:** Throws `RpcError` with validation error for missing required fields
- **Type:** unit

### Case 13: Create with short password fails
- **Input:** Call `users.create` with `{ ..., password: "12345" }` (less than 6 chars)
- **Expected:** Throws `RpcError` with validation error for password length
- **Type:** unit

### Case 14: Create with short userName fails
- **Input:** Call `users.create` with `{ ..., userName: "ab" }` (less than 3 chars)
- **Expected:** Throws `RpcError` with validation error for userName length
- **Type:** unit

### Case 15: Create is transactional
- **Input:** Simulate a failure during sys_user creation (e.g., duplicate userName) after sys_person is created
- **Expected:** The sys_person record is rolled back; no orphan person record exists
- **Type:** integration

### Case 16: Update user firstName and lastName
- **Input:** Call `users.update` with `{ id: 1, firstName: "Updated", lastName: "Name" }`
- **Expected:** Returns updated row with new firstName and lastName
- **Type:** integration

### Case 17: Update user groupId
- **Input:** Call `users.update` with `{ id: 1, groupId: <new_valid_group_id> }`
- **Expected:** Returns updated row with new groupId and group relation
- **Type:** integration

### Case 18: Update does not allow userName change
- **Input:** Call `users.update` with `{ id: 1, userName: "newname" }`
- **Expected:** The `userName` field is ignored or throws a validation error; userName remains unchanged
- **Type:** integration

### Case 19: Update with non-existent id fails
- **Input:** Call `users.update` with `{ id: 99999, firstName: "Ghost" }`
- **Expected:** Throws `RpcError` with not-found error
- **Type:** integration

### Case 20: Update response never includes password
- **Input:** Call `users.update` and inspect the response
- **Expected:** No `password` field in the returned row
- **Type:** integration

### Case 21: Disable user
- **Input:** Call `users.disable` with `{ id: <valid_id> }`
- **Expected:** Returns `{ success: true }`. User has `disabledAt` set. Excluded from subsequent search.
- **Type:** integration

### Case 22: Non-admin cannot create users
- **Input:** Call `users.create` with a valid JWT where `role = "restaurant"`
- **Expected:** Throws `RpcError` with code -32002 (forbidden)
- **Type:** integration

### Case 23: Non-admin cannot disable users
- **Input:** Call `users.disable` with a valid JWT where `role = "driver"`
- **Expected:** Throws `RpcError` with code -32002 (forbidden)
- **Type:** integration

### Case 24: Pagination page beyond total returns empty data
- **Input:** Call `users.search` with `{ page: 999, pageSize: 10 }` when only 5 users exist
- **Expected:** Returns `{ data: [], total: 5, page: 999, pageSize: 10, totalPages: 1 }`
- **Type:** integration

### Case 25: PageSize exceeding max is rejected
- **Input:** Call `users.search` with `{ pageSize: 500 }`
- **Expected:** Throws validation error (max pageSize is 200)
- **Type:** unit

## Edge Cases

- Creating a user with an email that already exists on another user: should be allowed (email uniqueness is not enforced)
- Very long firstName or lastName (>100 chars) should fail Zod validation
- User with no nickName, phone, or email: all optional fields default to null
- Concurrent creation of two users with the same userName: one succeeds, the other gets a duplicate error
- Disabling a user who is currently logged in: the JWT remains valid until expiration; the application should check user status on sensitive operations
- Updating a user's groupId to a group with a different role: the update succeeds, and the user's effective role changes on next token refresh
- Search with empty string `""` should behave the same as no search parameter
- Creating a user with a password containing special characters, Unicode, or spaces: all should be accepted and hashed correctly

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

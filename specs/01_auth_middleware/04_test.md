# Authentication — Middleware & Authorization — Tests

## Test Cases

### Case 1: Public method bypasses authentication
- **Input:** Call `auth.login` with no token in RpcContext
- **Expected:** Middleware calls `next()` without checking for a token. The handler executes normally.
- **Type:** unit

### Case 2: Public method system.listMethods bypasses auth
- **Input:** Call `system.listMethods` with no token in RpcContext
- **Expected:** Middleware calls `next()`. Returns the list of registered methods.
- **Type:** unit

### Case 3: Non-public method without token returns unauthorized
- **Input:** Call `orders.search` with `ctx.token = null`
- **Expected:** Throws `RpcError` with code -32001 (unauthorized), message "Authentication required"
- **Type:** unit

### Case 4: Non-public method with invalid token returns unauthorized
- **Input:** Call `orders.search` with `ctx.token = "invalid.jwt.string"`
- **Expected:** Throws `RpcError` with code -32001 (unauthorized)
- **Type:** unit

### Case 5: Non-public method with valid token succeeds
- **Input:** Call `orders.search` with a valid JWT for an admin user in RpcContext
- **Expected:** Middleware verifies token, populates `ctx.userId`, `ctx.userName`, `ctx.role`, calls `next()`
- **Type:** unit

### Case 6: Context is enriched with JWT payload after verification
- **Input:** Call any authenticated method with a valid JWT containing `{ userId: 1, userName: "s.admin", role: "admin" }`
- **Expected:** After middleware runs, `ctx.userId === 1`, `ctx.userName === "s.admin"`, `ctx.role === "admin"`
- **Type:** unit

### Case 7: Admin-only method succeeds for admin user
- **Input:** Call `users.create` with a valid JWT where `role = "admin"`
- **Expected:** Middleware allows the request, calls `next()`
- **Type:** unit

### Case 8: Admin-only method fails for restaurant user
- **Input:** Call `users.create` with a valid JWT where `role = "restaurant"`
- **Expected:** Throws `RpcError` with code -32002 (forbidden), message "Insufficient permissions"
- **Type:** unit

### Case 9: Admin-only method fails for driver user
- **Input:** Call `users.delete` with a valid JWT where `role = "driver"`
- **Expected:** Throws `RpcError` with code -32002 (forbidden)
- **Type:** unit

### Case 10: Wildcard admin method — userGroups.create
- **Input:** Call `userGroups.create` with a valid JWT where `role = "restaurant"`
- **Expected:** Throws `RpcError` with code -32002 (forbidden). The `userGroups.*` pattern matches `userGroups.create`.
- **Type:** unit

### Case 11: Wildcard admin method — management.exportData
- **Input:** Call `management.exportData` with a valid JWT where `role = "driver"`
- **Expected:** Throws `RpcError` with code -32002 (forbidden). The `management.*` pattern matches.
- **Type:** unit

### Case 12: Non-admin method accessible to restaurant user
- **Input:** Call `orders.search` with a valid JWT where `role = "restaurant"`
- **Expected:** Middleware allows the request, calls `next()`
- **Type:** unit

### Case 13: Blacklisted token is rejected
- **Input:** Add a valid token to the blacklist, then call `orders.search` with that token
- **Expected:** Throws `RpcError` with code -32001 (unauthorized), message "Token has been revoked"
- **Type:** integration

### Case 14: auth.logout blacklists the current token
- **Input:** Login to get a token, call `auth.logout`, then call `auth.me` with the same token
- **Expected:** `auth.logout` returns success. Subsequent `auth.me` call throws `RpcError` unauthorized.
- **Type:** integration

### Case 15: Blacklist TTL matches token expiry
- **Input:** Add a token with `exp` set to 1 hour from now to the blacklist, check Redis TTL
- **Expected:** The Redis key has a TTL of approximately 3600 seconds (within 5 seconds tolerance)
- **Type:** integration

### Case 16: Expired blacklist entries are automatically removed
- **Input:** Add a token to the blacklist with `exp` 2 seconds from now, wait 3 seconds, check if blacklisted
- **Expected:** `isBlacklisted` returns false after TTL expires
- **Type:** integration

### Case 17: matchesMethodPattern — exact match
- **Input:** `matchesMethodPattern('users.create', ['users.create', 'users.delete'])`
- **Expected:** Returns `true`
- **Type:** unit

### Case 18: matchesMethodPattern — wildcard match
- **Input:** `matchesMethodPattern('userGroups.update', ['userGroups.*'])`
- **Expected:** Returns `true`
- **Type:** unit

### Case 19: matchesMethodPattern — no match
- **Input:** `matchesMethodPattern('orders.search', ['users.create', 'management.*'])`
- **Expected:** Returns `false`
- **Type:** unit

### Case 20: matchesMethodPattern — partial name is not a match
- **Input:** `matchesMethodPattern('userGroupsExtra.create', ['userGroups.*'])`
- **Expected:** Returns `false`. The prefix `userGroups.` does not match `userGroupsExtra.`.
- **Type:** unit

### Case 21: canAccessFeature — admin can access /users
- **Input:** `canAccessFeature(UserRole.ADMIN, '/users')`
- **Expected:** Returns `true`
- **Type:** unit

### Case 22: canAccessFeature — restaurant cannot access /users
- **Input:** `canAccessFeature(UserRole.RESTAURANT, '/users')`
- **Expected:** Returns `false`
- **Type:** unit

### Case 23: canAccessFeature — driver can access /orders
- **Input:** `canAccessFeature(UserRole.DRIVER, '/orders')`
- **Expected:** Returns `true`
- **Type:** unit

### Case 24: canAccessFeature — unknown feature accessible to all
- **Input:** `canAccessFeature(UserRole.DRIVER, '/some-unknown-route')`
- **Expected:** Returns `true` (not in access map, defaults to accessible)
- **Type:** unit

### Case 25: Middleware handles unexpected verification errors gracefully
- **Input:** Mock `verifyToken` to throw a non-RpcError exception (e.g., `new Error("unexpected")`)
- **Expected:** Middleware catches it and throws `RpcError` with code -32001 (unauthorized), not an unhandled exception
- **Type:** unit

## Edge Cases

- Token blacklist with Redis connection failure: middleware should fail closed (reject the request) rather than fail open
- Very large number of blacklisted tokens: Redis TTL ensures automatic cleanup; no memory leak
- Method name with special characters: `matchesMethodPattern` should handle methods like `a.b.c` correctly (only matches `a.b.*` not `a.*`)
- Concurrent logout and request: a request that arrives after logout but before the blacklist write completes may still succeed (eventual consistency acceptable)
- Empty token string (not null, but `""`): should be treated as missing and return unauthorized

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

# Authentication — Login, Profile & Password — Tests

## Test Cases

### Case 1: Successful login with valid credentials
- **Input:** `auth.login({ username: "s.admin", password: "admin123" })`
- **Expected:** Returns `{ token: "<valid JWT>", user: { id: 1, name: "s.admin", firstName: "System", lastName: "Administrator", role: "admin", groupName: "Administrators" } }`. Token is a valid JWT that decodes to `{ userId: 1, userName: "s.admin", role: "admin" }`.
- **Type:** integration

### Case 2: Login fails with wrong password
- **Input:** `auth.login({ username: "s.admin", password: "wrongpass" })`
- **Expected:** Throws `RpcError` with code -32001 (unauthorized), message "Invalid username or password"
- **Type:** integration

### Case 3: Login fails with non-existent username
- **Input:** `auth.login({ username: "nonexistent", password: "any" })`
- **Expected:** Throws `RpcError` with code -32001 (unauthorized), message "Invalid username or password"
- **Type:** integration

### Case 4: Login fails for disabled user
- **Input:** Create a user with `disabledAt` set to a past date, then call `auth.login` with valid credentials
- **Expected:** Throws `RpcError` with code -32001 (unauthorized), message "Account is disabled"
- **Type:** integration

### Case 5: PHP bcrypt $2y$ prefix handling
- **Input:** Create a user with password hash starting with `$2y$10$...` (PHP format), call `auth.login` with the corresponding plaintext password
- **Expected:** Login succeeds. The `$2y$` prefix is converted to `$2a$` internally and bcrypt.compare returns true.
- **Type:** unit

### Case 6: Role mapping — Administrator → admin
- **Input:** `mapLegacyRole("Administrator")`
- **Expected:** Returns `UserRole.ADMIN` ("admin")
- **Type:** unit

### Case 7: Role mapping — Dispatcher → admin
- **Input:** `mapLegacyRole("Dispatcher")`
- **Expected:** Returns `UserRole.ADMIN` ("admin")
- **Type:** unit

### Case 8: Role mapping — Business_Manager → admin
- **Input:** `mapLegacyRole("Business_Manager")`
- **Expected:** Returns `UserRole.ADMIN` ("admin")
- **Type:** unit

### Case 9: Role mapping — Establishment → restaurant
- **Input:** `mapLegacyRole("Establishment")`
- **Expected:** Returns `UserRole.RESTAURANT` ("restaurant")
- **Type:** unit

### Case 10: Role mapping — Driver → driver
- **Input:** `mapLegacyRole("Driver")`
- **Expected:** Returns `UserRole.DRIVER` ("driver")
- **Type:** unit

### Case 11: Role mapping — unknown group → driver
- **Input:** `mapLegacyRole("SomeUnknownGroup")`
- **Expected:** Returns `UserRole.DRIVER` ("driver")
- **Type:** unit

### Case 12: JWT token generation and verification
- **Input:** Generate token with `{ userId: 1, userName: "s.admin", role: "admin" }`, then verify it
- **Expected:** `verifyToken()` returns the same payload. Token contains `exp` claim set to ~24h from now.
- **Type:** unit

### Case 13: JWT verification fails with tampered token
- **Input:** `verifyToken("invalid.jwt.token")`
- **Expected:** Throws `RpcError` with code -32001 (unauthorized)
- **Type:** unit

### Case 14: JWT verification fails with expired token
- **Input:** Generate a token with `expiresIn: '0s'`, wait 1 second, then verify
- **Expected:** Throws `RpcError` with code -32001 (unauthorized), message includes "expired"
- **Type:** unit

### Case 15: auth.me returns current user profile
- **Input:** Login as `s.admin`, then call `auth.me` with the returned token in context
- **Expected:** Returns `{ id: 1, name: "s.admin", firstName: "System", lastName: "Administrator", email: "admin@weknock.com", role: "admin", groupName: "Administrators" }`
- **Type:** integration

### Case 16: auth.me fails without authentication
- **Input:** Call `auth.me` with no token in RpcContext
- **Expected:** Throws `RpcError` with code -32001 (unauthorized)
- **Type:** integration

### Case 17: auth.changePassword succeeds with valid current password
- **Input:** Login as `s.admin`, then call `auth.changePassword({ currentPassword: "admin123", newPassword: "NewPass1234" })`
- **Expected:** Returns success (void/null). Subsequent login with "admin123" fails. Login with "NewPass1234" succeeds.
- **Type:** integration

### Case 18: auth.changePassword fails with wrong current password
- **Input:** Call `auth.changePassword({ currentPassword: "wrongpass", newPassword: "NewPass1234" })` as authenticated user
- **Expected:** Throws `RpcError` with code -32001 (unauthorized), message "Current password is incorrect"
- **Type:** integration

### Case 19: auth.changePassword validates new password strength
- **Input:** Call `auth.changePassword({ currentPassword: "admin123", newPassword: "weak" })`
- **Expected:** Throws `RpcError` with code -32004 (validation), data includes password requirements
- **Type:** unit

### Case 20: JWT config rejects missing JWT_SECRET
- **Input:** Call `getJwtConfig()` with `JWT_SECRET` unset
- **Expected:** Throws Error with message "JWT_SECRET environment variable is required"
- **Type:** unit

### Case 21: JWT config rejects short JWT_SECRET
- **Input:** Call `getJwtConfig()` with `JWT_SECRET="short"`
- **Expected:** Throws Error with message "JWT_SECRET must be at least 32 characters"
- **Type:** unit

### Case 22: Login params validation — missing username
- **Input:** `auth.login({ password: "admin123" })`
- **Expected:** Throws `RpcError` with code -32602 (invalidParams), data includes "Username is required"
- **Type:** unit

### Case 23: Login params validation — missing password
- **Input:** `auth.login({ username: "s.admin" })`
- **Expected:** Throws `RpcError` with code -32602 (invalidParams), data includes "Password is required"
- **Type:** unit

### Case 24: New password stored with $2b$ prefix
- **Input:** Change password to "NewPass1234", then read the user's password hash from the database
- **Expected:** The stored hash starts with `$2b$10$`
- **Type:** integration

## Edge Cases

- Username with leading/trailing whitespace: should be trimmed before lookup
- Password with unicode characters: bcrypt handles UTF-8 but truncates at 72 bytes; document this limitation
- Concurrent login attempts: multiple simultaneous logins for the same user should all succeed independently
- JWT_SECRET rotation: tokens signed with the old secret will fail verification after rotation; this is expected behavior, users must re-login
- Database connection failure during login: should return RpcError.internalError, not leak connection details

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

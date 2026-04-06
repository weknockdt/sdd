# Authentication — Middleware & Authorization

## Status
- [ ] Requirement (this document)
- [ ] Design
- [ ] Implementation
- [ ] Tests

## Description

The authentication middleware is an RPC middleware that runs before every method handler in the JSON-RPC engine. It enforces two layers of access control: authentication (is the user logged in with a valid JWT?) and authorization (does the user's role permit access to this specific method?). Public methods bypass the middleware entirely. Admin-only methods are restricted to users with the `admin` role. The middleware also provides a Redis-backed JWT blacklist for logout and token revocation, and a `canAccessFeature(role, feature)` helper function that the frontend uses to determine menu visibility.

## Acceptance Criteria

- [ ] Public methods (`auth.login`, `auth.refreshToken`, `system.listMethods`, `system.health`) bypass authentication entirely
- [ ] All non-public methods require a valid JWT in the RPC context; missing or invalid tokens return `RpcError.unauthorized` (code -32001)
- [ ] Admin-only methods return `RpcError.forbidden` (code -32002) when called by a non-admin user
- [ ] Admin-only methods include: `users.create`, `users.delete`, `userGroups.*`, `establishments.create`, `establishments.delete`, `consortium.create`, `consortium.delete`, `deliveryZones.create`, `deliveryZones.delete`, `businessKind.create`, `businessKind.delete`, `management.*`, `dashboard.admin`, `ai.analyze`
- [ ] The middleware decodes the JWT and populates `RpcContext` with `userId`, `userName`, and `role` for downstream handlers
- [ ] Blacklisted JWTs (stored in Redis) are rejected with `RpcError.unauthorized` even if the token signature is valid
- [ ] `auth.logout` RPC method adds the current token to the Redis blacklist with a TTL matching the token's remaining lifetime
- [ ] `canAccessFeature(role, feature)` returns a boolean indicating whether the given role can access the given feature/route
- [ ] Expired tokens in the Redis blacklist are automatically cleaned up via Redis TTL (no manual purge needed)
- [ ] The middleware is registered globally on the RPC engine via `engine.use()` and executes before any handler

## Constraints

- The middleware must add less than 5ms latency for non-blacklisted tokens (JWT verification + Redis lookup)
- Redis blacklist keys follow the pattern `blacklist:jwt:<jti or token hash>` with TTL set to the token's remaining seconds until expiry
- The public methods list and admin-only methods list must be defined as constants, not hardcoded inline
- Wildcard patterns (e.g., `userGroups.*`, `management.*`) must be supported for admin-only method matching
- The middleware must not throw unhandled exceptions; any unexpected error during JWT verification must be caught and converted to `RpcError.unauthorized`

## Dependencies

- `specs/01_auth_login/` — Provides `AuthService.verifyToken()` for JWT decoding and `JwtPayload` type
- `specs/00_rpc_engine/` — Provides `RpcMiddleware` type signature and `engine.use()` registration
- `specs/00_redis/` — Provides Redis `cacheGet`/`cacheSet` for JWT blacklist storage

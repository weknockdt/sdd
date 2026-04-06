# Authentication — Login, Profile & Password

## Status
- [ ] Requirement (this document)
- [ ] Design
- [ ] Implementation
- [ ] Tests

## Description

The authentication module provides the core login flow for WeKnock Finances v2. Users enter their username and password on the login page, and the system verifies credentials against the legacy `sys_user` table using bcrypt (with PHP `$2y$` to Java `$2a$` prefix conversion). Upon successful authentication, the system maps the user's database group to an application role (admin, restaurant, or driver) following the legacy CAuthenticationService role mapping, generates a JWT containing userId, userName, and role, and returns both the token and the user profile. Authenticated users can retrieve their current profile via `auth.me` and change their password via `auth.changePassword`.

## Acceptance Criteria

- [ ] RPC method `auth.login` accepts `{ username, password }` and returns `{ token, user }` on success
- [ ] Passwords stored with PHP bcrypt prefix `$2y$` are correctly verified by converting to `$2a$` before comparison
- [ ] Legacy user group names are mapped to application roles: Administrator/Dispatcher/Business_Manager/Manager/Supervisor/Support → `admin`, Establishment → `restaurant`, all others (Driver, etc.) → `driver`
- [ ] Login fails with `RpcError.unauthorized` for non-existent username, wrong password, or disabled user (`disabledAt` is not null)
- [ ] JWT is signed with the secret from `JWT_SECRET` environment variable, expires in 24 hours, and contains `{ userId, userName, role }` in the payload
- [ ] RPC method `auth.me` returns the current user's profile (id, name, firstName, lastName, email, phone, role, groupName) extracted from the JWT context
- [ ] RPC method `auth.me` returns `RpcError.unauthorized` if no valid JWT is present
- [ ] RPC method `auth.changePassword` accepts `{ currentPassword, newPassword }`, verifies the current password, hashes the new password with bcrypt, and updates `sys_user.password`
- [ ] `auth.changePassword` returns `RpcError.unauthorized` if the current password is incorrect
- [ ] New passwords are hashed with bcrypt using 10 salt rounds and stored with standard `$2b$` prefix
- [ ] Login queries join `sys_user` with `sys_person` and `sys_user_group` to load the full user context in a single database roundtrip

## Constraints

- bcrypt library must handle PHP `$2y$` prefix (or convert to `$2a$`); no custom hashing implementations
- JWT secret must be at least 32 characters in production; the system must refuse to start if `JWT_SECRET` is not set
- JWT expiry is exactly 24 hours (86400 seconds), configurable via `JWT_EXPIRY` env var with `24h` default
- All auth RPC methods must return in under 500ms for normal load
- Password hashing uses 10 salt rounds (matching legacy system's `$2y$10$` cost factor)
- The `sys_user` query must check `disabledAt IS NULL` to exclude soft-deleted users

## Dependencies

- `specs/00_database/` — Prisma schema provides `User`, `Person`, and `UserGroup` models with the required relations
- `specs/00_rpc_engine/` — `JsonRpcEngine` provides the method registration, `RpcContext`, and `RpcError` class
- `specs/00_api_transport/` — HTTP transport extracts the Bearer token from Authorization header into `RpcContext.token`

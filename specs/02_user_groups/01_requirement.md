# User Groups — CRUD

## Status
- [ ] Requirement (this document)
- [ ] Design
- [ ] Implementation
- [ ] Tests

## Description

User groups organize system users by role and access level. Each group has a name, a short identifier, a role classification (admin, restaurant, or driver), and an optional expiration date. Groups are linked to establishments through a join table, determining which establishments a group's members can access. Administrators manage user groups through a dedicated page with search, create, edit, and disable operations. User groups are a prerequisite for user management, as every user must belong to a group.

## Acceptance Criteria

- [ ] `userGroups.search` returns all active user groups, optionally filtered by a `search` string matching name, shortId, or role
- [ ] `userGroups.create` creates a new user group with `name`, `role`, `shortId`, and optional `comment`
- [ ] `userGroups.update` updates an existing user group's `name`, `role`, `shortId`, or `comment` by `id`
- [ ] `userGroups.disable` soft-disables a user group by setting `disabledAt` and `disabledBy`
- [ ] The `role` field only accepts valid values: `admin`, `restaurant`, or `driver`
- [ ] The `shortId` field is a short alphanumeric identifier used for quick reference
- [ ] The `expireAt` field is optional and defines when the group's access expires
- [ ] The UI displays a list of user groups with columns: name, shortId, role, comment, expiration status
- [ ] The UI provides Add, Edit, and Disable actions following the standard catalog page pattern
- [ ] The UI provides a dialog for creating/editing user group details with role selection dropdown
- [ ] Search input filters groups by name, shortId, or role as the user types
- [ ] Disabled user groups are excluded from search results by default
- [ ] All create/update/disable operations require admin role

## Constraints

- The `role` field must be one of the enum values: `admin`, `restaurant`, `driver`
- The `shortId` does not need to be unique but should be meaningful (e.g., "ADM-01", "REST-MIAMI")
- User groups use the `sys_user_group` table with standard audit fields (createdBy, createdAt, updatedBy, updatedAt, disabledBy, disabledAt)
- The `extraData` JSON column stores additional metadata without schema migration
- Disabling a user group does not automatically disable its member users; they retain their group assignment but may lose access if the application checks group status
- The `expireAt` field is informational in Phase 2; enforcement of expired groups is deferred to a later phase

## Dependencies

- `specs/01_auth_middleware/` — Enforces admin-only access on all userGroups RPC methods
- `specs/00_database/` — Provides the `UserGroup` Prisma model (`sys_user_group` table)
- `specs/00_rpc_engine/` — Provides RPC method registration and handler types

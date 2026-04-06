# Users — CRUD

## Status
- [ ] Requirement (this document)
- [ ] Design
- [ ] Implementation
- [ ] Tests

## Description

Users represent the people who access the system: administrators, restaurant managers, and drivers. Each user has a login account (`sys_user`) linked to a person record (`sys_person`) that stores personal details. User creation is a transactional operation that creates both the person and user records atomically. Passwords are hashed with bcrypt (PHP-compatible format for legacy interoperability). Administrators manage users through a paginated list with search capabilities, and a dialog for creating and editing user profiles. The password field is never returned in API responses.

## Acceptance Criteria

- [ ] `users.search` returns a paginated list of active users filtered by optional `search` string matching userName, firstName, or lastName
- [ ] `users.search` supports `page` and `pageSize` parameters with a default page size of 50
- [ ] `users.create` creates a new `sys_person` and `sys_user` in a single database transaction
- [ ] `users.create` hashes the password with bcrypt before storing
- [ ] `users.create` requires `userName`, `password`, `firstName`, `lastName`, `nickName`, `phone`, `email`, and `groupId`
- [ ] `users.update` updates personal information (`firstName`, `lastName`, `phone`, `email`, `groupId`) by user `id`
- [ ] `users.update` does not allow changing `userName` or `password` (password changes use a separate `auth.changePassword` method)
- [ ] `users.disable` soft-disables a user by setting `disabledAt` and `disabledBy` on the `sys_user` record
- [ ] The password field is never included in any search or getById response
- [ ] Duplicate `userName` values are rejected with a validation error
- [ ] The `groupId` must reference an existing, non-disabled `sys_user_group` record
- [ ] The UI displays a paginated table with columns: userName, firstName, lastName, group name, email, phone
- [ ] The UI provides search input that filters across userName, firstName, and lastName
- [ ] The UI provides a dialog for creating new users (with password field) and editing existing users (without password field)
- [ ] The UI provides a Disable action per row with confirmation prompt
- [ ] Disabled users are excluded from search results by default
- [ ] All create/update/disable operations require admin role

## Constraints

- Passwords must be hashed using bcrypt with a cost factor of 10 (PHP-compatible `$2y$` prefix)
- The `userName` field is unique at the database level (`@unique` on the Prisma model)
- The `sys_person` and `sys_user` tables are separate; `sys_user.personId` is a foreign key to `sys_person.id`
- Search must be case-insensitive across userName, firstName, and lastName using Prisma `OR` + `contains`
- Default pagination: page 1, pageSize 50; maximum pageSize is 200
- The password field must be explicitly excluded from all Prisma select/include queries using `select` to omit it

## Dependencies

- `specs/02_user_groups/` — Provides the `UserGroup` model for the `groupId` foreign key
- `specs/01_auth_middleware/` — Enforces admin-only access on all users RPC methods
- `specs/00_database/` — Provides the `Person` and `User` Prisma models (`sys_person`, `sys_user` tables)
- `specs/00_rpc_engine/` — Provides RPC method registration and handler types

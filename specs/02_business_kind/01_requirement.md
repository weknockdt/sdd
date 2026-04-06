# Business Kind — CRUD

## Status
- [ ] Requirement (this document)
- [ ] Design
- [ ] Implementation
- [ ] Tests

## Description

Business kinds categorize the type of delivery service an establishment operates under. The system supports four predefined kinds: On-Demand (100), Exclusive (200), Catering (300), and On-Route (400). Administrators can search, create, update, and soft-disable business kinds through a dedicated management page. Each kind has a unique numeric code that is referenced throughout the system for fee calculations, order classification, and invoice grouping.

## Acceptance Criteria

- [ ] `businessKind.search` returns all active business kinds, optionally filtered by a `search` string matching name or code
- [ ] `businessKind.create` creates a new business kind with a unique `name` and unique `code`, and optional `comment`
- [ ] `businessKind.update` updates an existing business kind's `name`, `code`, or `comment` fields by `id`
- [ ] `businessKind.disable` soft-disables a business kind by setting `disabledAt` and `disabledBy` (does not physically delete)
- [ ] Duplicate `code` values are rejected with a validation error
- [ ] Duplicate `name` values are rejected with a validation error
- [ ] The UI displays a list of business kinds with columns: name, code, comment
- [ ] The UI provides an Add button that opens a dialog for creating a new business kind
- [ ] The UI provides an Edit action per row that opens the same dialog pre-filled with existing data
- [ ] The UI provides a Disable button per row with a confirmation prompt
- [ ] The search input filters the list in real-time as the user types
- [ ] Disabled business kinds are excluded from the list by default
- [ ] All create/update/disable operations require admin role

## Constraints

- Business kind codes must be positive integers; the predefined codes (100, 200, 300, 400) are seeded and should not be deleted
- The `code` field is unique at the database level (`@unique` on the Prisma model)
- Search must be case-insensitive and match partial strings on `name`
- All RPC methods are admin-only (enforced by auth middleware)
- The `biz_business_kind` table has no `disabledAt`/`disabledBy` columns in the current schema; these must be added or soft-disable must use a different mechanism (e.g., a `disabled` boolean or convention)

## Dependencies

- `specs/01_auth_middleware/` — Enforces admin-only access on all businessKind RPC methods
- `specs/00_database/` — Provides the `BusinessKind` Prisma model (`biz_business_kind` table)
- `specs/00_rpc_engine/` — Provides RPC method registration and handler types

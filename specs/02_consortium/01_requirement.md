# Consortium — CRUD

## Status
- [ ] Requirement (this document)
- [ ] Design
- [ ] Implementation
- [ ] Tests

## Description

Consortiums are groups of establishments that operate under shared business arrangements. A consortium has a name, contact information, and a business kind classification. Administrators can create consortiums, assign or remove establishments to/from them, and manage the consortium lifecycle. The UI provides a management page with a list of consortiums and an establishment assignment interface that allows dragging or selecting establishments into a consortium.

## Acceptance Criteria

- [ ] `consortium.search` returns all active consortiums, optionally filtered by a `search` string matching name, email, phone, or contact
- [ ] `consortium.create` creates a new consortium with `name`, `email`, `phone`, `contact`, and `businessKindId`
- [ ] `consortium.update` updates an existing consortium's fields by `id`
- [ ] `consortium.disable` soft-disables a consortium by setting `disabledAt` and `disabledBy`
- [ ] `consortium.addEstablishment` creates a link between a consortium and an establishment via the join table
- [ ] `consortium.removeEstablishment` removes the link between a consortium and an establishment
- [ ] Adding a duplicate establishment to a consortium is idempotent (no error, no duplicate row)
- [ ] Removing a non-linked establishment from a consortium is idempotent (no error)
- [ ] The UI displays a list of consortiums with columns: name, business kind, contact, phone, email, establishment count
- [ ] The UI provides a dialog for creating/editing consortium details
- [ ] The UI provides an establishment assignment list within the consortium detail view showing linked and available establishments
- [ ] Disabled consortiums are excluded from search results by default
- [ ] All create/update/disable/addEstablishment/removeEstablishment operations require admin role

## Constraints

- The join table `biz_establishment_in_consortium` uses a composite primary key `(establishmentId, consortiumId)` which enforces uniqueness
- A consortium must reference a valid `businessKindId`
- Establishments can belong to multiple consortiums simultaneously
- Disabling a consortium does not affect its linked establishments (they remain active)
- Removing an establishment from a consortium deletes the join table row (hard delete, not soft delete)

## Dependencies

- `specs/02_establishments/` — Provides the `Establishment` model for linking
- `specs/02_business_kind/` — Provides business kind reference for the `businessKindId` foreign key
- `specs/01_auth_middleware/` — Enforces admin-only access on all consortium RPC methods
- `specs/00_database/` — Provides `Consortium` and `EstablishmentInConsortium` Prisma models
- `specs/00_rpc_engine/` — Provides RPC method registration and handler types

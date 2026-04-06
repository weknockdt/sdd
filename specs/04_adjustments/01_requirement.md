# Financial Adjustments

## Status
- [ ] Requirement (this document)
- [ ] Design
- [ ] Implementation
- [ ] Tests

## Description

The financial adjustments module manages additional charges and discounts applied to drivers and establishments. Administrators can create adjustments of two types (Additional or Discount) using predefined adjustment concepts that auto-fill default amounts, or with custom descriptions and amounts. Driver adjustments support multi-select (applying the same adjustment to multiple drivers at once) and can be filtered by hourly tag (`#ByHour#`). Establishment adjustments are filtered by business kind. Adjustments are immutable once invoiced (linked to an invoice) or paid (linked to a payroll), and soft-deleted adjustments cannot be modified. The module includes a concept management search for retrieving available adjustment templates.

## Acceptance Criteria

- [ ] RPC method `adjustments.search` accepts `reportCode`, `fromDate`, `toDate`, optional `searchValue`, and optional `showDisabled`
- [ ] `adjustments.search` with `reportCode=0` returns driver adjustments (where `userId IS NOT NULL`), joining `sysPerson` for driver name display
- [ ] `adjustments.search` with `reportCode=1` returns establishment adjustments (where `userId IS NULL`)
- [ ] `adjustments.search` with `reportCode=2` returns adjustments filtered by description matching `searchValue`
- [ ] `adjustments.search` with `reportCode=3` returns adjustments filtered by `invoiceId` matching `searchValue`
- [ ] `adjustments.search` respects `showDisabled` flag: when false or omitted, excludes soft-deleted records; when true, includes them
- [ ] RPC method `adjustments.create` accepts `adjustmentConceptId?`, `description`, `detail?`, `type` (0=Additional, 1=Discount), `amount`, `applyAt`, `userId?`, `establishmentId?`, `businessKindCode?`, `comment?`, `tag?`
- [ ] `adjustments.create` creates a driver adjustment when `userId` is provided, or an establishment adjustment when `userId` is omitted
- [ ] `adjustments.create` supports multi-select: when an array of `userIds` is provided, creates one adjustment per driver with identical parameters
- [ ] `adjustments.create` uses the adjustment concept's default amount when a `adjustmentConceptId` is provided and no explicit amount is given
- [ ] `adjustments.create` enforces that if the concept has `useBusinessKind=true` and the role is Driver, an `establishmentId` must be provided
- [ ] RPC method `adjustments.update` accepts `id`, optional `detail`, `amount`, `applyAt` and updates only the provided fields
- [ ] `adjustments.update` rejects updates if the adjustment has an `invoiceId` set (already invoiced)
- [ ] `adjustments.update` rejects updates if the adjustment has a `payrollId` set (already paid)
- [ ] `adjustments.update` rejects updates if the adjustment has `disabledAt` set (already canceled)
- [ ] RPC method `adjustments.delete` performs soft delete (sets `disabledAt`/`disabledBy`)
- [ ] `adjustments.delete` rejects deletion under the same conditions as update (invoiced, paid, or already canceled)
- [ ] RPC method `adjustments.searchConcepts` accepts optional `search` string and `activeOnly` flag, returns concept templates with default amounts
- [ ] Adjustment concepts with `tag = "#ByHour#"` are identified as hourly adjustments; driver search supports `byHour` filter
- [ ] UI provides AdjustmentEditor with role selection (radio: Driver/Establishment)
- [ ] UI provides driver search with multi-select checkmark list
- [ ] UI provides establishment dropdown filtered by business kind
- [ ] UI provides concept dropdown that auto-fills the amount field
- [ ] UI provides type selector (Additional/Discount)
- [ ] UI provides date picker for `applyAt`

## Constraints

- Adjustments are immutable once linked to an invoice (`invoiceId != NULL`) or payroll (`payrollId != NULL`); the API must reject update/delete attempts with a clear error message
- All monetary values stored as `DECIMAL(12,2)` — amount must be a positive number regardless of type (Additional/Discount); the type field determines the sign semantics
- Multi-driver creation must be atomic: if creating for 5 drivers and one fails, none are persisted
- `adjustments.search` must return results in under 1 second with proper indexing on `userId`, `establishmentId`, `invoiceId`, `disabledAt`
- Adjustment concept search is case-insensitive partial match on concept name/description

## Dependencies

- `specs/04_invoices/` — Adjustments reference invoiceId when they have been included in an invoice; the invoiced status prevents modification
- `specs/02_drivers/` — Driver lookup, `sysPerson` join for driver name display, `byHour` filter support
- `specs/02_establishments/` — Establishment lookup and business kind filtering for establishment adjustments
- `specs/00_rpc_engine/` — RPC method registration, RpcContext, and RpcError
- `specs/00_database/` — Prisma schema for adjustment, adjustment_concept models

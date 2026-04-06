# Invoice Management

## Status
- [ ] Requirement (this document)
- [ ] Design
- [ ] Implementation
- [ ] Tests

## Description

The invoice management module allows administrators to generate, search, view, and manage invoices for delivery establishments. Users can create invoices by aggregating reviewed orders within a date range for a given establishment, automatically calculating totals (amount, fee, platform fee, tip, squareUp) and assigning sequential invoice numbers. The system supports dual-list views separating invoices to pay (positive balance, red) from accounts receivable (negative balance, blue), with capabilities to mark invoices as paid, soft-delete them, and export to PDF/XLS formats.

## Acceptance Criteria

- [ ] RPC method `invoices.search` accepts optional `establishmentId`, `reportCode`, `fromDate`, `toDate` and returns invoices ordered by number ASC
- [ ] `invoices.search` with `reportCode=0` returns unpaid invoices where `paidAt IS NULL OR balance != 0`
- [ ] `invoices.search` with `reportCode=1` returns invoices where `balance < 0` (establishment owes / accounts receivable)
- [ ] `invoices.search` with `reportCode=2` returns invoices where `balance >= 0` (credit / invoices to pay)
- [ ] RPC method `invoices.getById` returns the invoice with its establishment, aggregated orders, and payment links including payment method breakdown
- [ ] RPC method `invoices.create` accepts `establishmentId`, `fromDate`, `toDate`, and optional `businessKindCode`, and generates a new invoice
- [ ] `invoices.create` assigns the next sequential invoice number for the given establishment
- [ ] `invoices.create` aggregates all reviewed orders (status 500) without an existing invoiceId in the specified date range
- [ ] `invoices.create` calculates totals: `amount`, `fee`, `feeOdin` (platform), `tip`, `squareUp` from the aggregated orders
- [ ] `invoices.create` sets `balance = amount` on the newly created invoice
- [ ] `invoices.create` updates all aggregated orders to status 600 (Invoiced) and sets their `invoiceId` to the new invoice
- [ ] `invoices.create` returns an error if no reviewed orders are found in the specified range
- [ ] RPC method `invoices.markAsPaid` sets `paidAt` to current timestamp, `paidBy` to the authenticated user, and `balance = 0`
- [ ] RPC method `invoices.delete` performs a soft delete by setting `disabledAt` and `disabledBy`
- [ ] Invoices with `balance > 0` display as "INVOICE TO PAY" (red styling) in the UI
- [ ] Invoices with `balance < 0` display as "ACCOUNT RECEIVABLE" (blue styling) in the UI
- [ ] Invoices with `balance = 0` display as settled
- [ ] UI provides dual lists: invoices to pay and accounts receivable
- [ ] UI provides PDF and XLS export buttons for invoice data
- [ ] UI provides a mark-as-paid button for individual invoices
- [ ] UI provides a delete button that triggers soft deletion
- [ ] All invoice operations exclude soft-deleted records (`disabledAt IS NULL`) unless explicitly requested

## Constraints

- Invoice numbers must be sequential per establishment with no gaps; concurrent creation for the same establishment must be serialized via database transaction with row-level locking
- All monetary values stored as `DECIMAL(12,2)` in MySQL — no floating-point arithmetic in application code
- Invoice creation must be atomic: if any order update fails, the entire operation rolls back (single Prisma transaction)
- `invoices.search` must return results in under 1 second for up to 10,000 invoices with proper indexing
- Soft-deleted invoices must never appear in search results unless a `showDisabled` flag is explicitly passed
- PDF/XLS export runs client-side from the fetched data; no server-side file generation

## Dependencies

- `specs/03_order_workflow/` — Provides order status lifecycle (status 500 = Reviewed, status 600 = Invoiced) and order aggregation fields
- `specs/02_establishments/` — Provides establishment lookup and business kind filtering
- `specs/00_rpc_engine/` — RPC method registration, RpcContext, and RpcError
- `specs/00_database/` — Prisma schema for invoice, order, establishment, and payment_invoice models

# Payment Processing

## Status
- [ ] Requirement (this document)
- [ ] Design
- [ ] Implementation
- [ ] Tests

## Description

The payment processing module enables administrators to create payments that are allocated across one or more invoices using multiple payment methods, with automatic cascade balance updates. When a payment is created, the system distributes the payment amount to specified invoices, reducing their balances accordingly and automatically marking invoices as paid when their balance reaches zero. Payment deletion reverses all balance changes in a single atomic transaction. The module supports seven payment methods (Cash, Credit Card, Debit Card, Check, Online, Zelle, Venmo) and provides three search views: full detail, grouped by establishment name, and summarized by establishment.

## Acceptance Criteria

- [ ] RPC method `payments.search` accepts `fromDate`, `toDate`, optional `establishmentName`, and optional `reportCode`
- [ ] `payments.search` with `reportCode=0` returns all payment details (individual payment records with method and invoice breakdowns)
- [ ] `payments.search` with `reportCode=1` returns payments grouped by establishment name
- [ ] `payments.search` with `reportCode=2` returns payments summarized/grouped by establishment
- [ ] RPC method `payments.create` accepts `amount`, `invoiceAllocations[{invoiceId, amount}]`, and `methods[{method, detail?, amount}]`
- [ ] `payments.create` creates the payment record, payment_invoice link records, and payment_invoice_method entries in a single transaction
- [ ] `payments.create` cascade updates: for each allocated invoice, `balance -= allocation amount`
- [ ] `payments.create` cascade updates: if an invoice's balance reaches 0 after allocation, sets `paidAt` and `paidBy` on that invoice
- [ ] `payments.create` validates that the sum of `invoiceAllocations[].amount` equals the payment `amount`
- [ ] `payments.create` validates that the sum of `methods[].amount` equals the payment `amount`
- [ ] `payments.create` rejects if any referenced invoice does not exist or is soft-deleted
- [ ] RPC method `payments.delete` performs cascade reverse: restores invoice balances (`balance += allocation`), clears `paidAt`/`paidBy` on affected invoices, and soft-deletes the payment, payment_invoice, and payment_invoice_method records
- [ ] `payments.delete` executes all operations within a single database transaction
- [ ] Payment methods supported: Cash (no detail required), Credit Card, Debit Card, Check (detail = check number), Online, Zelle, Venmo
- [ ] Check payment method requires a non-empty `detail` field (check number)
- [ ] UI provides date range search with establishment name filter
- [ ] UI displays 3 panels: payments list, payment methods breakdown, associated invoices
- [ ] All payment operations exclude soft-deleted records (`disabledAt IS NULL`)

## Constraints

- All monetary values stored as `DECIMAL(12,2)` — allocation and method totals must match the payment amount exactly (no rounding tolerance)
- Payment creation and deletion must be fully atomic via Prisma interactive transactions; partial state is never persisted
- Payment deletion must reverse ALL cascade effects: invoice balance restoration AND clearing paidAt/paidBy
- The system must handle partial payments (allocating less than the full invoice balance) correctly
- `payments.search` must return results in under 1 second for up to 5,000 payments with proper indexing
- A single payment can reference multiple invoices and multiple payment methods simultaneously

## Dependencies

- `specs/04_invoices/` — Invoice model, balance field, paidAt/paidBy fields that payments update via cascade
- `specs/02_establishments/` — Establishment name for search filtering and grouping
- `specs/00_rpc_engine/` — RPC method registration, RpcContext, and RpcError
- `specs/00_database/` — Prisma schema for payment, payment_invoice, payment_invoice_method models

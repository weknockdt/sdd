# Management Panel

## Status
- [ ] Requirement (this document)
- [ ] Design
- [ ] Implementation
- [ ] Tests

## Description

The management panel provides administrators with a centralized dashboard for financial oversight and batch operations. The overview displays aggregated totals (total to pay, total receivable, invoice count, payment count) for a configurable date range. Administrators can generate invoices in batch (iterating reviewed orders across establishments), generate payroll records from invoiced orders combined with driver adjustments, and navigate to invoice, account, and payment views via dedicated action buttons. The panel includes a footer displaying real-time "To Pay" and "Receivable" totals, and a toggle to show or hide zero-value transactions. Access is restricted to admin-role users only.

## Acceptance Criteria

- [ ] RPC method `management.overview` accepts optional `fromDate` and `toDate` and returns aggregated financial summary
- [ ] `management.overview` returns `totalToPay`: sum of all positive invoice balances (invoices to pay)
- [ ] `management.overview` returns `totalReceivable`: sum of all negative invoice balances (accounts receivable, returned as absolute value)
- [ ] `management.overview` returns `invoiceCount`: total number of active invoices in the period
- [ ] `management.overview` returns `paymentCount`: total number of active payments in the period
- [ ] RPC method `management.generateInvoices` accepts `establishmentId`, `fromDate`, `toDate`, and optional `businessKindCode`
- [ ] `management.generateInvoices` iterates reviewed orders (status 500), groups them by establishment, and generates sequential invoices per establishment
- [ ] `management.generateInvoices` reuses the invoice creation logic from `invoices.create` for each establishment group
- [ ] `management.generateInvoices` returns a summary of generated invoices (count, establishments affected, total amount)
- [ ] RPC method `management.generatePayroll` accepts `fromDate`, `toDate`, and optional `driverId`
- [ ] `management.generatePayroll` creates payroll records from invoiced orders and driver adjustments for the specified period
- [ ] `management.generatePayroll` links included adjustments to the payroll record (sets `payrollId`)
- [ ] UI provides a Management page with 3 action sections: Invoices button (opens invoice generation dialog), Accounts button (opens account view), Payments button (opens payment dialog)
- [ ] UI footer displays "To Pay" and "Receivable" totals, updated after each operation
- [ ] UI provides a "View zero-value transactions" toggle that shows/hides settled invoices and zero-balance items
- [ ] All management RPC methods are restricted to admin-role users only
- [ ] Non-admin users receive `RpcError.forbidden` when calling any management method

## Constraints

- Admin-only access enforced at both the RPC handler level (role check from JWT context) and the UI level (route guard)
- Batch invoice generation must use database transactions per establishment to ensure atomicity per invoice; a failure for one establishment must not prevent other establishments from being processed
- Payroll generation must lock adjustments (set `payrollId`) atomically within the transaction to prevent double-inclusion
- Overview aggregation queries must use indexed columns and complete in under 500ms for up to 50,000 invoices
- The management page must not expose or allow access to any data modification for non-admin roles

## Dependencies

- `specs/04_invoices/` — Invoice creation logic reused for batch generation; invoice balance fields for overview aggregation
- `specs/04_payments/` — Payment count for overview aggregation; payment dialog navigation
- `specs/04_adjustments/` — Driver adjustments included in payroll generation; adjustment payrollId linkage
- `specs/02_establishments/` — Establishment iteration for batch invoice generation
- `specs/02_drivers/` — Driver lookup for payroll generation
- `specs/01_auth_middleware/` — JWT role extraction for admin-only access control
- `specs/00_rpc_engine/` — RPC method registration, RpcContext, and RpcError
- `specs/00_database/` — Prisma schema for invoice, payment, adjustment, payroll models

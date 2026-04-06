# Payment Processing — Tests

## Test Cases

### Case 1: Create payment with single invoice and single method
- **Input:** `payments.create({ amount: 500, invoiceAllocations: [{ invoiceId: 1, amount: 500 }], methods: [{ method: "Cash", amount: 500 }] })` for invoice with balance=500
- **Expected:** Payment created. Invoice 1 balance updated from 500 to 0. Invoice 1 paidAt and paidBy set. One payment_invoice record and one payment_invoice_method record created.
- **Type:** integration

### Case 2: Create payment with multiple invoices
- **Input:** `payments.create({ amount: 800, invoiceAllocations: [{ invoiceId: 1, amount: 500 }, { invoiceId: 2, amount: 300 }], methods: [{ method: "CreditCard", amount: 800 }] })` with invoice 1 balance=500, invoice 2 balance=600
- **Expected:** Payment created. Invoice 1 balance=0 (paidAt set). Invoice 2 balance=300 (paidAt not set). Two payment_invoice records created.
- **Type:** integration

### Case 3: Create payment with multiple methods
- **Input:** `payments.create({ amount: 1000, invoiceAllocations: [{ invoiceId: 1, amount: 1000 }], methods: [{ method: "Cash", amount: 400 }, { method: "Check", detail: "12345", amount: 600 }] })`
- **Expected:** Payment created with two payment_invoice_method records: Cash 400 and Check 600 with detail "12345"
- **Type:** integration

### Case 4: Validation — allocation sum mismatch
- **Input:** `payments.create({ amount: 500, invoiceAllocations: [{ invoiceId: 1, amount: 300 }], methods: [{ method: "Cash", amount: 500 }] })`
- **Expected:** Throws `RpcError` with code -32602 (invalidParams), message "Invoice allocation total (300) does not equal payment amount (500)"
- **Type:** unit

### Case 5: Validation — method sum mismatch
- **Input:** `payments.create({ amount: 500, invoiceAllocations: [{ invoiceId: 1, amount: 500 }], methods: [{ method: "Cash", amount: 300 }] })`
- **Expected:** Throws `RpcError` with code -32602 (invalidParams), message "Payment method total (300) does not equal payment amount (500)"
- **Type:** unit

### Case 6: Validation — Check without detail
- **Input:** `payments.create({ amount: 100, invoiceAllocations: [{ invoiceId: 1, amount: 100 }], methods: [{ method: "Check", amount: 100 }] })`
- **Expected:** Throws `RpcError` with code -32602 (invalidParams), message includes "Check payment method requires a check number"
- **Type:** unit

### Case 7: Validation — non-existent invoice
- **Input:** `payments.create({ amount: 100, invoiceAllocations: [{ invoiceId: 99999, amount: 100 }], methods: [{ method: "Cash", amount: 100 }] })`
- **Expected:** Throws `RpcError` with code -32004 (notFound), message "Invoice 99999 not found"
- **Type:** integration

### Case 8: Validation — soft-deleted invoice
- **Input:** `payments.create` referencing an invoice with `disabledAt` set
- **Expected:** Throws `RpcError` with code -32004 (notFound), message indicates invoice not found
- **Type:** integration

### Case 9: Delete payment — cascade reverse
- **Input:** `payments.delete({ paymentId: 1 })` for a payment with allocations: invoice 1 = 500 (was balance 0, now should be 500), invoice 2 = 300 (was balance 0, now should be 300)
- **Expected:** Invoice 1 balance restored to 500, paidAt/paidBy cleared. Invoice 2 balance restored to 300, paidAt/paidBy cleared. Payment, payment_invoice, and payment_invoice_method records all soft-deleted.
- **Type:** integration

### Case 10: Delete payment — partial payment reverse
- **Input:** Delete a payment that only partially paid an invoice (invoice had balance 200 after payment, original balance was 500, allocation was 300)
- **Expected:** Invoice balance restored from 200 to 500. paidAt/paidBy cleared (since payment is being reversed). Payment and related records soft-deleted.
- **Type:** integration

### Case 11: Search payments — reportCode 0 (all detail)
- **Input:** `payments.search({ fromDate: "2026-01-01", toDate: "2026-01-31", reportCode: 0 })` with 3 payments in January
- **Expected:** Returns array of 3 payment records, each with allocations and methods arrays populated
- **Type:** integration

### Case 12: Search payments — reportCode 1 (by establishment name)
- **Input:** `payments.search({ fromDate: "2026-01-01", toDate: "2026-01-31", reportCode: 1 })` with payments for "Pizza Place" and "Burger Joint"
- **Expected:** Returns results grouped by establishment name: two groups with payment details nested under each
- **Type:** integration

### Case 13: Search payments — reportCode 2 (grouped by establishment)
- **Input:** `payments.search({ fromDate: "2026-01-01", toDate: "2026-01-31", reportCode: 2 })` with 5 payments across 2 establishments
- **Expected:** Returns 2 entries with establishmentName, totalAmount, and paymentCount for each
- **Type:** integration

### Case 14: Search payments — establishment name filter
- **Input:** `payments.search({ fromDate: "2026-01-01", toDate: "2026-12-31", establishmentName: "Pizza" })`
- **Expected:** Returns only payments linked to invoices for establishments whose name contains "Pizza"
- **Type:** integration

### Case 15: Search excludes soft-deleted payments
- **Input:** `payments.search({ fromDate: "2026-01-01", toDate: "2026-12-31" })` with one active and one soft-deleted payment
- **Expected:** Returns only the active payment
- **Type:** integration

### Case 16: Create payment — partial payment (does not fully pay invoice)
- **Input:** `payments.create({ amount: 200, invoiceAllocations: [{ invoiceId: 1, amount: 200 }], methods: [{ method: "Cash", amount: 200 }] })` for invoice with balance=500
- **Expected:** Invoice 1 balance updated from 500 to 300. paidAt/paidBy NOT set (balance > 0). Payment created successfully.
- **Type:** integration

### Case 17: Param validation — empty allocations array
- **Input:** `payments.create({ amount: 100, invoiceAllocations: [], methods: [{ method: "Cash", amount: 100 }] })`
- **Expected:** Throws `RpcError` with code -32602 (invalidParams), allocations array must have at least 1 item
- **Type:** unit

### Case 18: Param validation — empty methods array
- **Input:** `payments.create({ amount: 100, invoiceAllocations: [{ invoiceId: 1, amount: 100 }], methods: [] })`
- **Expected:** Throws `RpcError` with code -32602 (invalidParams), methods array must have at least 1 item
- **Type:** unit

## Edge Cases

- Multiple concurrent payments against the same invoice: Prisma's `decrement` is atomic at DB level, but the paidAt check must re-read balance after decrement to avoid race conditions
- Payment deletion when the invoice has received additional payments since: balance restoration must only add back this payment's allocation, not reset to original balance
- Payment with all seven methods simultaneously: should handle correctly with proper sum validation
- Zero-amount allocation in the array: should be rejected (all allocations must be positive)
- Invoice balance going negative after payment (overpayment): should be allowed as it creates an account receivable
- Deleting a payment that was already soft-deleted: should return error or be idempotent
- Very large number of allocations (e.g., 100 invoices in one payment): transaction must complete without timeout

## Results

| Case | Status | Date |
|------|--------|------|
| 1 | pending | |
| 2 | pending | |
| 3 | pending | |
| 4 | pending | |
| 5 | pending | |
| 6 | pending | |
| 7 | pending | |
| 8 | pending | |
| 9 | pending | |
| 10 | pending | |
| 11 | pending | |
| 12 | pending | |
| 13 | pending | |
| 14 | pending | |
| 15 | pending | |
| 16 | pending | |
| 17 | pending | |
| 18 | pending | |

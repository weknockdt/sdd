# Shared Types Package — Tests

## Test Cases

### Case 1: BusinessKindCode enum has correct values
- **Input:** Access `BusinessKindCode.ON_DEMAND`, `.EXCLUSIVE`, `.CATERING`, `.ON_ROUTE`
- **Expected:** Values are `100`, `200`, `300`, `400` respectively
- **Type:** unit

### Case 2: OrderStatus enum has correct values
- **Input:** Access `OrderStatus.PROCESSING`, `.REVIEWED`, `.INVOICED`
- **Expected:** Values are `400`, `500`, `600` respectively
- **Type:** unit

### Case 3: getCanceledStatus returns businessKindCode + 1000
- **Input:** `getCanceledStatus(BusinessKindCode.ON_DEMAND)`
- **Expected:** `1100`
- **Type:** unit

### Case 4: getCanceledStatus works for all business kinds
- **Input:** Call `getCanceledStatus` for each BusinessKindCode value (100, 200, 300, 400)
- **Expected:** Returns `1100`, `1200`, `1300`, `1400` respectively
- **Type:** unit

### Case 5: UserRole enum has correct string values
- **Input:** Access `UserRole.ADMIN`, `.RESTAURANT`, `.DRIVER`
- **Expected:** Values are `'admin'`, `'restaurant'`, `'driver'` respectively
- **Type:** unit

### Case 6: AdjustmentType enum has correct values
- **Input:** Access `AdjustmentType.ADDITIONAL`, `.DISCOUNT`
- **Expected:** Values are `0`, `1` respectively
- **Type:** unit

### Case 7: InvoiceBalanceState enum has correct values
- **Input:** Access `InvoiceBalanceState.INVOICE_TO_PAY`, `.ACCOUNT_RECEIVABLE`, `.SETTLED`
- **Expected:** Values are `'INVOICE_TO_PAY'`, `'ACCOUNT_RECEIVABLE'`, `'SETTLED'`
- **Type:** unit

### Case 8: RPC_ERRORS contains all standard JSON-RPC error codes
- **Input:** Access `RPC_ERRORS.PARSE_ERROR`, `.INVALID_REQUEST`, `.METHOD_NOT_FOUND`, `.INVALID_PARAMS`, `.INTERNAL_ERROR`
- **Expected:** Codes are `-32700`, `-32600`, `-32601`, `-32602`, `-32603`
- **Type:** unit

### Case 9: RPC_ERRORS contains custom application error codes
- **Input:** Access `RPC_ERRORS.UNAUTHORIZED`, `.FORBIDDEN`, `.NOT_FOUND`, `.CONFLICT`, `.VALIDATION_ERROR`, `.RATE_LIMITED`
- **Expected:** Codes are `-32000`, `-32001`, `-32002`, `-32003`, `-32004`, `-32005`
- **Type:** unit

### Case 10: Email Zod schema validates correct emails
- **Input:** Validate `"user@example.com"` with `emailSchema`
- **Expected:** Validation succeeds
- **Type:** unit

### Case 11: Email Zod schema rejects invalid emails
- **Input:** Validate `"not-an-email"` with `emailSchema`
- **Expected:** Validation fails with an appropriate error
- **Type:** unit

### Case 12: Password Zod schema enforces policy
- **Input:** Validate `"Ab1"` (too short), `"abcdefgh1"` (no uppercase), `"ABCDEFGH1"` (no lowercase), `"Abcdefgh"` (no number), `"Abcdefg1"` (valid)
- **Expected:** First four fail with respective error messages; last one succeeds
- **Type:** unit

### Case 13: Pagination params Zod schema validates and applies defaults
- **Input:** Validate `{}` (empty), `{ page: 1, pageSize: 20 }` (valid), `{ page: 0 }` (invalid page), `{ pageSize: 200 }` (exceeds max)
- **Expected:** Empty object applies defaults `{ page: 1, pageSize: 20 }`; valid passes; `page: 0` fails; `pageSize: 200` fails
- **Type:** unit

### Case 14: Date range Zod schema validates from <= to
- **Input:** Validate `{ from: "2025-01-01T00:00:00Z", to: "2025-01-31T00:00:00Z" }` (valid) and `{ from: "2025-02-01T00:00:00Z", to: "2025-01-01T00:00:00Z" }` (invalid, from > to)
- **Expected:** First succeeds; second fails with "from date must be before or equal to to date" message
- **Type:** unit

### Case 15: PaginatedResult generic type is correctly typed
- **Input:** Create a `PaginatedResult<{ id: string; name: string }>` and access `data[0].name`
- **Expected:** TypeScript compiles without errors; `data[0].name` is typed as `string`
- **Type:** unit

### Case 16: Package exports are accessible from @finanzas/shared
- **Input:** `import { BusinessKindCode, OrderStatus, RPC_ERRORS, emailSchema, PaginationParams } from '@finanzas/shared'`
- **Expected:** All imports resolve without TypeScript errors
- **Type:** unit

## Edge Cases

- `getCanceledStatus` called with a non-standard number (not a valid BusinessKindCode) still returns the number + 1000 (no runtime validation, type-level safety only)
- Zod password schema with unicode characters (accented letters count as lowercase/uppercase)
- Date range schema with identical `from` and `to` values (should pass — "before or equal to")
- Pagination `pageSize` of exactly 100 (boundary: should pass) and 101 (should fail)
- JSON-RPC request with `id: 0` (falsy but valid per spec) and `id: null` (notification)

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

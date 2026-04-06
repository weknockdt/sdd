# Financial Adjustments — Tests

## Test Cases

### Case 1: Search driver adjustments (reportCode=0)
- **Input:** `adjustments.search({ reportCode: 0, fromDate: "2026-01-01", toDate: "2026-01-31" })` with 3 driver adjustments and 2 establishment adjustments in January
- **Expected:** Returns 3 adjustment records, each with `userId` set, `driverName` populated from sysPerson join, ordered by applyAt
- **Type:** integration

### Case 2: Search establishment adjustments (reportCode=1)
- **Input:** `adjustments.search({ reportCode: 1, fromDate: "2026-01-01", toDate: "2026-01-31" })` with 3 driver adjustments and 2 establishment adjustments
- **Expected:** Returns 2 adjustment records with `userId = null`, `establishmentName` populated
- **Type:** integration

### Case 3: Search by description (reportCode=2)
- **Input:** `adjustments.search({ reportCode: 2, fromDate: "2026-01-01", toDate: "2026-12-31", searchValue: "overtime" })` with adjustments described as "Overtime Pay", "Regular Pay", "Overtime Bonus"
- **Expected:** Returns 2 adjustments matching "overtime" (case-insensitive partial match)
- **Type:** integration

### Case 4: Search by invoiceId (reportCode=3)
- **Input:** `adjustments.search({ reportCode: 3, fromDate: "2026-01-01", toDate: "2026-12-31", searchValue: "42" })`
- **Expected:** Returns all adjustments with `invoiceId = 42`
- **Type:** integration

### Case 5: Search excludes disabled when showDisabled=false
- **Input:** `adjustments.search({ reportCode: 0, fromDate: "2026-01-01", toDate: "2026-12-31", showDisabled: false })` with one active and one soft-deleted driver adjustment
- **Expected:** Returns only the active adjustment
- **Type:** integration

### Case 6: Search includes disabled when showDisabled=true
- **Input:** `adjustments.search({ reportCode: 0, fromDate: "2026-01-01", toDate: "2026-12-31", showDisabled: true })` with one active and one soft-deleted driver adjustment
- **Expected:** Returns both adjustments, the disabled one with `disabledAt` set
- **Type:** integration

### Case 7: Create driver adjustment — single driver
- **Input:** `adjustments.create({ description: "Bonus", type: 0, amount: 50, applyAt: "2026-02-15T00:00:00Z", userId: 10 })`
- **Expected:** Returns array with 1 adjustment: userId=10, description="Bonus", type=0, amount=50, applyAt set
- **Type:** integration

### Case 8: Create driver adjustment — multi-select
- **Input:** `adjustments.create({ description: "Weekend Bonus", type: 0, amount: 25, applyAt: "2026-02-15T00:00:00Z", userIds: [10, 11, 12] })`
- **Expected:** Returns array with 3 adjustments, one per driver, each with amount=25 and same description
- **Type:** integration

### Case 9: Create establishment adjustment
- **Input:** `adjustments.create({ description: "Late fee", type: 0, amount: 100, applyAt: "2026-02-01T00:00:00Z", establishmentId: 5, businessKindCode: "RESTAURANT" })`
- **Expected:** Returns array with 1 adjustment: userId=null, establishmentId=5, businessKindCode="RESTAURANT"
- **Type:** integration

### Case 10: Create with concept — auto-fills defaults
- **Input:** `adjustments.create({ adjustmentConceptId: 1, description: "Fuel Surcharge", applyAt: "2026-02-01T00:00:00Z", userId: 10 })` where concept 1 has defaultAmount=15, type=0
- **Expected:** Returns adjustment with amount=15, type=0 (from concept defaults)
- **Type:** integration

### Case 11: Create with concept — explicit amount overrides default
- **Input:** `adjustments.create({ adjustmentConceptId: 1, description: "Fuel Surcharge", amount: 25, type: 0, applyAt: "2026-02-01T00:00:00Z", userId: 10 })` where concept 1 has defaultAmount=15
- **Expected:** Returns adjustment with amount=25 (explicit override, not the concept default of 15)
- **Type:** integration

### Case 12: Create with concept useBusinessKind — driver must have establishment
- **Input:** `adjustments.create({ adjustmentConceptId: 2, description: "Area Fee", type: 0, amount: 10, applyAt: "2026-02-01T00:00:00Z", userId: 10 })` where concept 2 has `useBusinessKind=true`
- **Expected:** Throws `RpcError` with code -32602 (invalidParams), message "Establishment is required for this concept"
- **Type:** integration

### Case 13: Update adjustment — success
- **Input:** `adjustments.update({ id: 1, amount: 75, detail: "Updated detail" })` for an adjustment with no invoiceId, no payrollId, no disabledAt
- **Expected:** Returns updated adjustment with amount=75 and detail="Updated detail", other fields unchanged
- **Type:** integration

### Case 14: Update adjustment — rejected (invoiced)
- **Input:** `adjustments.update({ id: 2, amount: 100 })` for an adjustment with `invoiceId = 5`
- **Expected:** Throws `RpcError` with code -32003 (forbidden), message "Adjustment cannot be modified: already invoiced"
- **Type:** integration

### Case 15: Update adjustment — rejected (paid via payroll)
- **Input:** `adjustments.update({ id: 3, amount: 100 })` for an adjustment with `payrollId = 8`
- **Expected:** Throws `RpcError` with code -32003 (forbidden), message "Adjustment cannot be modified: already paid via payroll"
- **Type:** integration

### Case 16: Update adjustment — rejected (canceled)
- **Input:** `adjustments.update({ id: 4, amount: 100 })` for an adjustment with `disabledAt` set
- **Expected:** Throws `RpcError` with code -32003 (forbidden), message "Adjustment cannot be modified: already canceled"
- **Type:** integration

### Case 17: Delete adjustment — success
- **Input:** `adjustments.delete({ id: 1 })` as user 5, for a mutable adjustment
- **Expected:** Adjustment updated: `disabledAt` set, `disabledBy` = 5. No longer appears in search (showDisabled=false).
- **Type:** integration

### Case 18: Delete adjustment — rejected (invoiced)
- **Input:** `adjustments.delete({ id: 2 })` for an adjustment with `invoiceId` set
- **Expected:** Throws `RpcError` with code -32003 (forbidden), same message as update rejection
- **Type:** integration

### Case 19: Search concepts — all active
- **Input:** `adjustments.searchConcepts({ activeOnly: true })` with 5 concepts (3 active, 2 inactive)
- **Expected:** Returns 3 active concepts with id, name, description, defaultAmount, type, tag, useBusinessKind
- **Type:** integration

### Case 20: Search concepts — by name
- **Input:** `adjustments.searchConcepts({ search: "fuel" })` with concepts "Fuel Surcharge", "Fuel Tax", "Mileage"
- **Expected:** Returns 2 concepts matching "fuel" (case-insensitive)
- **Type:** integration

### Case 21: Multi-driver creation — atomicity
- **Input:** `adjustments.create({ description: "Bonus", type: 0, amount: 50, applyAt: "2026-02-15T00:00:00Z", userIds: [10, 11, 99999] })` where userId 99999 does not exist
- **Expected:** Throws error. No adjustments created for any driver (transaction rolled back).
- **Type:** integration

### Case 22: Param validation — invalid reportCode
- **Input:** `adjustments.search({ reportCode: 5, fromDate: "2026-01-01", toDate: "2026-01-31" })`
- **Expected:** Throws `RpcError` with code -32602 (invalidParams)
- **Type:** unit

### Case 23: Param validation — invalid type
- **Input:** `adjustments.create({ description: "Test", type: 3, amount: 10, applyAt: "2026-01-01T00:00:00Z" })`
- **Expected:** Throws `RpcError` with code -32602 (invalidParams), type must be 0 or 1
- **Type:** unit

## Edge Cases

- Creating an adjustment with both `userId` and `userIds` provided: `userIds` takes precedence, `userId` is ignored
- Creating an adjustment with neither `userId`/`userIds` nor `establishmentId`: should fail validation (must target a driver or establishment)
- Concept with `#ByHour#` tag: the tag is stored on the adjustment for downstream filtering but does not affect creation logic
- Adjustment with zero amount: rejected by Zod schema (amount must be positive)
- Updating only `applyAt` without changing amount or detail: should succeed and only modify the date
- Search with date range where `fromDate > toDate`: should return empty results
- Soft-deleting an adjustment and then attempting to soft-delete again: should return the "already canceled" error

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
| 19 | pending | |
| 20 | pending | |
| 21 | pending | |
| 22 | pending | |
| 23 | pending | |

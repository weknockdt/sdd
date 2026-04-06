# Fee Calculator Engine — Tests

## Test Cases

### Case 1: BK 100 — Standard On-Demand fee calculation
- **Input:** `calculateFees({ businessKindCode: 100, orderMiles: 3, extraMilesEstablishment: 0, extraMilesDriver: 0, isOnlinePayment: false, isReposition: false, orderFixed: false, totalTips: 0, totalPayments: 25, qtyMeals: 1, cateringPersons: 0 }, { fee: 8.50, feeDriver: 5.00, ... })`
- **Expected:** `{ feeOrder: 8.50, feeOrderDriver: 5.00, feeKK: 3.50, compensation: 0, feeOutTown: 0 }`
- **Type:** unit

### Case 2: BK 100 — Online payment uses feeOnline
- **Input:** Same as Case 1 but `isOnlinePayment: true`, `config.feeOnline: 9.50`
- **Expected:** `{ feeOrder: 9.50, feeOrderDriver: 5.00, feeKK: 4.50 }`
- **Type:** unit

### Case 3: BK 100 — Reposition uses feeReposition
- **Input:** Same as Case 1 but `isReposition: true`, `config.feeReposition: 6.00`
- **Expected:** `{ feeOrder: 6.00, feeOrderDriver: 5.00, feeKK: 1.00 }`
- **Type:** unit

### Case 4: BK 200 — Exclusive with extra miles
- **Input:** `calculateFees({ businessKindCode: 200, extraMilesEstablishment: 3, extraMilesDriver: 2, ... }, { fee: 10.00, feeDriver: 6.00, extraMilesEstablishmentPrice: 1.50, extraMilesDriverPrice: 1.00, ... })`
- **Expected:** `{ feeOrder: 14.50 (10+3*1.50), feeOrderDriver: 8.00 (6+2*1.00), feeKK: 6.50, extraMilesEstablishmentAmount: 4.50, extraMilesDriverAmount: 2.00 }`
- **Type:** unit

### Case 5: BK 300 — Catering person-based pricing
- **Input:** `calculateFees({ businessKindCode: 300, cateringPersons: 75, orderFixed: false, ... }, { cateringPersonActive: true, feeCateringPerson: 200.00, configuredQty: 50, personAdditional: 5.00, feeDriver: 80.00, ... })`
- **Expected:** `{ feeOrder: 325.00 (200 + (75-50)*5), feeOrderDriver: 80.00, feeKK: 245.00, compensation: 0 }`
- **Type:** unit

### Case 6: BK 300 — Catering person-based with fewer than configured qty
- **Input:** Same as Case 5 but `cateringPersons: 30` (below configuredQty of 50)
- **Expected:** `{ feeOrder: 200.00 (no additional, max(0, 30-50) = 0), feeOrderDriver: 80.00, feeKK: 120.00 }`
- **Type:** unit

### Case 7: BK 300 — Catering brake-based pricing (matching range)
- **Input:** `calculateFees({ businessKindCode: 300, totalPayments: 500, orderFixed: false, ... }, { cateringBrakeActive: true, brakeTable: [{ amountFrom: 0, amountTo: 300, feeBrake: 50, feeDriverBrake: 30, ... }, { amountFrom: 301, amountTo: 700, feeBrake: 80, feeDriverBrake: 50, ... }], feeDriver: 40, ... })`
- **Expected:** `{ feeOrder: 80.00, feeOrderDriver: 50.00, feeKK: 30.00 }` (matches second brake range)
- **Type:** unit

### Case 8: BK 300 — Catering brake-based out of range (percentage fallback)
- **Input:** Same config as Case 7 but `totalPayments: 1000` (exceeds all brake ranges). Last brake has `feePercentage: 12, feeDriverPercentage: 8`.
- **Expected:** `{ feeOrder: 120.00 (1000*12%), feeOrderDriver: 80.00 (1000*8%), feeKK: 40.00 }`
- **Type:** unit

### Case 9: BK 300 — Catering with orderFixed uses feeDriverMinimum
- **Input:** `calculateFees({ businessKindCode: 300, orderFixed: true, cateringPersons: 50, totalTips: 0, ... }, { cateringPersonActive: true, feeCateringPerson: 200, configuredQty: 50, personAdditional: 5, feeDriverMinimum: 100, minimumEarning: 150, ... })`
- **Expected:** `{ feeDriverBase: 100, compensation: 50 (150 - (100+0)), feeOrderDriver: 150 (100+50+0) }`
- **Type:** unit

### Case 10: BK 400 — On-Route basic fee
- **Input:** `calculateFees({ businessKindCode: 400, orderMiles: 5, extraMilesEstablishment: 1, extraMilesDriver: 0, orderFixed: false, ... }, { fee: 12.00, feeDriver: 7.00, extraMilesEstablishmentPrice: 2.00, distanceOutTown: 10, ... })`
- **Expected:** `{ feeOrder: 14.00 (12+1*2), feeOrderDriver: 7.00, feeKK: 7.00, feeOutTown: 0 }`
- **Type:** unit

### Case 11: BK 400 — On-Route with out-of-town surcharge
- **Input:** `calculateFees({ businessKindCode: 400, orderMiles: 25, extraMilesEstablishment: 0, extraMilesDriver: 0, orderFixed: false, ... }, { fee: 12.00, feeDriver: 7.00, distanceOutTown: 10, feeOutTown: 5.00, ... })`
- **Expected:** `factor = ceil((25-10)/10) = 2`, `feeOutTown: 10.00 (2*5)`, `{ feeOrder: 12.00, feeOutTown: 10.00 }`
- **Type:** unit

### Case 12: BK 400 — On-Route out-of-town edge case (exact boundary)
- **Input:** `orderMiles: 10, distanceOutTown: 10`
- **Expected:** `feeOutTown: 0` (not greater than distanceOutTown, equals it)
- **Type:** unit

### Case 13: BK 400 — On-Route out-of-town just over boundary
- **Input:** `orderMiles: 11, distanceOutTown: 10`
- **Expected:** `factor = ceil((11-10)/10) = 1`, `feeOutTown: 5.00 (1*5)`
- **Type:** unit

### Case 14: Compensation — BK 300 with orderFixed, tips below minimum
- **Input:** `calculateFees({ businessKindCode: 300, orderFixed: true, totalTips: 20, cateringPersons: 50, ... }, { cateringPersonActive: true, feeCateringPerson: 200, configuredQty: 50, feeDriverMinimum: 60, minimumEarning: 100, ... })`
- **Expected:** `feeTemp = 60+20 = 80 < 100`, `compensation: 20`, `feeOrderDriver: 80 (60+20+0)`
- **Type:** unit

### Case 15: Compensation — BK 400 with orderFixed, tips exceed minimum
- **Input:** `calculateFees({ businessKindCode: 400, orderFixed: true, totalTips: 100, orderMiles: 5, ... }, { fee: 12, feeDriverMinimum: 60, minimumEarning: 100, ... })`
- **Expected:** `feeTemp = 60+100 = 160 >= 100`, `compensation: 0`, `feeOrderDriver: 60`
- **Type:** unit

### Case 16: Compensation — BK 100 never applies (not orderFixed eligible)
- **Input:** `calculateFees({ businessKindCode: 100, orderFixed: true, totalTips: 0, ... }, { fee: 8, feeDriver: 5, minimumEarning: 100, ... })`
- **Expected:** `compensation: 0` (BK 100 never gets compensation regardless of orderFixed)
- **Type:** unit

### Case 17: FeeKK calculation
- **Input:** Any calculation resulting in feeOrder=15.00, feeOrderDriver=9.50
- **Expected:** `feeKK: 5.50`
- **Type:** unit

### Case 18: round2 precision
- **Input:** `round2(0.1 + 0.2)`, `round2(1.005)`, `round2(10.255)`
- **Expected:** `0.3`, `1.01`, `10.26` (matching Java BigDecimal HALF_UP)
- **Type:** unit

### Case 19: normalizeBillingConfig with null input
- **Input:** `normalizeBillingConfig(null, 100)`
- **Expected:** All numeric fields are 0, all boolean fields are false, brakeTable is empty array
- **Type:** unit

### Case 20: normalizeBillingConfig with partial input
- **Input:** `normalizeBillingConfig({ fee: 10, feeDriver: 5 }, 100)`
- **Expected:** `fee: 10, feeDriver: 5`, all other numeric fields 0
- **Type:** unit

### Case 21: Unknown business kind code
- **Input:** `calculateFees({ businessKindCode: 999, ... }, config)`
- **Expected:** Throws Error with message "Unknown business kind: 999"
- **Type:** unit

### Case 22: All zero inputs
- **Input:** `calculateFees({ businessKindCode: 100, all fields 0 or false }, { all fields 0 })`
- **Expected:** All output fields are 0 (no errors, no NaN)
- **Type:** unit

### Case 23: BK 300 — Brake table empty
- **Input:** `calculateFees({ businessKindCode: 300, ... }, { cateringBrakeActive: true, brakeTable: [], ... })`
- **Expected:** `feeOrder: 0, feeOrderDriver: 0` (no brake entry found, no last entry for percentage fallback)
- **Type:** unit

### Case 24: Negative feeKK (driver fee exceeds order fee)
- **Input:** Scenario where feeOrderDriver > feeOrder due to compensation
- **Expected:** `feeKK` is negative (this is valid and indicates the platform subsidizes the driver)
- **Type:** unit

### Case 25: BK 200 shares calculation with BK 100
- **Input:** Identical inputs for BK 100 and BK 200
- **Expected:** Identical output (both use calculateStandardFees)
- **Type:** unit

## Edge Cases

- Floating-point accumulation: chaining 10+ additions of $0.01 values must still round correctly to 2 decimals
- Brake table with overlapping ranges: first matching range wins (legacy behavior)
- distanceOutTown of 0: must not cause division by zero in out-of-town factor calculation
- Negative orderMiles: should be treated as 0 (no negative distances)
- cateringPersons of 0 with person-based pricing: feeOrder should be feeCateringPerson (0 additional since max(0, 0-configuredQty))
- Very large numbers: totalPayments of 999,999.99 should not overflow or lose precision
- Both cateringPersonActive and cateringBrakeActive true: person-based takes precedence (legacy behavior, checked first in if/else chain)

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
| 24 | pending | |
| 25 | pending | |

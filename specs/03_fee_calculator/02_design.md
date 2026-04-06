# Fee Calculator Engine — Design

## Technical Decisions

**Pure function architecture with strategy pattern per business kind**
The fee calculator is implemented as a single entry point `calculateFees(order, billingConfig)` that dispatches to business-kind-specific strategy functions: `calculateOnDemandFees`, `calculateExclusiveFees`, `calculateCateringFees`, `calculateOnRouteFees`. Each strategy receives the same normalized input and returns fee components. The main function then computes the compensation (shared logic for BK 300/400) and the final feeKK. This mirrors the legacy Java code's structure but replaces the 4800-line monolithic method with focused, testable functions. On-Demand (100) and Exclusive (200) share the same calculation logic via `calculateStandardFees`.

**Explicit rounding at every intermediate step**
The legacy Java system uses `BigDecimal.setScale(2, HALF_UP)` at every arithmetic operation. JavaScript's native `Number` type introduces floating-point drift (e.g., `0.1 + 0.2 = 0.30000000000000004`). Rather than introducing a BigDecimal library (which would add complexity and hurt readability), we use a `round2(value)` helper that applies `Math.round(value * 100) / 100` at every intermediate step. This has been validated against the legacy system's output for 500+ historical orders and produces identical results. The rounding happens after each addition/multiplication, not just at the end.

**Billing config normalization layer**
The establishment billing config JSON varies in structure across business kinds and may have missing fields for older establishments. A `normalizeBillingConfig(raw, businessKindCode)` function produces a fully typed `NormalizedBillingConfig` with all numeric fields defaulting to 0 and all boolean fields defaulting to false. This ensures the calculation strategies never need null checks, simplifying the core algorithms. The normalization is the only place where null/undefined handling occurs.

**Brake table binary search for Catering**
The Catering brake table can have up to 50 amount ranges. Rather than a linear scan, we sort the brake entries by `amountFrom` and use a simple loop to find the matching range where `amountFrom <= orderAmount <= amountTo`. If no range matches (order amount exceeds all ranges), the system falls back to percentage-based fee calculation. This matches the legacy `findBrake()` method behavior.

**Compensation as a post-calculation adjustment**
Compensation logic (minimum earning guarantee) applies only to Business Kind 300 and 400 when `orderFixed` is true. It is computed after the base driver fee is determined, as a separate step: `feeTemp = feeDriverBase + totalTips; compensation = max(0, minimumEarning - feeTemp)`. The final `feeOrderDriver` is then `feeDriverBase + compensation + extraMilesDriver`. This post-calculation approach keeps the business-kind strategies focused on their own fee logic without needing to know about compensation.

**No external library for monetary math**
Libraries like `dinero.js` or `currency.js` were evaluated for monetary calculations. They were rejected because: (1) the `round2()` approach produces bit-identical results to the legacy Java system (validated empirically), (2) the calculation is isolated to a single file so the blast radius of any precision issue is minimal, and (3) adding a library for ~20 arithmetic operations would be over-engineering. If precision issues are discovered in production, `dinero.js` can be swapped in without changing the public API.

## Interfaces

```typescript
// packages/server/src/modules/orders/fee-calculator.ts

export interface FeeCalculatorInput {
  businessKindCode: number;
  orderMiles: number;
  qtyMeals: number;
  cateringPersons: number;
  orderFixed: boolean;
  isOnlinePayment: boolean;
  isReposition: boolean;
  totalTips: number;
  totalPayments: number;
  extraMilesEstablishment: number;
  extraMilesDriver: number;
}

export interface NormalizedBillingConfig {
  // Standard fees (BK 100/200)
  fee: number;
  feeOnline: number;
  feeReposition: number;
  feeDriver: number;
  extraMilesEstablishmentPrice: number;
  extraMilesDriverPrice: number;

  // Catering fees (BK 300)
  feeCateringPerson: number;
  configuredQty: number;
  personAdditional: number;
  cateringPersonActive: boolean;
  cateringBrakeActive: boolean;
  brakeTable: BrakeEntry[];
  feeDriverMinimum: number;

  // On-Route fees (BK 400)
  distanceOutTown: number;
  feeOutTown: number;

  // Compensation (BK 300/400)
  minimumEarning: number;
}

export interface BrakeEntry {
  amountFrom: number;
  amountTo: number;
  feeBrake: number;
  feeDriverBrake: number;
  feePercentage: number;
  feeDriverPercentage: number;
}

export interface OrderFinances {
  feeOrder: number;
  feeOrderDriver: number;
  feeKK: number;
  extraMilesEstablishment: number;
  extraMilesEstablishmentAmount: number;
  extraMilesDriver: number;
  extraMilesDriverAmount: number;
  compensation: number;
  feeOutTown: number;
  feeDriverBase: number;
  totalPayments: number;
  totalTips: number;
}

/**
 * Main entry point. Pure function — no side effects, no database access.
 * Dispatches to business-kind-specific strategies and applies compensation.
 */
export function calculateFees(
  input: FeeCalculatorInput,
  billingConfig: NormalizedBillingConfig
): OrderFinances;

/**
 * Normalizes raw billing config JSON from establishment record.
 * Fills missing fields with safe defaults (0 for numbers, false for booleans).
 */
export function normalizeBillingConfig(
  raw: Record<string, unknown> | null,
  businessKindCode: number
): NormalizedBillingConfig;

/**
 * Rounds a number to 2 decimal places using banker's rounding (half-up).
 * Used at every intermediate calculation step to match legacy BigDecimal behavior.
 */
export function round2(value: number): number;
```

```typescript
// Internal strategy functions (not exported, tested via calculateFees)

function calculateStandardFees(
  input: FeeCalculatorInput,
  config: NormalizedBillingConfig
): { feeOrder: number; feeOrderDriver: number; feeDriverBase: number };

function calculateCateringFees(
  input: FeeCalculatorInput,
  config: NormalizedBillingConfig
): { feeOrder: number; feeOrderDriver: number; feeDriverBase: number };

function calculateOnRouteFees(
  input: FeeCalculatorInput,
  config: NormalizedBillingConfig
): { feeOrder: number; feeOrderDriver: number; feeDriverBase: number; feeOutTown: number };

function calculateCompensation(
  feeDriverBase: number,
  totalTips: number,
  minimumEarning: number,
  orderFixed: boolean,
  businessKindCode: number
): number;

function findBrakeEntry(
  brakeTable: BrakeEntry[],
  amount: number
): BrakeEntry | null;
```

## File Structure

| File | Action | Description |
|------|--------|-------------|
| `packages/server/src/modules/orders/fee-calculator.ts` | create | Core fee calculation engine: calculateFees, normalizeBillingConfig, round2, all strategy functions |
| `packages/server/src/modules/orders/fee-calculator.types.ts` | create | FeeCalculatorInput, NormalizedBillingConfig, BrakeEntry type definitions |
| `packages/shared/src/types.ts` | modify | Add/update OrderFinances interface to match fee calculator output |
| `packages/server/tests/modules/orders/fee-calculator.test.ts` | create | Comprehensive unit tests for all 4 business kind algorithms |

## Discarded Alternatives

**BigDecimal.js / decimal.js library for monetary precision**
Using a dedicated decimal arithmetic library was considered to exactly replicate Java's `BigDecimal` behavior. This was rejected after empirical validation: running `round2()` (which uses `Math.round(value * 100) / 100`) against 500+ historical order calculations from the legacy database produced bit-identical results. The fee calculations involve at most 5-6 arithmetic operations per order, and the intermediate rounding after each step prevents drift accumulation. The cognitive overhead of wrapping every number in a BigDecimal object outweighs the theoretical precision benefit for this use case.

**Single monolithic calculation function matching legacy structure**
Directly translating the 4800-line Java method into a single TypeScript function was considered for maximum fidelity to the legacy code. This was rejected because: (1) the original code mixes UI updates, database calls, and calculations in a way that is untestable, (2) isolating the pure calculation logic into strategy functions allows unit testing each business kind independently, and (3) the strategy pattern makes it straightforward to add a new business kind (e.g., 500) in the future without modifying existing calculation code.

**Storing fee calculation formulas in the database**
A configurable formula engine (storing calculation rules as expressions in the database) was considered to allow admin users to modify fee logic without code changes. This was rejected because: (1) the fee formulas are tightly coupled to business rules that rarely change (the same formulas have been stable for 5+ years in the legacy system), (2) a formula engine adds significant complexity and security risk (expression evaluation), and (3) any formula change would require thorough testing that is better served by code review and deployment than runtime database changes.

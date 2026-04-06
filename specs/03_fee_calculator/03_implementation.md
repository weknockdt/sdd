# Fee Calculator Engine — Implementation

## Status
`pending`

## Modified Files

| File | Status | Notes |
|------|--------|-------|
| `packages/server/src/modules/orders/fee-calculator.ts` | pending | Core engine: calculateFees, normalizeBillingConfig, round2, strategies |
| `packages/server/src/modules/orders/fee-calculator.types.ts` | pending | FeeCalculatorInput, NormalizedBillingConfig, BrakeEntry types |
| `packages/shared/src/types.ts` | pending | Update OrderFinances interface |
| `packages/server/tests/modules/orders/fee-calculator.test.ts` | pending | Unit tests for all business kinds |

## Implementation Notes

### Step 1: Type definitions
Create `packages/server/src/modules/orders/fee-calculator.types.ts` with FeeCalculatorInput, NormalizedBillingConfig, BrakeEntry as defined in design.

### Step 2: round2 helper
```typescript
export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
```

### Step 3: normalizeBillingConfig
```typescript
export function normalizeBillingConfig(
  raw: Record<string, unknown> | null,
  businessKindCode: number
): NormalizedBillingConfig {
  const r = raw ?? {};
  const num = (key: string) => typeof r[key] === 'number' ? r[key] as number : 0;
  const bool = (key: string) => typeof r[key] === 'boolean' ? r[key] as boolean : false;
  const arr = (key: string) => Array.isArray(r[key]) ? r[key] as BrakeEntry[] : [];

  return {
    fee: num('fee'),
    feeOnline: num('feeOnline'),
    feeReposition: num('feeReposition'),
    feeDriver: num('feeDriver'),
    extraMilesEstablishmentPrice: num('extraMilesEstablishmentPrice'),
    extraMilesDriverPrice: num('extraMilesDriverPrice'),
    feeCateringPerson: num('feeCateringPerson'),
    configuredQty: num('configuredQty'),
    personAdditional: num('personAdditional'),
    cateringPersonActive: bool('cateringPersonActive'),
    cateringBrakeActive: bool('cateringBrakeActive'),
    brakeTable: arr('brakeTable'),
    feeDriverMinimum: num('feeDriverMinimum'),
    distanceOutTown: num('distanceOutTown'),
    feeOutTown: num('feeOutTown'),
    minimumEarning: num('minimumEarning'),
  };
}
```

### Step 4: Business Kind 100/200 — Standard fees
```typescript
function calculateStandardFees(input: FeeCalculatorInput, config: NormalizedBillingConfig) {
  // Base fee selection
  let feeOrder = config.fee;
  if (input.isOnlinePayment) feeOrder = config.feeOnline;
  if (input.isReposition) feeOrder = config.feeReposition;

  // Extra miles
  const extraMilesEstAmount = round2(input.extraMilesEstablishment * config.extraMilesEstablishmentPrice);
  const extraMilesDriverAmount = round2(input.extraMilesDriver * config.extraMilesDriverPrice);

  feeOrder = round2(feeOrder + extraMilesEstAmount);
  const feeOrderDriver = round2(config.feeDriver + extraMilesDriverAmount);

  return { feeOrder, feeOrderDriver, feeDriverBase: config.feeDriver, extraMilesEstAmount, extraMilesDriverAmount };
}
```

### Step 5: Business Kind 300 — Catering fees
```typescript
function calculateCateringFees(input: FeeCalculatorInput, config: NormalizedBillingConfig) {
  let feeOrder = 0;
  let feeOrderDriver = 0;
  const feeDriverBase = input.orderFixed ? config.feeDriverMinimum : config.feeDriver;

  if (config.cateringPersonActive) {
    // Person-based pricing
    const extraPersons = Math.max(0, input.cateringPersons - config.configuredQty);
    feeOrder = round2(config.feeCateringPerson + extraPersons * config.personAdditional);
    feeOrderDriver = feeDriverBase;
  } else if (config.cateringBrakeActive) {
    // Brake-based pricing
    const brake = findBrakeEntry(config.brakeTable, input.totalPayments);
    if (brake) {
      feeOrder = brake.feeBrake;
      feeOrderDriver = brake.feeDriverBrake;
    } else {
      // Out of range: percentage-based fallback
      const lastBrake = config.brakeTable[config.brakeTable.length - 1];
      if (lastBrake) {
        feeOrder = round2(input.totalPayments * lastBrake.feePercentage / 100);
        feeOrderDriver = round2(input.totalPayments * lastBrake.feeDriverPercentage / 100);
      }
    }
  }

  return { feeOrder, feeOrderDriver, feeDriverBase };
}
```

### Step 6: Business Kind 400 — On-Route fees
```typescript
function calculateOnRouteFees(input: FeeCalculatorInput, config: NormalizedBillingConfig) {
  const extraMilesEstAmount = round2(input.extraMilesEstablishment * config.extraMilesEstablishmentPrice);
  const feeOrder = round2(config.fee + extraMilesEstAmount);
  const feeDriverBase = input.orderFixed ? config.feeDriverMinimum : config.feeDriver;

  // Out-of-town surcharge
  let feeOutTown = 0;
  if (config.distanceOutTown > 0 && input.orderMiles > config.distanceOutTown) {
    const factor = Math.ceil((input.orderMiles - config.distanceOutTown) / config.distanceOutTown);
    feeOutTown = round2(factor * config.feeOutTown);
  }

  const extraMilesDriverAmount = round2(input.extraMilesDriver * config.extraMilesDriverPrice);
  const feeOrderDriver = round2(feeDriverBase + extraMilesDriverAmount);

  return { feeOrder, feeOrderDriver, feeDriverBase, feeOutTown, extraMilesEstAmount, extraMilesDriverAmount };
}
```

### Step 7: Compensation logic
```typescript
function calculateCompensation(
  feeDriverBase: number, totalTips: number,
  minimumEarning: number, orderFixed: boolean,
  businessKindCode: number
): number {
  // Only BK 300/400 with orderFixed
  if (!(businessKindCode === 300 || businessKindCode === 400) || !orderFixed) return 0;
  const feeTemp = round2(feeDriverBase + totalTips);
  if (feeTemp < minimumEarning) return round2(minimumEarning - feeTemp);
  return 0;
}
```

### Step 8: Main calculateFees orchestrator
```typescript
export function calculateFees(input: FeeCalculatorInput, config: NormalizedBillingConfig): OrderFinances {
  let result;
  switch (input.businessKindCode) {
    case 100: case 200: result = calculateStandardFees(input, config); break;
    case 300: result = calculateCateringFees(input, config); break;
    case 400: result = calculateOnRouteFees(input, config); break;
    default: throw new Error(`Unknown business kind: ${input.businessKindCode}`);
  }

  const compensation = calculateCompensation(
    result.feeDriverBase, input.totalTips,
    config.minimumEarning, input.orderFixed, input.businessKindCode
  );

  // Apply compensation to driver fee for BK 300/400
  let finalDriverFee = result.feeOrderDriver;
  if (compensation > 0) {
    finalDriverFee = round2(result.feeDriverBase + compensation + (result.extraMilesDriverAmount ?? 0));
  }

  const feeKK = round2(result.feeOrder - finalDriverFee);

  return {
    feeOrder: result.feeOrder,
    feeOrderDriver: finalDriverFee,
    feeKK,
    extraMilesEstablishment: input.extraMilesEstablishment,
    extraMilesEstablishmentAmount: result.extraMilesEstAmount ?? 0,
    extraMilesDriver: input.extraMilesDriver,
    extraMilesDriverAmount: result.extraMilesDriverAmount ?? 0,
    compensation,
    feeOutTown: result.feeOutTown ?? 0,
    feeDriverBase: result.feeDriverBase,
    totalPayments: input.totalPayments,
    totalTips: input.totalTips,
  };
}
```

### Step 9: Validate
- Run `npx tsc --noEmit` to confirm types
- Run fee calculator unit tests against legacy test vectors

## Changelog

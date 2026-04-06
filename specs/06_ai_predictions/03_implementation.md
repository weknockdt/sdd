# AI Predictions — Implementation

## Status
`pending`

## Modified Files

| File | Status | Notes |
|------|--------|-------|
| `packages/shared/src/validation/ai.ts` | pending | Add prediction schemas and discriminated union |
| `packages/shared/src/types/ai.ts` | pending | Add prediction result interfaces |
| `packages/server/src/modules/ai/predictions.service.ts` | pending | PredictionsService implementation |
| `packages/server/src/modules/ai/predictions.handlers.ts` | pending | RPC handler with validation and auth |
| `packages/server/src/modules/ai/index.ts` | pending | Add predict exports |
| `packages/server/src/index.ts` | pending | Register predict handler in ai module |
| `packages/client/src/pages/ai/PredictionsWidget.tsx` | pending | Predictions dashboard widget |
| `packages/client/src/pages/ai/DemandHeatmap.tsx` | pending | Heatmap visualization |
| `packages/client/src/pages/ai/DriverSuggestionList.tsx` | pending | Driver ranking list |
| `packages/client/src/pages/ai/AIAssistantPage.tsx` | pending | Add predictions section |

## Implementation Notes

### Step 1: Shared types and validation
Append to `packages/shared/src/types/ai.ts`:
- `DemandPrediction`, `DemandForecastResult`, `DriverSuggestion`, `DriverAssignmentResult`, `FeeRecommendationItem`, `FeeRecommendationResult`, `PredictionResult` union type

Append to `packages/shared/src/validation/ai.ts`:
- `demandForecastParamsSchema`: optional `establishmentId`
- `driverAssignmentParamsSchema`: optional `orderId`, `establishmentId`, `destinationZone`, `scheduledTime`
- `feeRecommendationParamsSchema`: required `establishmentId`
- `aiPredictSchema`: Zod discriminated union on `type` field with the three variants

### Step 2: Predictions service — data gatherers
Create `packages/server/src/modules/ai/predictions.service.ts`:

**Demand forecast data gathering:**
```typescript
// const DEMAND_FORECAST_WINDOW_DAYS = 90;
// const fromDate = new Date(Date.now() - DEMAND_FORECAST_WINDOW_DAYS * 24 * 60 * 60 * 1000);
// Query: prisma.$queryRaw to get orders grouped by establishmentId, DAYOFWEEK(date), HOUR(date)
//   with COUNT(*) as orderCount, AVG(amount) as avgAmount
//   filtered by date >= fromDate and optionally by establishmentId
// Returns array of { establishmentId, establishmentName, dayOfWeek, hour, orderCount, avgAmount }
```

**Driver assignment data gathering:**
```typescript
// If orderId provided, fetch order to get establishmentId, destination, scheduledTime
// Query driver performance: prisma.$queryRaw grouping orders by driverId
//   with COUNT(*) as totalOrders, AVG(deliveryTime) as avgDeliveryTime,
//   SUM(CASE WHEN status >= 500 THEN 1 ELSE 0 END) as completedOrders
// Query zone assignments: prisma.driverZone.findMany for matching zone
// Combine into driver profiles array
```

**Fee recommendation data gathering:**
```typescript
// const FEE_RECOMMENDATION_WINDOW_DAYS = 30;
// Fetch establishment with billing config: prisma.establishment.findUnique({ include: { billingConfig: true } })
// Fetch recent orders: prisma.order.findMany({ where: { establishmentId, date >= 30 days ago } })
// Aggregate: count, avg amount, avg fee, avg feeOdin, fee-to-amount ratio, business kind distribution
```

### Step 3: Predictions service — Claude prompts and calls
For each prediction type:

**Demand forecast:**
```typescript
// Prompt: "Based on this historical order data (last 90 days), predict the expected number of
//   orders for each establishment for each day of the upcoming week. Consider weekly patterns,
//   trends, and any anomalies. Return JSON: { predictions: [{ establishmentId, establishmentName,
//   dayOfWeek (0=Sun..6=Sat), estimatedOrders, confidence (0-1) }] }"
// Call: getClaudeClient().messages.create({ model: 'claude-sonnet-4-20250514', max_tokens: 2000, ... })
```

**Driver assignment:**
```typescript
// Prompt: "Given this order context and driver profiles, rank the best drivers for this delivery.
//   Consider: proximity (zone familiarity), historical performance, completion rate, current workload.
//   Return JSON: { suggestions: [{ driverId, driverName, score (0-100), reasoning, estimatedArrival }] }"
```

**Fee recommendation:**
```typescript
// Prompt: "Analyze this establishment's current fee structure and recent order data.
//   Suggest fee adjustments that would optimize revenue while remaining competitive.
//   Return JSON: { currentFees: {...}, recommendations: [{ feeType, currentValue, suggestedValue,
//   estimatedImpact, reasoning }] }"
```

### Step 4: Response parsing
Each prediction type:
1. Extract text from `response.content[0].text`
2. Parse JSON with fallback regex extraction (same pattern as analysis service)
3. Map parsed fields to the typed result interface
4. Add `dataWindow` (from/to dates of queried data) and `generatedAt` timestamp

### Step 5: RPC handler
Create `packages/server/src/modules/ai/predictions.handlers.ts`:
- `predictHandler`: Validate with `aiPredictSchema`, check admin role, call `predictionsService.predict(input)`, return result.

### Step 6: Register handler
Update `packages/server/src/modules/ai/index.ts` and `packages/server/src/index.ts`:
```typescript
engine.registerModule('ai', { analyze: analyzeHandler, chat: chatHandler, ocr: ocrHandler, predict: predictHandler });
```

### Step 7: DemandHeatmap component
Create `packages/client/src/pages/ai/DemandHeatmap.tsx`:
- Props: `predictions: DemandPrediction[]`
- Render 7 rows (Sun-Sat) x columns per establishment
- Each cell colored by estimatedOrders using Tailwind intensity classes: `bg-blue-100` (low) to `bg-blue-900` (high)
- Tooltip on hover showing exact count and confidence
- Legend showing color scale

### Step 8: DriverSuggestionList component
Create `packages/client/src/pages/ai/DriverSuggestionList.tsx`:
- Props: `suggestions: DriverSuggestion[]`
- Render ranked list: each item shows rank number, driver name, score bar (0-100 width), reasoning text, estimated arrival
- Score bar colored: green (>70), yellow (40-70), red (<40)

### Step 9: PredictionsWidget component
Create `packages/client/src/pages/ai/PredictionsWidget.tsx`:
- Three cards/tabs: Demand Forecast, Driver Assignment, Fee Recommendations
- Demand Forecast card: establishment select, "Generate Forecast" button, renders DemandHeatmap
- Driver Assignment card: order select or manual input (establishment, zone, time), "Suggest Drivers" button, renders DriverSuggestionList
- Fee Recommendation card: establishment select, "Get Recommendations" button, renders table of current vs suggested fees with impact

### Step 10: Integrate into AIAssistantPage
Update `packages/client/src/pages/ai/AIAssistantPage.tsx` to include PredictionsWidget as a tab/section.

### Step 11: Validate
- Run `npx tsc --noEmit` to confirm types compile
- Test demand forecast with seed data covering multiple weeks
- Test driver assignment with known driver profiles
- Test fee recommendation with establishment billing configs

## Changelog

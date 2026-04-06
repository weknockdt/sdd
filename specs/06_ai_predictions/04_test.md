# AI Predictions — Tests

## Test Cases

### Case 1: Demand forecast — successful
- **Input:** `ai.predict({ type: "demand_forecast", params: {} })` with 90 days of order history across 3 establishments
- **Expected:** Returns `DemandForecastResult` with predictions for all 3 establishments x 7 days = 21 entries, each with `estimatedOrders` > 0 and `confidence` between 0 and 1, plus `dataWindow` and `generatedAt`
- **Type:** integration

### Case 2: Demand forecast — filtered by establishment
- **Input:** `ai.predict({ type: "demand_forecast", params: { establishmentId: 5 } })`
- **Expected:** Returns predictions only for establishment 5 (7 entries for 7 days of the week)
- **Type:** integration

### Case 3: Demand forecast — insufficient historical data
- **Input:** `ai.predict({ type: "demand_forecast", params: { establishmentId: 99 } })` where establishment 99 has only 3 days of order history
- **Expected:** Returns predictions with low `confidence` values (< 0.3) and a note in the data that limited history was available
- **Type:** integration

### Case 4: Driver assignment — with orderId
- **Input:** `ai.predict({ type: "driver_assignment", params: { orderId: 1 } })` with order 1 having a known establishment and destination, and 5 active drivers
- **Expected:** Returns `DriverAssignmentResult` with `suggestions` array containing up to 5 drivers ranked by score (descending), each with `driverId`, `driverName`, `score` (0-100), non-empty `reasoning`
- **Type:** integration

### Case 5: Driver assignment — with manual params
- **Input:** `ai.predict({ type: "driver_assignment", params: { establishmentId: 3, destinationZone: "Zone A", scheduledTime: "2026-04-01T14:00:00Z" } })`
- **Expected:** Returns ranked driver suggestions considering Zone A familiarity and afternoon availability
- **Type:** integration

### Case 6: Driver assignment — no available drivers
- **Input:** `ai.predict({ type: "driver_assignment", params: { orderId: 1 } })` with no drivers in the system
- **Expected:** Returns empty `suggestions` array with a note that no drivers are available
- **Type:** integration

### Case 7: Fee recommendation — successful
- **Input:** `ai.predict({ type: "fee_recommendation", params: { establishmentId: 5 } })` with establishment 5 having a billing config and 30 days of orders
- **Expected:** Returns `FeeRecommendationResult` with `currentFees` populated from billing config, non-empty `recommendations` array with `feeType`, `currentValue`, `suggestedValue`, `estimatedImpact`, and `reasoning`
- **Type:** integration

### Case 8: Fee recommendation — establishment not found
- **Input:** `ai.predict({ type: "fee_recommendation", params: { establishmentId: 99999 } })`
- **Expected:** Throws `RpcError` with code -32004 (notFound), message "Establishment not found"
- **Type:** integration

### Case 9: Invalid prediction type
- **Input:** `ai.predict({ type: "invalid_type", params: {} })`
- **Expected:** Throws `RpcError` with code -32602 (invalidParams)
- **Type:** unit

### Case 10: Non-admin user denied
- **Input:** `ai.predict({ type: "demand_forecast", params: {} })` called by user with role `restaurant`
- **Expected:** Throws `RpcError` with code -32603 (forbidden)
- **Type:** unit

### Case 11: Missing ANTHROPIC_API_KEY
- **Input:** `ai.predict({ type: "demand_forecast", params: {} })` with env var unset
- **Expected:** Throws `RpcError` with code -32603, message about missing API key
- **Type:** unit

### Case 12: Fee recommendation — missing required establishmentId
- **Input:** `ai.predict({ type: "fee_recommendation", params: {} })`
- **Expected:** Throws `RpcError` with code -32602 (invalidParams), message indicating establishmentId is required
- **Type:** unit

### Case 13: Demand forecast — data window correctness
- **Input:** `ai.predict({ type: "demand_forecast", params: {} })`
- **Expected:** `dataWindow.from` is approximately 90 days before today, `dataWindow.to` is today's date
- **Type:** unit

### Case 14: Driver assignment — score ordering
- **Input:** `ai.predict({ type: "driver_assignment", params: { orderId: 1 } })` with multiple drivers
- **Expected:** `suggestions` array is sorted by `score` descending (best driver first)
- **Type:** integration

### Case 15: Fee recommendation — data window correctness
- **Input:** `ai.predict({ type: "fee_recommendation", params: { establishmentId: 5 } })`
- **Expected:** `dataWindow.from` is approximately 30 days before today, `dataWindow.to` is today's date
- **Type:** unit

### Case 16: Malformed Claude response for prediction
- **Input:** Mock Claude API to return markdown-wrapped JSON for a demand forecast
- **Expected:** System extracts JSON from markdown fencing and returns valid `DemandForecastResult`
- **Type:** unit

### Case 17: Driver assignment — response within time constraint
- **Input:** `ai.predict({ type: "driver_assignment", params: { orderId: 1 } })`
- **Expected:** Response returned within 15 seconds
- **Type:** integration

### Case 18: Demand forecast — establishment with zero orders
- **Input:** `ai.predict({ type: "demand_forecast", params: { establishmentId: 50 } })` where establishment 50 exists but has no orders
- **Expected:** Returns predictions with `estimatedOrders: 0` and very low `confidence` for all days
- **Type:** integration

## Edge Cases

- Establishment with highly irregular order patterns (e.g., only weekends): demand forecast should reflect the pattern with zero/near-zero weekday estimates
- Driver with perfect record vs. driver with no history: scoring should handle new drivers (limited data) without ranking them last by default
- Fee recommendation for establishment with all free deliveries (fee = 0): should handle zero-division in ratio calculations
- Multiple prediction requests in parallel: each should independently gather data and make separate Claude API calls
- Prediction for an establishment that was recently onboarded (< 7 days): should warn about limited data and lower confidence
- Large number of establishments (50+): demand forecast data must be aggregated aggressively to stay within token limits
- Driver assignment when order has no destination zone: should still work using establishment-only matching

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

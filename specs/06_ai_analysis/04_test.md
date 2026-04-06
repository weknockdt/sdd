# AI Financial Analysis — Tests

## Test Cases

### Case 1: Analyze anomaly detection — successful
- **Input:** `ai.analyze({ type: "anomaly_detection", fromDate: "2026-01-01T00:00:00Z", toDate: "2026-01-31T23:59:59Z" })` with 50 orders in range, one having a fee 10x the average
- **Expected:** Returns `AnalysisResult` with `type: "anomaly_detection"`, non-empty `summary`, at least one insight with `severity: "high"` referencing the outlier fee, `confidence` between 0 and 1, `rawDataCount: 50`
- **Type:** integration

### Case 2: Analyze financial summary — successful
- **Input:** `ai.analyze({ type: "financial_summary", fromDate: "2026-01-01T00:00:00Z", toDate: "2026-03-31T23:59:59Z" })` with orders, invoices, and adjustments in range
- **Expected:** Returns `AnalysisResult` with `type: "financial_summary"`, summary containing financial health assessment, insights array, recommendations array, `confidence` between 0 and 1
- **Type:** integration

### Case 3: Analyze trend analysis — successful
- **Input:** `ai.analyze({ type: "trend_analysis", fromDate: "2026-01-01T00:00:00Z", toDate: "2026-03-31T23:59:59Z" })` with daily order data showing an upward trend
- **Expected:** Returns `AnalysisResult` with `type: "trend_analysis"`, insights identifying the growth pattern, `rawDataCount` matching the number of days with orders
- **Type:** integration

### Case 4: Analyze fee optimization — filtered by establishment
- **Input:** `ai.analyze({ type: "fee_optimization", establishmentId: 5 })` with orders and billing config for establishment 5
- **Expected:** Returns `AnalysisResult` with recommendations specific to establishment 5's fee structure
- **Type:** integration

### Case 5: Analyze driver performance — filtered by driver
- **Input:** `ai.analyze({ type: "driver_performance", driverId: 10 })` with orders for driver 10
- **Expected:** Returns `AnalysisResult` with insights evaluating driver 10's efficiency metrics
- **Type:** integration

### Case 6: Invalid analysis type
- **Input:** `ai.analyze({ type: "invalid_type" })`
- **Expected:** Throws `RpcError` with code -32602 (invalidParams), message indicating invalid type value
- **Type:** unit

### Case 7: Missing ANTHROPIC_API_KEY
- **Input:** `ai.analyze({ type: "anomaly_detection" })` with `ANTHROPIC_API_KEY` env var unset
- **Expected:** Throws `RpcError` with code -32603, message "ANTHROPIC_API_KEY environment variable is not set"
- **Type:** unit

### Case 8: Non-admin user denied
- **Input:** `ai.analyze({ type: "anomaly_detection" })` called by user with role `restaurant`
- **Expected:** Throws `RpcError` with code -32603 (forbidden), message indicating admin access required
- **Type:** unit

### Case 9: Empty data set
- **Input:** `ai.analyze({ type: "anomaly_detection", fromDate: "2030-01-01T00:00:00Z", toDate: "2030-01-31T23:59:59Z" })` with no orders in that future range
- **Expected:** Returns `AnalysisResult` with `summary` indicating no data available, empty `insights` and `recommendations`, `confidence: 0`, `rawDataCount: 0`
- **Type:** integration

### Case 10: Large dataset aggregation
- **Input:** `ai.analyze({ type: "anomaly_detection" })` with 1000 orders in the database (no date filter)
- **Expected:** Data is aggregated before sending to Claude (grouped by establishment), `rawDataCount: 1000`, analysis completes successfully within 30 seconds
- **Type:** integration

### Case 11: Malformed Claude response — JSON parse fallback
- **Input:** Mock Claude API to return response with markdown-wrapped JSON (```json ... ```) instead of raw JSON
- **Expected:** System extracts JSON from within the markdown fencing and returns valid `AnalysisResult`
- **Type:** unit

### Case 12: Completely unparseable Claude response
- **Input:** Mock Claude API to return plain English text with no JSON structure
- **Expected:** Returns `AnalysisResult` with `summary` set to the raw text, empty `insights` and `recommendations`, `confidence: 0`
- **Type:** unit

### Case 13: Date range filtering
- **Input:** `ai.analyze({ type: "trend_analysis", fromDate: "2026-02-01T00:00:00Z", toDate: "2026-02-28T23:59:59Z" })` with orders in January, February, and March
- **Expected:** Only February orders are sent to Claude; `rawDataCount` matches February order count only
- **Type:** integration

### Case 14: Establishment filter applied across analysis types
- **Input:** `ai.analyze({ type: "financial_summary", establishmentId: 3 })` with orders for establishments 1, 2, 3
- **Expected:** Only data for establishment 3 is included in the analysis; `rawDataCount` matches establishment 3 records only
- **Type:** integration

### Case 15: Param validation — invalid fromDate format
- **Input:** `ai.analyze({ type: "anomaly_detection", fromDate: "not-a-date" })`
- **Expected:** Throws `RpcError` with code -32602 (invalidParams)
- **Type:** unit

### Case 16: Param validation — negative establishmentId
- **Input:** `ai.analyze({ type: "anomaly_detection", establishmentId: -1 })`
- **Expected:** Throws `RpcError` with code -32602 (invalidParams)
- **Type:** unit

### Case 17: Claude client lazy initialization — reuses instance
- **Input:** Call `getClaudeClient()` twice
- **Expected:** Both calls return the same Anthropic instance (referential equality)
- **Type:** unit

### Case 18: Response shape validation
- **Input:** `ai.analyze({ type: "anomaly_detection" })` with valid data
- **Expected:** Response contains all required fields: `type` (string), `summary` (string), `insights` (array), `recommendations` (array), `confidence` (number 0-1), `rawDataCount` (number), `analyzedAt` (ISO string)
- **Type:** integration

## Edge Cases

- Claude API timeout (>30 seconds): should return an RpcError rather than hanging indefinitely
- Claude API rate limiting (429 response): should propagate a meaningful error to the client
- Orders with null/zero amounts mixed with normal orders: anomaly detection should not flag these as anomalies if they're expected (e.g., canceled orders)
- Concurrent analysis requests from multiple admins: each should get independent Claude API calls with no shared state corruption
- Very narrow date range (single day) with thousands of orders: aggregation should still apply
- Analysis type that returns zero insights but non-zero confidence: valid scenario (everything looks normal)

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

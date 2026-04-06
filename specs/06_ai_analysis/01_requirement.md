# AI Financial Analysis

## Status
- [ ] Requirement (this document)
- [ ] Design
- [ ] Implementation
- [ ] Tests

## Description

The AI financial analysis module provides intelligent, on-demand analysis of financial data by leveraging Claude's reasoning capabilities. Administrators can request different analysis types — anomaly detection, financial summaries, trend analysis, fee optimization, and driver performance evaluation — optionally scoped by date range, establishment, or driver. The system gathers relevant data from the database, constructs a context-specific prompt, sends it to the Claude API, and returns structured insights with a confidence score. This empowers users to spot irregularities, understand financial health, and make data-driven decisions without manual data review.

## Acceptance Criteria

- [ ] RPC method `ai.analyze` accepts `type` (required), `fromDate` (optional), `toDate` (optional), `establishmentId` (optional), `driverId` (optional)
- [ ] `ai.analyze` with `type: "anomaly_detection"` queries orders in the specified date range and returns Claude-generated `{ summary, insights[], recommendations[], confidence }` identifying unusual fees, suspicious amounts, outlier miles, and pattern deviations
- [ ] `ai.analyze` with `type: "financial_summary"` queries orders, invoices, and adjustments and returns a comprehensive financial health analysis
- [ ] `ai.analyze` with `type: "trend_analysis"` queries orders ordered by date, groups them by day, and returns identified growth patterns, seasonal effects, and efficiency changes
- [ ] `ai.analyze` with `type: "fee_optimization"` queries orders with billing configurations and returns fee structure improvement suggestions per establishment
- [ ] `ai.analyze` with `type: "driver_performance"` queries orders grouped by driver and returns driver efficiency evaluations and rankings
- [ ] All analysis types return a consistent response shape: `{ type, summary, insights[], recommendations[], confidence, rawDataCount, analyzedAt }`
- [ ] Each insight in `insights[]` contains `{ category, description, severity, evidence }`
- [ ] Each recommendation in `recommendations[]` contains `{ action, impact, priority }`
- [ ] `confidence` is a number between 0 and 1 representing Claude's confidence in the analysis
- [ ] The Claude API client is initialized lazily on first use with the `ANTHROPIC_API_KEY` environment variable
- [ ] If `ANTHROPIC_API_KEY` is not set, `ai.analyze` returns an `RpcError` with a clear message
- [ ] The system prompt instructs Claude to return valid JSON matching the expected output schema
- [ ] Filter parameters (`fromDate`, `toDate`, `establishmentId`, `driverId`) narrow the data sent to Claude
- [ ] Only users with `admin` role can call `ai.analyze`

## Constraints

- Claude API model: `claude-sonnet-4-20250514` with `max_tokens: 2000`
- API key sourced exclusively from `ANTHROPIC_API_KEY` environment variable; never hardcoded
- Claude client must be lazily initialized (singleton created on first call, not at server startup)
- Response parsing must handle malformed Claude output gracefully — if JSON parsing fails, return the raw text in the summary field with confidence 0
- Data sent to Claude must be summarized/aggregated to stay within token limits; do not send raw row-level data for datasets exceeding 500 records
- All date parameters use ISO 8601 format strings
- Analysis requests must complete within 30 seconds (Claude API timeout)

## Dependencies

- `specs/05_dashboard/` — Provides aggregated data queries and date-range patterns reused by analysis data gathering
- `specs/03_orders_crud/` — Order data model and queries used by all analysis types
- `specs/04_invoices/` — Invoice data model used by financial_summary analysis
- `specs/04_adjustments/` — Adjustment data model used by financial_summary analysis
- `specs/00_rpc_engine/` — RPC method registration, RpcContext, and RpcError
- `specs/00_database/` — Prisma client and schema
- `specs/01_auth_middleware/` — Role-based access control (admin only)

# AI Predictions

## Status
- [ ] Requirement (this document)
- [ ] Design
- [ ] Implementation
- [ ] Tests

## Description

The AI predictions module provides forward-looking intelligence for operational decision-making. Administrators can request demand forecasts (predicting next week's order volume per establishment/day), driver assignment suggestions (recommending the best driver for a given order based on historical performance and proximity), and fee recommendations (suggesting fee adjustments with projected impact). The system gathers historical data from the database, feeds it to Claude with prediction-specific prompts, and returns structured predictions with confidence scores. Results are displayed as dashboard widgets including a weekly demand heatmap and ranked driver suggestion lists.

## Acceptance Criteria

- [ ] RPC method `ai.predict` accepts `type` (required) and `params` (required object, shape varies by type)
- [ ] `ai.predict` with `type: "demand_forecast"` queries last 90 days of orders grouped by establishment, day of week, and hour, and returns `{ predictions: [{ establishment, dayOfWeek, estimatedOrders, confidence }] }`
- [ ] Demand forecast predictions cover all 7 days of the upcoming week for each active establishment
- [ ] `ai.predict` with `type: "driver_assignment"` accepts `{ orderId }` or `{ establishmentId, destinationZone, scheduledTime }`, queries driver positions, historical performance, and zone assignments, and returns ranked driver suggestions with reasoning
- [ ] Driver assignment returns `{ suggestions: [{ driverId, driverName, score, reasoning, estimatedArrival }] }` sorted by score descending
- [ ] `ai.predict` with `type: "fee_recommendation"` accepts `{ establishmentId }`, queries the establishment's billing config and last 30 days of orders, and returns fee adjustment suggestions with impact analysis
- [ ] Fee recommendation returns `{ currentFees, recommendations: [{ feeType, currentValue, suggestedValue, estimatedImpact, reasoning }] }`
- [ ] All prediction types include a `generatedAt` ISO timestamp and `dataWindow` describing the historical data range used
- [ ] UI displays a predictions dashboard widget with cards for each prediction type
- [ ] Demand forecast is visualized as a weekly heatmap (days x hours, color intensity = estimated orders)
- [ ] Driver suggestion is displayed as a ranked list with confidence score bars and reasoning text
- [ ] Only users with `admin` role can call `ai.predict`

## Constraints

- Claude API model: `claude-sonnet-4-20250514` with `max_tokens: 2000`
- Demand forecast data window: last 90 days (configurable constant)
- Fee recommendation data window: last 30 days (configurable constant)
- Driver assignment must return results within 15 seconds to be useful for real-time dispatch decisions
- Predictions are not persisted — they are generated on-demand and cached only in client state
- API key sourced from `ANTHROPIC_API_KEY` environment variable via the shared lazy client from `06_ai_analysis`
- Historical data must be aggregated before sending to Claude to stay within token limits

## Dependencies

- `specs/06_ai_analysis/` — Shared Claude client singleton (`getClaudeClient`) and AI module registration
- `specs/03_orders_crud/` — Order data model for historical queries
- `specs/02_establishments/` — Establishment and billing config data
- `specs/02_delivery_zones/` — Zone assignments for driver matching
- `specs/00_rpc_engine/` — RPC method registration, RpcContext, and RpcError
- `specs/00_database/` — Prisma client for historical data queries
- `specs/01_auth_middleware/` — Role-based access control (admin only)

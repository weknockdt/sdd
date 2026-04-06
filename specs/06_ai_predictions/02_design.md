# AI Predictions — Design

## Technical Decisions

**Single RPC method with type-specific params object**
All prediction types are exposed through `ai.predict({ type, params })` where `params` is a discriminated union based on `type`. This is consistent with `ai.analyze`'s single-method-with-type pattern and keeps the RPC namespace clean. The `params` object is validated differently per type using Zod's discriminated union. This is preferred over separate methods (`ai.demandForecast`, `ai.driverAssignment`, `ai.feeRecommendation`) because it simplifies module registration and allows adding new prediction types without new handler registrations.

**90-day and 30-day configurable data windows**
Historical data windows are defined as named constants (`DEMAND_FORECAST_WINDOW_DAYS = 90`, `FEE_RECOMMENDATION_WINDOW_DAYS = 30`) rather than hardcoded in queries. These windows represent a balance between having enough data for meaningful patterns and keeping the dataset within Claude's context limits. The 90-day window for demand captures seasonal weekly patterns across approximately 13 weeks, while the 30-day window for fee recommendations focuses on recent trends that are more relevant to current pricing decisions.

**Aggregated data for token efficiency**
Raw order data for 90 days could easily exceed Claude's context window. Instead, we pre-aggregate data before sending: demand forecast data is grouped by `(establishmentId, dayOfWeek, hour)` with count/sum/avg aggregates, driver performance is grouped by `driverId` with summary metrics, and fee data is grouped by establishment with billing config context. This reduces thousands of rows to manageable summary tables while preserving the analytical signal Claude needs.

**Heatmap visualization for demand forecast**
The demand forecast is visualized as a 7x24 heatmap (days of week x hours of day) per establishment. This is a natural representation for cyclical time-series data that immediately reveals peak demand periods. We use TailwindCSS background color intensity classes (e.g., `bg-blue-100` through `bg-blue-900`) rather than a charting library, keeping the implementation lightweight. Hovering a cell shows the exact predicted order count and confidence score.

**Driver assignment scoring with multi-factor reasoning**
The driver assignment prompt asks Claude to consider multiple factors: proximity to the establishment, historical delivery time in the zone, order completion rate, current workload, and zone familiarity. Claude returns a score (0-100) and human-readable reasoning for each suggested driver. This makes the suggestion transparent and auditable — the dispatcher can understand why a specific driver was recommended and override if needed.

## Interfaces

```typescript
// packages/shared/src/validation/ai.ts (append to existing)

export const demandForecastParamsSchema = z.object({
  establishmentId: z.number().int().positive().optional(),
});

export const driverAssignmentParamsSchema = z.object({
  orderId: z.number().int().positive().optional(),
  establishmentId: z.number().int().positive().optional(),
  destinationZone: z.string().optional(),
  scheduledTime: z.string().datetime().optional(),
});

export const feeRecommendationParamsSchema = z.object({
  establishmentId: z.number().int().positive(),
});

export const aiPredictSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('demand_forecast'),
    params: demandForecastParamsSchema,
  }),
  z.object({
    type: z.literal('driver_assignment'),
    params: driverAssignmentParamsSchema,
  }),
  z.object({
    type: z.literal('fee_recommendation'),
    params: feeRecommendationParamsSchema,
  }),
]);

export type AiPredictInput = z.infer<typeof aiPredictSchema>;
```

```typescript
// packages/shared/src/types/ai.ts (append to existing)

export interface DemandPrediction {
  establishmentId: number;
  establishmentName: string;
  dayOfWeek: number; // 0=Sunday, 6=Saturday
  estimatedOrders: number;
  confidence: number;
}

export interface DemandForecastResult {
  predictions: DemandPrediction[];
  dataWindow: { from: string; to: string };
  generatedAt: string;
}

export interface DriverSuggestion {
  driverId: number;
  driverName: string;
  score: number; // 0-100
  reasoning: string;
  estimatedArrival: string | null;
}

export interface DriverAssignmentResult {
  suggestions: DriverSuggestion[];
  dataWindow: { from: string; to: string };
  generatedAt: string;
}

export interface FeeRecommendationItem {
  feeType: string;
  currentValue: number;
  suggestedValue: number;
  estimatedImpact: string;
  reasoning: string;
}

export interface FeeRecommendationResult {
  establishmentId: number;
  establishmentName: string;
  currentFees: Record<string, number>;
  recommendations: FeeRecommendationItem[];
  dataWindow: { from: string; to: string };
  generatedAt: string;
}

export type PredictionResult =
  | DemandForecastResult
  | DriverAssignmentResult
  | FeeRecommendationResult;
```

```typescript
// packages/server/src/modules/ai/predictions.service.ts

import { AiPredictInput, PredictionResult } from '@finanzas/shared';

export interface PredictionsService {
  predict(input: AiPredictInput): Promise<PredictionResult>;
}
```

```typescript
// packages/server/src/modules/ai/predictions.handlers.ts

import { RpcHandler } from '../../rpc/engine';

export const predictHandler: RpcHandler;

// Registration: engine.registerModule('ai', { analyze, chat, ocr, predict: predictHandler })
```

## File Structure

| File | Action | Description |
|------|--------|-------------|
| `packages/shared/src/validation/ai.ts` | modify | Add prediction param schemas and aiPredictSchema discriminated union |
| `packages/shared/src/types/ai.ts` | modify | Add DemandPrediction, DriverSuggestion, FeeRecommendationItem, and result interfaces |
| `packages/server/src/modules/ai/predictions.service.ts` | create | PredictionsService: data gathering, prompt building, Claude API call, response parsing per type |
| `packages/server/src/modules/ai/predictions.handlers.ts` | create | RPC handler wrapping PredictionsService with validation and auth |
| `packages/server/src/modules/ai/index.ts` | modify | Add predict handler to barrel exports |
| `packages/server/src/index.ts` | modify | Register predict handler in ai module |
| `packages/client/src/pages/ai/PredictionsWidget.tsx` | create | Dashboard widget with prediction cards and visualizations |
| `packages/client/src/pages/ai/DemandHeatmap.tsx` | create | Weekly heatmap component for demand forecast visualization |
| `packages/client/src/pages/ai/DriverSuggestionList.tsx` | create | Ranked driver list with score bars and reasoning |
| `packages/client/src/pages/ai/AIAssistantPage.tsx` | modify | Add predictions tab/section |

## Discarded Alternatives

**Statistical forecasting libraries (Prophet, ARIMA) instead of Claude**
Using dedicated time-series forecasting libraries was considered for potentially more accurate numerical predictions. This was rejected because: (1) these libraries require significant tuning and domain expertise, (2) they only handle demand forecasting, not driver assignment or fee recommendations, (3) they don't provide natural-language reasoning for their predictions, and (4) the additional Node.js dependencies (or Python interop) add complexity. Claude provides "good enough" predictions with the major advantage of human-readable explanations and multi-factor reasoning across all three prediction types.

**Real-time driver GPS tracking for assignment**
Integrating live GPS data for driver proximity was considered for optimal assignments. This was rejected because the current system doesn't have real-time driver tracking infrastructure. Instead, we use historical zone assignment data and order completion patterns as proxies for driver availability and location. Adding GPS tracking would be a separate infrastructure project that could enhance predictions later.

**Pre-computed predictions on a schedule**
Running predictions on a cron schedule and caching results was considered for instant response times. This was rejected because predictions depend on the latest data and user-specified parameters (which establishment, which order for driver assignment). Stale predictions could lead to poor decisions. The on-demand approach ensures freshness, and the 5-15 second response time is acceptable for planning-oriented features.

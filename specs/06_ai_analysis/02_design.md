# AI Financial Analysis — Design

## Technical Decisions

**Lazy singleton Claude client initialization**
The Anthropic SDK client is instantiated on the first `ai.analyze` call rather than at server startup. This avoids failing the entire server boot when `ANTHROPIC_API_KEY` is missing (useful in development/testing environments that don't need AI features). The client is cached in a module-level variable and reused for subsequent calls. We check for the API key at call time and return a clear RpcError if it's absent, rather than silently failing.

**Structured JSON output via system prompt engineering**
Rather than using a separate response schema or post-processing layer, we instruct Claude in the system prompt to return valid JSON matching our exact TypeScript interface. The system prompt includes the full expected shape with field descriptions. We parse the response with `JSON.parse` wrapped in a try-catch — if parsing fails (e.g., Claude adds markdown fencing or commentary), we attempt to extract JSON from the response using a regex, and if that also fails, we return the raw text as the summary with `confidence: 0`. This approach is simpler than structured output APIs and works reliably with clear prompts.

**Analysis-type-specific data gathering and prompt construction**
Each analysis type has its own data-gathering function and prompt template. This is preferred over a single generic query because each type needs different data shapes: anomaly detection needs raw order-level detail, financial_summary needs cross-table aggregates, trend_analysis needs time-series groupings, fee_optimization needs billing config joins, and driver_performance needs driver-grouped aggregates. The prompt templates are stored as template literal functions in a dedicated `prompts.ts` file for easy iteration without touching business logic.

**Data summarization for large datasets**
When the queried dataset exceeds 500 records, we aggregate the data before sending it to Claude (e.g., group by establishment and compute averages/totals instead of sending individual orders). This keeps the prompt within token limits while preserving analytical value. The `rawDataCount` field in the response tells the user how many records were analyzed, and a flag in insights indicates if aggregation was applied.

**Single RPC method with type discriminator**
All five analysis types are exposed through a single `ai.analyze` method with a `type` parameter, rather than five separate methods (e.g., `ai.anomalyDetection`, `ai.financialSummary`). This simplifies client integration, keeps the RPC namespace clean, and allows adding new analysis types without registering new methods. The type parameter is validated against an enum of allowed values.

## Interfaces

```typescript
// packages/shared/src/validation/ai.ts

import { z } from 'zod';

export const analysisTypeEnum = z.enum([
  'anomaly_detection',
  'financial_summary',
  'trend_analysis',
  'fee_optimization',
  'driver_performance',
]);

export const aiAnalyzeSchema = z.object({
  type: analysisTypeEnum,
  fromDate: z.string().datetime().optional(),
  toDate: z.string().datetime().optional(),
  establishmentId: z.number().int().positive().optional(),
  driverId: z.number().int().positive().optional(),
});

export type AnalysisType = z.infer<typeof analysisTypeEnum>;
export type AiAnalyzeParams = z.infer<typeof aiAnalyzeSchema>;
```

```typescript
// packages/shared/src/types/ai.ts

export interface AnalysisInsight {
  category: string;
  description: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  evidence: string;
}

export interface AnalysisRecommendation {
  action: string;
  impact: string;
  priority: 'low' | 'medium' | 'high';
}

export interface AnalysisResult {
  type: string;
  summary: string;
  insights: AnalysisInsight[];
  recommendations: AnalysisRecommendation[];
  confidence: number;
  rawDataCount: number;
  analyzedAt: string;
}
```

```typescript
// packages/server/src/modules/ai/claude-client.ts

import Anthropic from '@anthropic-ai/sdk';

let client: Anthropic | null = null;

export function getClaudeClient(): Anthropic {
  if (!client) {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      throw new Error('ANTHROPIC_API_KEY environment variable is not set');
    }
    client = new Anthropic({ apiKey });
  }
  return client;
}
```

```typescript
// packages/server/src/modules/ai/analysis.service.ts

import { AiAnalyzeParams, AnalysisResult } from '@finanzas/shared';

export interface AnalysisService {
  analyze(params: AiAnalyzeParams): Promise<AnalysisResult>;
}
```

```typescript
// packages/server/src/modules/ai/analysis.handlers.ts

import { RpcHandler } from '../../rpc/engine';

export const analyzeHandler: RpcHandler;

// Registration: engine.registerModule('ai', { analyze: analyzeHandler })
```

## File Structure

| File | Action | Description |
|------|--------|-------------|
| `packages/shared/src/validation/ai.ts` | create | Zod schemas for ai.analyze params and analysis type enum |
| `packages/shared/src/types/ai.ts` | create | TypeScript interfaces for AnalysisResult, AnalysisInsight, AnalysisRecommendation |
| `packages/server/src/modules/ai/claude-client.ts` | create | Lazy singleton Anthropic SDK client factory |
| `packages/server/src/modules/ai/prompts.ts` | create | System prompt and per-analysis-type prompt templates |
| `packages/server/src/modules/ai/data-gatherers.ts` | create | Per-analysis-type Prisma queries for gathering context data |
| `packages/server/src/modules/ai/analysis.service.ts` | create | AnalysisService: orchestrates data gathering, prompt building, Claude API call, response parsing |
| `packages/server/src/modules/ai/analysis.handlers.ts` | create | RPC handler wrapping AnalysisService with validation and auth check |
| `packages/server/src/modules/ai/index.ts` | create | Barrel file re-exporting handlers and types |
| `packages/server/src/index.ts` | modify | Register ai module with RPC engine |
| `packages/client/src/pages/ai/AnalysisPanel.tsx` | create | UI component for selecting analysis type, parameters, and displaying results |

## Discarded Alternatives

**Separate RPC methods per analysis type**
Having `ai.anomalyDetection`, `ai.financialSummary`, etc. as separate methods was considered for stronger typing per method. This was rejected because all methods share the same input shape (date range + optional filters) and output shape (summary/insights/recommendations/confidence). A single method with a type discriminator is cleaner, easier to extend, and reduces boilerplate in both the handler registration and client-side RPC calls.

**Streaming Claude responses via WebSocket**
Streaming the Claude API response token-by-token to the client via WebSocket was considered for better perceived performance on long analyses. This was rejected for the initial implementation because it adds significant complexity (partial JSON parsing, connection management, error recovery mid-stream) and the expected response time of 5-15 seconds with `max_tokens: 2000` is acceptable for a non-real-time analysis feature. Streaming can be added later if user feedback demands it.

**Caching analysis results in the database**
Persisting analysis results to avoid redundant Claude API calls was considered. This was rejected because financial data changes frequently, making cached analyses stale quickly. The cost of Claude API calls for admin-only analysis is manageable, and caching introduces invalidation complexity. If API costs become a concern, a simple TTL cache with a 15-minute window can be added later without changing the interface.

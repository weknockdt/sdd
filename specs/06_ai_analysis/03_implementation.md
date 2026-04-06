# AI Financial Analysis — Implementation

## Status
`pending`

## Modified Files

| File | Status | Notes |
|------|--------|-------|
| `packages/shared/src/validation/ai.ts` | pending | Zod schemas for ai.analyze params |
| `packages/shared/src/types/ai.ts` | pending | AnalysisResult, AnalysisInsight, AnalysisRecommendation interfaces |
| `packages/server/src/modules/ai/claude-client.ts` | pending | Lazy singleton Anthropic client |
| `packages/server/src/modules/ai/prompts.ts` | pending | System prompt and analysis-type prompt templates |
| `packages/server/src/modules/ai/data-gatherers.ts` | pending | Prisma queries per analysis type |
| `packages/server/src/modules/ai/analysis.service.ts` | pending | AnalysisService implementation |
| `packages/server/src/modules/ai/analysis.handlers.ts` | pending | RPC handler with validation and auth |
| `packages/server/src/modules/ai/index.ts` | pending | Barrel exports |
| `packages/server/src/index.ts` | pending | Register ai module |
| `packages/client/src/pages/ai/AnalysisPanel.tsx` | pending | Analysis UI component |

## Implementation Notes

### Step 1: Shared types and validation
Create `packages/shared/src/types/ai.ts` with `AnalysisInsight`, `AnalysisRecommendation`, and `AnalysisResult` interfaces. Create `packages/shared/src/validation/ai.ts` with Zod schema `aiAnalyzeSchema` that validates `type` as one of the five enum values, and optional `fromDate`, `toDate`, `establishmentId`, `driverId`.

### Step 2: Claude client singleton
Create `packages/server/src/modules/ai/claude-client.ts`:
- Module-level `let client: Anthropic | null = null`
- `getClaudeClient()` checks `process.env.ANTHROPIC_API_KEY`, throws if missing, creates `new Anthropic({ apiKey })` on first call, returns cached instance

### Step 3: Prompt templates
Create `packages/server/src/modules/ai/prompts.ts`:
- `SYSTEM_PROMPT`: Establishes Claude as a financial data analyst for WeKnock delivery logistics. Instructs JSON-only output matching the `{ summary, insights, recommendations, confidence }` schema. Defines severity levels and priority meanings.
- `buildAnalysisPrompt(type, data)`: Returns the user prompt with the gathered data serialized as JSON. Each type has a specific instruction paragraph:
  - `anomaly_detection`: "Analyze these orders for unusual fees, suspicious amounts, outlier delivery miles, and patterns that deviate from normal operations."
  - `financial_summary`: "Provide a comprehensive financial health analysis of these orders, invoices, and adjustments."
  - `trend_analysis`: "Identify growth patterns, seasonal effects, and efficiency changes in this daily order data."
  - `fee_optimization`: "Suggest fee structure improvements for each establishment based on their billing configs and order history."
  - `driver_performance`: "Evaluate and rank driver efficiency based on their order completion data."

### Step 4: Data gatherers
Create `packages/server/src/modules/ai/data-gatherers.ts`:
- `gatherAnomalyData(params)`: `prisma.order.findMany` with date/establishment/driver filters, select id, orderNumber, date, amount, fee, feeOdin, tip, miles, status, establishmentId. If count > 500, group by establishment and return aggregates.
- `gatherFinancialSummaryData(params)`: Three parallel queries — orders aggregate (sum amount/fee/tip grouped by status), invoices aggregate (count, sum balance, paid vs unpaid), adjustments aggregate (count, sum amount grouped by type).
- `gatherTrendData(params)`: `prisma.order.groupBy({ by: ['date'], _count: true, _sum: { amount: true, fee: true }, orderBy: { date: 'asc' } })` with filters.
- `gatherFeeOptimizationData(params)`: Orders joined with establishment billing configs, grouped by establishment.
- `gatherDriverPerformanceData(params)`: Orders grouped by driverId with count, sum amount, avg delivery time, sum miles.

### Step 5: Analysis service
Create `packages/server/src/modules/ai/analysis.service.ts`:
```typescript
// analyze(params):
// 1. Call appropriate data gatherer based on params.type
// 2. Build prompt with buildAnalysisPrompt(type, data)
// 3. Call getClaudeClient().messages.create({
//      model: 'claude-sonnet-4-20250514',
//      max_tokens: 2000,
//      system: SYSTEM_PROMPT,
//      messages: [{ role: 'user', content: prompt }]
//    })
// 4. Extract text from response.content[0].text
// 5. Parse JSON — try JSON.parse, fallback to regex extraction /\{[\s\S]*\}/
// 6. Validate parsed object has required fields, fill defaults if missing
// 7. Return { ...parsed, type: params.type, rawDataCount, analyzedAt: new Date().toISOString() }
```

### Step 6: RPC handler
Create `packages/server/src/modules/ai/analysis.handlers.ts`:
- `analyzeHandler`: Validate params with `aiAnalyzeSchema`, check `ctx.user.role === 'admin'`, call `analysisService.analyze(params)`, return result.

### Step 7: Register module
In `packages/server/src/index.ts`, import and register:
```typescript
import { analyzeHandler } from './modules/ai/analysis.handlers';
engine.registerModule('ai', { analyze: analyzeHandler });
```

### Step 8: Client UI
Create `packages/client/src/pages/ai/AnalysisPanel.tsx`:
- Dropdown to select analysis type
- Date range pickers for fromDate/toDate
- Optional establishment and driver selects
- "Run Analysis" button
- Results display: summary card, insights list with severity badges (color-coded), recommendations list with priority indicators, confidence meter

### Step 9: Validate
- Run `npx tsc --noEmit` to confirm types compile
- Test with mock API key to verify client initialization
- Verify error handling when ANTHROPIC_API_KEY is unset

## Changelog

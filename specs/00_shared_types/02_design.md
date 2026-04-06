# Shared Types Package — Design

## Technical Decisions

**Three source files: types.ts, constants.ts, validation.ts**
The shared package splits its exports across three files by concern: `types.ts` contains all TypeScript interfaces, enums, and type aliases (zero runtime cost); `constants.ts` contains runtime constant objects like `RPC_ERRORS` and helper functions like `getCanceledStatus`; `validation.ts` contains Zod schemas that provide both runtime validation and type inference. An `index.ts` barrel file re-exports everything. This separation keeps the package organized and allows consumers to import only what they need if tree-shaking is a concern.

**Regular enums instead of const enums**
TypeScript `const enum` values are inlined at compile time, which breaks when consumed across package boundaries in a monorepo (the consuming package must also have `isolatedModules: false`). Regular `enum` is used for `BusinessKindCode`, `OrderStatus`, `AdjustmentType`, `UserRole`, and `InvoiceBalanceState` to ensure they work correctly when imported by both the server (compiled with `tsc`) and the client (compiled with Vite/esbuild). The runtime overhead of regular enums is negligible.

**Zod schemas as the single source of truth for validation**
Rather than defining TypeScript interfaces and then writing separate Zod schemas that must stay in sync, the Zod schemas in `validation.ts` serve as the canonical validation definitions. Where possible, TypeScript types are inferred from Zod schemas using `z.infer<>`. For complex domain types like `OrderFinances` that are read-only on the client (never validated at the boundary), plain interfaces in `types.ts` are preferred for clarity, and Zod schemas are only created where runtime validation is needed (request params, form inputs).

**OrderFinances as a flat interface with nested fee groups**
The `OrderFinances` interface mirrors the JSON structure stored in the MySQL `finances` column. It groups fields into `businessFees` (establishment charges: deliveryFee, subscriptionFee, feeKK, squareUpCharge, extraMilesFee) and `driverFees` (driver compensation: baseFee, tips, minimumEarningGap, totalCompensation). This structure matches the legacy `extraData.finances` JSON and allows the fee calculator to populate fields independently while the UI renders them in logical groups.

## Interfaces

```typescript
// packages/shared/src/types.ts

// ── JSON-RPC 2.0 ──────────────────────────────────────────

interface JsonRpcRequest {
  jsonrpc: '2.0';
  method: string;
  params?: Record<string, unknown> | unknown[];
  id?: string | number | null;
}

interface JsonRpcSuccessResponse {
  jsonrpc: '2.0';
  result: unknown;
  id: string | number | null;
}

interface JsonRpcError {
  code: number;
  message: string;
  data?: unknown;
}

interface JsonRpcErrorResponse {
  jsonrpc: '2.0';
  error: JsonRpcError;
  id: string | number | null;
}

type JsonRpcResponse = JsonRpcSuccessResponse | JsonRpcErrorResponse;
type JsonRpcBatchRequest = JsonRpcRequest[];
type JsonRpcBatchResponse = JsonRpcResponse[];

// ── Business Enums ─────────────────────────────────────────

enum BusinessKindCode {
  ON_DEMAND = 100,
  EXCLUSIVE = 200,
  CATERING = 300,
  ON_ROUTE = 400,
}

enum OrderStatus {
  PROCESSING = 400,
  REVIEWED = 500,
  INVOICED = 600,
}

enum AdjustmentType {
  ADDITIONAL = 0,
  DISCOUNT = 1,
}

enum UserRole {
  ADMIN = 'admin',
  RESTAURANT = 'restaurant',
  DRIVER = 'driver',
}

enum InvoiceBalanceState {
  INVOICE_TO_PAY = 'INVOICE_TO_PAY',
  ACCOUNT_RECEIVABLE = 'ACCOUNT_RECEIVABLE',
  SETTLED = 'SETTLED',
}

// ── Generic Interfaces ─────────────────────────────────────

interface PaginationParams {
  page: number;
  pageSize: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

interface AuditFields {
  createdAt: Date | string;
  createdBy: string;
  updatedAt: Date | string;
  updatedBy: string;
  disabledAt?: Date | string | null;
  disabledBy?: string | null;
}

// ── Domain Interfaces ──────────────────────────────────────

interface OrderFinances {
  businessFees: {
    deliveryFee: number;
    subscriptionFee: number;
    feeKK: number;
    squareUpCharge: number;
    extraMilesFee: number;
    outOfTownSurcharge: number;
    totalBusinessFees: number;
  };
  driverFees: {
    baseFee: number;
    tips: number;
    minimumEarningThreshold: number;
    minimumEarningGap: number;
    totalCompensation: number;
  };
}

interface CateringBrake {
  id: string;
  minAmount: number;
  maxAmount: number;
  fee: number;
  driverFee: number;
}

interface AIAnalysisRequest {
  type: 'anomaly' | 'summary' | 'trend' | 'optimization' | 'driver_performance';
  dateRange: { from: string; to: string };
  filters?: {
    establishmentId?: string;
    businessKindCode?: BusinessKindCode;
    driverId?: string;
  };
}

interface AIAnalysisResult {
  type: AIAnalysisRequest['type'];
  confidence: number;
  summary: string;
  insights: Array<{
    title: string;
    description: string;
    severity?: 'info' | 'warning' | 'critical';
    value?: number;
  }>;
  generatedAt: string;
}

// packages/shared/src/constants.ts

const RPC_ERRORS = {
  PARSE_ERROR:      { code: -32700, message: 'Parse error' },
  INVALID_REQUEST:  { code: -32600, message: 'Invalid Request' },
  METHOD_NOT_FOUND: { code: -32601, message: 'Method not found' },
  INVALID_PARAMS:   { code: -32602, message: 'Invalid params' },
  INTERNAL_ERROR:   { code: -32603, message: 'Internal error' },
  // Custom application errors (-32000 to -32099)
  UNAUTHORIZED:     { code: -32000, message: 'Unauthorized' },
  FORBIDDEN:        { code: -32001, message: 'Forbidden' },
  NOT_FOUND:        { code: -32002, message: 'Resource not found' },
  CONFLICT:         { code: -32003, message: 'Conflict' },
  VALIDATION_ERROR: { code: -32004, message: 'Validation error' },
  RATE_LIMITED:     { code: -32005, message: 'Rate limit exceeded' },
} as const;

function getCanceledStatus(businessKindCode: BusinessKindCode): number {
  return businessKindCode + 1000;
}

// packages/shared/src/validation.ts

import { z } from 'zod';

const emailSchema = z.string().email();

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number');

const paginationParamsSchema = z.object({
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(20),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});

const dateRangeSchema = z
  .object({
    from: z.string().datetime(),
    to: z.string().datetime(),
  })
  .refine((data) => new Date(data.from) <= new Date(data.to), {
    message: '"from" date must be before or equal to "to" date',
  });
```

## File Structure

| File | Action | Description |
|------|--------|-------------|
| `packages/shared/src/types.ts` | create | All TypeScript interfaces, enums, and type aliases (JSON-RPC, business domain, generics) |
| `packages/shared/src/constants.ts` | create | RPC_ERRORS constant, getCanceledStatus helper, any other runtime constants |
| `packages/shared/src/validation.ts` | create | Zod schemas for email, password, pagination, date range |
| `packages/shared/src/index.ts` | create | Barrel file re-exporting all public types, constants, and validation schemas |
| `packages/shared/package.json` | modify | Add `zod` as a dependency |
| `packages/shared/tsconfig.json` | modify | Ensure `declaration: true` and `declarationMap: true` for type consumption by other packages |

## Discarded Alternatives

**Single monolithic types file**
Putting all types, constants, and validation in a single `types.ts` file was considered for simplicity. Rejected because mixing Zod runtime imports with pure type declarations would force the Zod dependency to be loaded even when only types are needed at compile time. The three-file split (types, constants, validation) keeps pure types zero-cost and validation opt-in.

**Zod-inferred types for all interfaces**
Deriving every TypeScript interface from a Zod schema (`type X = z.infer<typeof xSchema>`) was considered for perfect validation-type alignment. Rejected for complex domain types like `OrderFinances` and `AIAnalysisResult` that are never validated at API boundaries (they are constructed by server logic, not received from clients). Writing plain interfaces for these is clearer and avoids forcing every type through Zod's API.

**String union types instead of enums**
Using `type UserRole = 'admin' | 'restaurant' | 'driver'` instead of `enum UserRole` was considered. While string unions are more idiomatic in modern TypeScript, the numeric enums (`BusinessKindCode`, `OrderStatus`) need reverse mapping for display purposes (e.g., `BusinessKindCode[100]` yields `"ON_DEMAND"`), and using enums consistently across both string and numeric values provides a uniform API. The enum approach also provides a namespace for iteration (`Object.values(BusinessKindCode)`).

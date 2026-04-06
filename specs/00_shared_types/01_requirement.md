# Shared Types Package

## Status
- [ ] Requirement (this document)
- [ ] Design
- [ ] Implementation
- [ ] Tests

## Description

The shared types package (`@finanzas/shared`) provides all TypeScript type definitions, enums, constants, and Zod validation schemas used by both the server and client packages. When this feature is complete, developers can import JSON-RPC 2.0 types, business domain enums (BusinessKindCode, OrderStatus, UserRole), error code constants, pagination interfaces, audit field types, and common Zod validation schemas from a single `@finanzas/shared` import. This eliminates type duplication between packages and ensures the client and server always agree on data shapes and business rules.

## Acceptance Criteria

- [ ] JSON-RPC 2.0 types are exported: `JsonRpcRequest`, `JsonRpcResponse`, `JsonRpcSuccessResponse`, `JsonRpcErrorResponse`, `JsonRpcError`, `JsonRpcBatchRequest`, `JsonRpcBatchResponse`
- [ ] `RPC_ERRORS` constant object exports all standard JSON-RPC error codes (-32700 Parse Error, -32600 Invalid Request, -32601 Method Not Found, -32602 Invalid Params, -32603 Internal Error) plus custom application error codes
- [ ] `BusinessKindCode` enum is exported with values: `ON_DEMAND = 100`, `EXCLUSIVE = 200`, `CATERING = 300`, `ON_ROUTE = 400`
- [ ] `OrderStatus` enum is exported with values: `PROCESSING = 400`, `REVIEWED = 500`, `INVOICED = 600`
- [ ] `getCanceledStatus(businessKindCode)` helper function returns `businessKindCode + 1000` (e.g., `getCanceledStatus(100)` returns `1100`)
- [ ] `AdjustmentType` enum is exported with values: `ADDITIONAL = 0`, `DISCOUNT = 1`
- [ ] `UserRole` enum is exported with string values: `ADMIN = 'admin'`, `RESTAURANT = 'restaurant'`, `DRIVER = 'driver'`
- [ ] `PaginationParams` interface is exported with `page: number`, `pageSize: number`, optional `sortBy` and `sortOrder`
- [ ] `PaginatedResult<T>` generic interface is exported with `data: T[]`, `total: number`, `page: number`, `pageSize: number`, `totalPages: number`
- [ ] `AuditFields` interface is exported with `createdAt`, `createdBy`, `updatedAt`, `updatedBy`, `disabledAt?`, `disabledBy?`
- [ ] `OrderFinances` interface is exported representing the JSON structure stored in the order's `finances` column (business fees and driver fees)
- [ ] `CateringBrake` interface is exported for amount-range-based catering pricing tiers
- [ ] `InvoiceBalanceState` enum is exported with values: `INVOICE_TO_PAY`, `ACCOUNT_RECEIVABLE`, `SETTLED`
- [ ] `AIAnalysisRequest` and `AIAnalysisResult` interfaces are exported for AI module contracts
- [ ] Zod schemas are exported for common validation: email format, password policy (min 8 chars, uppercase, lowercase, number), pagination params, date range (from <= to)
- [ ] All exports are accessible via `import { ... } from '@finanzas/shared'`
- [ ] The package compiles without TypeScript errors and all types are correctly inferred when consumed by server and client packages

## Constraints

- TypeScript 5.x strict mode
- Zod 3.x for runtime validation schemas
- No runtime dependencies other than Zod — this package must remain lightweight
- Enums use `const enum` only if tree-shaking is verified; otherwise use regular `enum` or `as const` objects for compatibility with both server and client bundling
- All types must use explicit exports (no `export *` barrel that could leak internal types)
- Naming convention: PascalCase for types/interfaces/enums, UPPER_SNAKE_CASE for constants, camelCase for functions

## Dependencies

- `specs/00_scaffold/` — The `@finanzas/shared` package structure, TypeScript configuration, and npm workspace linkage to server and client packages

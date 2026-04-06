# JSON-RPC 2.0 Engine — Design

## Technical Decisions

**Transport-agnostic engine**
The `JsonRpcEngine` class has no knowledge of HTTP, Express, or WebSocket. It accepts a raw string or pre-parsed object and returns a response object (or `null` for notification-only batches). This decoupling allows the same engine to serve both the HTTP `/rpc` endpoint and the WebSocket `/ws` transport, and makes the engine trivially testable without any network layer.

**Middleware chain with next() pattern**
Middlewares follow the `(method, params, ctx, next) => Promise<unknown>` signature. Each middleware can inspect or modify params, check authorization, add timing, or short-circuit by throwing an `RpcError` instead of calling `next()`. This is the same pattern used by Express and Koa, making it familiar to Node.js developers. Middlewares are registered globally (not per-method) to keep the API simple; per-method behavior is achieved by checking `method` inside the middleware.

**RpcError class with code and data**
All expected errors are thrown as `RpcError` instances with a numeric code, message, and optional `data` field. The engine catches these and formats them into JSON-RPC 2.0 error responses. Unexpected errors (non-RpcError throws) are caught and converted to -32603 with a generic message. Static factory methods (`RpcError.unauthorized()`, etc.) provide a clean API for handlers and middleware.

**registerModule for namespaced bulk registration**
Instead of calling `register()` for every method in a module, `registerModule("orders", { search, create, review })` registers `orders.search`, `orders.create`, and `orders.review` in one call. This reduces boilerplate and ensures consistent naming. The namespace dot-notation aligns with the JSON-RPC 2.0 convention for structured method names.

## Interfaces

```typescript
// packages/server/src/rpc/engine.ts

export interface RpcContext {
  userId: string | null;
  userName: string | null;
  role: string | null;
  ip: string;
}

export type RpcHandler = (params: unknown, ctx: RpcContext) => Promise<unknown>;

export type RpcMiddleware = (
  method: string,
  params: unknown,
  ctx: RpcContext,
  next: () => Promise<unknown>
) => Promise<unknown>;

export interface JsonRpcRequest {
  jsonrpc: "2.0";
  method: string;
  params?: unknown;
  id?: string | number | null;
}

export interface JsonRpcSuccessResponse {
  jsonrpc: "2.0";
  result: unknown;
  id: string | number | null;
}

export interface JsonRpcErrorResponse {
  jsonrpc: "2.0";
  error: {
    code: number;
    message: string;
    data?: unknown;
  };
  id: string | number | null;
}

export type JsonRpcResponse = JsonRpcSuccessResponse | JsonRpcErrorResponse;

export class RpcError extends Error {
  constructor(
    public readonly code: number,
    message: string,
    public readonly data?: unknown
  );

  static parseError(msg?: string): RpcError;           // -32700
  static invalidRequest(msg?: string): RpcError;       // -32600
  static methodNotFound(msg?: string): RpcError;       // -32601
  static invalidParams(msg?: string, data?: unknown): RpcError; // -32602
  static internalError(msg?: string): RpcError;        // -32603

  static unauthorized(msg?: string): RpcError;         // -32001
  static forbidden(msg?: string): RpcError;            // -32002
  static notFound(msg?: string): RpcError;             // -32003
  static validation(msg?: string, data?: unknown): RpcError; // -32004
  static conflict(msg?: string): RpcError;             // -32005
}

export class JsonRpcEngine {
  register(method: string, handler: RpcHandler): void;
  registerModule(namespace: string, methods: Record<string, RpcHandler>): void;
  use(middleware: RpcMiddleware): void;
  handleRequest(raw: string | object, ctx: RpcContext): Promise<JsonRpcResponse | JsonRpcResponse[] | null>;
  listMethods(): string[];
}
```

## File Structure

| File | Action | Description |
|------|--------|-------------|
| `packages/server/src/rpc/engine.ts` | create | JsonRpcEngine class, RpcError class, all types and interfaces |
| `packages/server/tests/rpc/engine.test.ts` | create | Comprehensive tests for engine behavior |

## Discarded Alternatives

**jayson / json-rpc-engine npm packages**
Several existing JSON-RPC 2.0 libraries were evaluated. jayson was rejected because it couples transport (HTTP/TCP) with the engine, and its middleware model differs from the Express-style `next()` pattern the team prefers. MetaMask's `json-rpc-engine` was rejected because it is designed for Ethereum provider pipelines and its "stream" model adds complexity unnecessary for a request/response server. A custom engine with ~200 lines of code gives full control over error handling, middleware, and typing without external dependencies.

**Per-method middleware registration**
An API like `register("orders.create", handler, [authMiddleware, validationMiddleware])` was considered to allow method-specific middleware stacks. This was rejected because it fragments the middleware configuration and makes it harder to enforce cross-cutting concerns (logging, auth) globally. The chosen approach — global middleware chain where each middleware can check the method name — is simpler and matches how Express middleware works with route path filtering.

**Separate types package for RPC protocol types**
Moving `JsonRpcRequest`, `JsonRpcResponse`, and `RpcContext` to `@finanzas/shared` was considered since the client also needs JSON-RPC types. This was deferred to `00_shared_types` which will re-export protocol types. The engine file defines them initially to avoid a circular dependency during Phase 0 bootstrapping; `00_shared_types` will import and re-export them.

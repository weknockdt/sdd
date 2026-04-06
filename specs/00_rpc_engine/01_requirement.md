# JSON-RPC 2.0 Engine

## Status
- [ ] Requirement (this document)
- [ ] Design
- [ ] Implementation
- [ ] Tests

## Description

The JSON-RPC 2.0 engine is the core request processing layer of the backend. It receives raw JSON strings or parsed objects, validates them against the JSON-RPC 2.0 specification, routes methods to registered handlers, and runs a middleware chain before each handler. It supports single requests, batch requests, and notifications. All backend modules register their methods through this engine.

## Acceptance Criteria

- [ ] `register(method, handler)` adds a single method; `registerModule(namespace, methods)` prefixes each method with `namespace.` and registers them
- [ ] `use(middleware)` adds middleware to the chain; middlewares execute in registration order with a `next()` pattern
- [ ] `handleRequest(raw, ctx)` parses the input, validates JSON-RPC 2.0 structure, dispatches to the correct handler, and returns the response object(s)
- [ ] Single requests return a single JSON-RPC 2.0 response object with `jsonrpc`, `result`/`error`, and `id`
- [ ] Batch requests (JSON array) return an array of responses; empty batch returns error -32600
- [ ] Notifications (requests without `id`) are processed but produce no response; a batch of only notifications returns no response
- [ ] Standard error codes: -32700 (Parse error), -32600 (Invalid Request), -32601 (Method not found), -32602 (Invalid params), -32603 (Internal error)
- [ ] Custom error codes: -32001 (Unauthorized), -32002 (Forbidden), -32003 (Not Found), -32004 (Validation), -32005 (Conflict)
- [ ] `RpcError` class with static helpers: `unauthorized(msg?)`, `forbidden(msg?)`, `notFound(msg?)`, `validation(msg?, data?)`, `invalidParams(msg?, data?)`
- [ ] `listMethods()` returns an array of all registered method names (for discovery)
- [ ] Unhandled exceptions in handlers are caught and returned as -32603 Internal error (without leaking stack traces)

## Constraints

- Strict JSON-RPC 2.0 compliance: `jsonrpc: "2.0"` must be present in requests and responses
- Method names must not start with `rpc.` (reserved by spec) except for internal discovery
- Handler timeout: none enforced at engine level (transport layer may add its own)
- No transport dependency: the engine operates on parsed data, not HTTP requests or WebSocket frames
- The engine must be stateless per-request; all per-request state lives in `RpcContext`

## Dependencies

- `specs/00_scaffold/` — Monorepo structure, TypeScript config

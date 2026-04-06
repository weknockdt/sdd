# JSON-RPC 2.0 Engine — Tests

## Test Cases

### Case 1: Single request with valid method
- **Input:** `{ "jsonrpc": "2.0", "method": "echo", "params": { "msg": "hello" }, "id": 1 }`
- **Expected:** `{ "jsonrpc": "2.0", "result": { "msg": "hello" }, "id": 1 }`
- **Type:** unit

### Case 2: Method not found
- **Input:** `{ "jsonrpc": "2.0", "method": "nonexistent", "id": 2 }`
- **Expected:** Error response with code -32601, message "Method not found"
- **Type:** unit

### Case 3: Parse error on invalid JSON
- **Input:** Raw string `"{bad json}"`
- **Expected:** Error response with code -32700, message "Parse error", id null
- **Type:** unit

### Case 4: Invalid request missing jsonrpc field
- **Input:** `{ "method": "echo", "id": 3 }`
- **Expected:** Error response with code -32600, message "Invalid Request"
- **Type:** unit

### Case 5: Invalid request missing method field
- **Input:** `{ "jsonrpc": "2.0", "id": 4 }`
- **Expected:** Error response with code -32600, message "Invalid Request"
- **Type:** unit

### Case 6: Notification produces no response
- **Input:** `{ "jsonrpc": "2.0", "method": "echo", "params": {} }` (no id)
- **Expected:** Returns `null`
- **Type:** unit

### Case 7: Batch request returns array of responses
- **Input:** `[{ "jsonrpc": "2.0", "method": "echo", "params": { "a": 1 }, "id": 1 }, { "jsonrpc": "2.0", "method": "echo", "params": { "a": 2 }, "id": 2 }]`
- **Expected:** Array of two success responses with matching ids
- **Type:** unit

### Case 8: Batch with mixed requests and notifications
- **Input:** `[{ "jsonrpc": "2.0", "method": "echo", "params": {}, "id": 1 }, { "jsonrpc": "2.0", "method": "echo", "params": {} }]`
- **Expected:** Array with one response (id: 1); notification produces no entry
- **Type:** unit

### Case 9: Empty batch returns invalid request error
- **Input:** `[]`
- **Expected:** Error response with code -32600, message "Invalid Request"
- **Type:** unit

### Case 10: Batch of only notifications returns null
- **Input:** `[{ "jsonrpc": "2.0", "method": "echo", "params": {} }, { "jsonrpc": "2.0", "method": "echo", "params": {} }]`
- **Expected:** Returns `null`
- **Type:** unit

### Case 11: registerModule registers namespaced methods
- **Input:** `registerModule("orders", { search: handler, create: handler })` then `listMethods()`
- **Expected:** `listMethods()` includes `"orders.search"` and `"orders.create"`
- **Type:** unit

### Case 12: Middleware executes in registration order
- **Input:** Two middlewares that append to a shared array, then a handler
- **Expected:** Array contains entries in middleware registration order
- **Type:** unit

### Case 13: Middleware can short-circuit by throwing RpcError
- **Input:** Middleware that throws `RpcError.unauthorized()`, handler should not execute
- **Expected:** Error response with code -32001, handler not called
- **Type:** unit

### Case 14: Middleware can modify params before next()
- **Input:** Middleware that adds `{ injected: true }` to params
- **Expected:** Handler receives params with `injected: true`
- **Type:** unit

### Case 15: Unhandled exception in handler returns -32603
- **Input:** Handler that throws `new Error("unexpected crash")`
- **Expected:** Error response with code -32603, message "Internal error" (no stack trace)
- **Type:** unit

### Case 16: RpcError static helpers produce correct codes
- **Input:** `RpcError.unauthorized()`, `RpcError.forbidden()`, `RpcError.notFound()`, `RpcError.validation("bad", { field: "x" })`, `RpcError.conflict()`
- **Expected:** Codes -32001, -32002, -32003, -32004, -32005 respectively; validation includes data
- **Type:** unit

### Case 17: listMethods returns all registered methods sorted
- **Input:** Register "b.method", "a.method", "c.method" then `listMethods()`
- **Expected:** Returns `["a.method", "b.method", "c.method"]`
- **Type:** unit

### Case 18: Handler receives RpcContext
- **Input:** `handleRequest(validRequest, { userId: "u1", userName: "Alice", role: "admin", ip: "127.0.0.1" })`
- **Expected:** Handler receives ctx with userId "u1", userName "Alice", role "admin", ip "127.0.0.1"
- **Type:** unit

### Case 19: Batch with invalid entries alongside valid ones
- **Input:** `[{ "jsonrpc": "2.0", "method": "echo", "params": {}, "id": 1 }, { "invalid": true }]`
- **Expected:** Array with one success response (id: 1) and one error response (code -32600)
- **Type:** unit

### Case 20: RpcError with data field is included in response
- **Input:** Handler throws `RpcError.invalidParams("bad input", { fields: ["name", "email"] })`
- **Expected:** Error response with code -32602, data `{ fields: ["name", "email"] }`
- **Type:** unit

## Edge Cases

- Request with `id: null` is a valid request (not a notification) and must return a response with `id: null`
- Request with `id: 0` must return response with `id: 0` (falsy but valid)
- Request with `params` as an array (positional params) should be accepted per spec
- Registering the same method name twice should overwrite the previous handler
- Method names starting with `rpc.` should be rejected during registration (reserved by spec)
- A batch containing 1000+ requests should not blow the stack (no deep recursion)
- `handleRequest` receiving a non-string, non-object input (e.g., number) returns -32600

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
| 19 | pending | |
| 20 | pending | |

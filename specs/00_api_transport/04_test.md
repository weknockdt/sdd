# API Transport (HTTP + WebSocket) — Tests

## Test Cases

### Case 1: POST /rpc with valid single request
- **Input:** POST `/rpc` with body `{ "jsonrpc": "2.0", "method": "system.ping", "id": 1 }` and no Authorization header
- **Expected:** HTTP 200 with JSON-RPC response `{ "jsonrpc": "2.0", "result": ..., "id": 1 }` and `Content-Type: application/json`
- **Type:** integration

### Case 2: POST /rpc with batch request
- **Input:** POST `/rpc` with body containing an array of 3 valid JSON-RPC requests
- **Expected:** HTTP 200 with a JSON array of 3 JSON-RPC responses, each matching their respective request `id`
- **Type:** integration

### Case 3: POST /rpc with malformed JSON
- **Input:** POST `/rpc` with body `{invalid json`
- **Expected:** HTTP 200 with JSON-RPC Parse Error response `{ "jsonrpc": "2.0", "error": { "code": -32700, "message": "Parse error" }, "id": null }`
- **Type:** integration

### Case 4: POST /rpc extracts Bearer token into RpcContext
- **Input:** POST `/rpc` with `Authorization: Bearer test-jwt-token` header and a valid JSON-RPC request
- **Expected:** The engine receives an `RpcContext` with `token: "test-jwt-token"`, `transport: "http"`, and the client IP
- **Type:** integration

### Case 5: POST /rpc with empty Authorization header
- **Input:** POST `/rpc` with no Authorization header and a valid JSON-RPC request
- **Expected:** The engine receives an `RpcContext` with `token: null`; no HTTP error is returned (auth is the engine's concern)
- **Type:** integration

### Case 6: GET /rpc/methods returns registered methods
- **Input:** GET `/rpc/methods` with engine having methods `["auth.login", "orders.search", "system.ping"]` registered
- **Expected:** HTTP 200 with JSON array `["auth.login", "orders.search", "system.ping"]`
- **Type:** integration

### Case 7: GET /health returns status and uptime
- **Input:** GET `/health`
- **Expected:** HTTP 200 with body matching `{ "status": "ok", "uptime": <number> }` where uptime is a positive number
- **Type:** integration

### Case 8: Body size limit rejects payloads over 10 MB
- **Input:** POST `/rpc` with a body exceeding 10 MB
- **Expected:** HTTP 413 or a JSON-RPC error indicating payload too large
- **Type:** integration

### Case 9: CORS headers are present on responses
- **Input:** OPTIONS `/rpc` with `Origin: http://localhost:5173`
- **Expected:** Response includes `Access-Control-Allow-Origin` header matching the configured CORS origin
- **Type:** integration

### Case 10: WebSocket connection and auth.token authentication
- **Input:** Open WebSocket to `/ws`, send `{ "jsonrpc": "2.0", "method": "auth.token", "params": { "token": "valid-jwt" }, "id": 1 }`
- **Expected:** Receive JSON-RPC success response; subsequent requests on the same connection include the authenticated context
- **Type:** integration

### Case 11: WebSocket rejects unauthenticated requests
- **Input:** Open WebSocket to `/ws`, immediately send `{ "jsonrpc": "2.0", "method": "orders.search", "params": {}, "id": 1 }` without prior `auth.token`
- **Expected:** Receive JSON-RPC error response with authentication required error
- **Type:** integration

### Case 12: WebSocket auth timeout closes connection
- **Input:** Open WebSocket to `/ws`, do not send any message for 10+ seconds
- **Expected:** Server closes the WebSocket connection
- **Type:** integration

### Case 13: WebSocket handles malformed JSON
- **Input:** Open authenticated WebSocket, send `not valid json`
- **Expected:** Receive JSON-RPC Parse Error response `{ "jsonrpc": "2.0", "error": { "code": -32700, "message": "Parse error" }, "id": null }`
- **Type:** integration

### Case 14: POST /rpc with empty batch array
- **Input:** POST `/rpc` with body `[]`
- **Expected:** JSON-RPC Invalid Request error response (empty batch is invalid per JSON-RPC 2.0 spec)
- **Type:** integration

## Edge Cases

- WebSocket client sends binary frame instead of text frame
- Multiple rapid WebSocket messages before auth.token response is received
- WebSocket client disconnects mid-request (engine should not crash)
- HTTP request with `Content-Type` other than `application/json`
- Simultaneous batch request containing both valid and invalid individual requests
- WebSocket connection from an origin not in CORS allowlist (CORS does not apply to WebSocket, but upgrade request headers could be checked)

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

# API Transport (HTTP + WebSocket)

## Status
- [ ] Requirement (this document)
- [ ] Design
- [ ] Implementation
- [ ] Tests

## Description

The API transport layer exposes the JSON-RPC 2.0 engine over two protocols: HTTP via an Express POST `/rpc` endpoint and WebSocket via `ws` on the `/ws` path. When this feature is working, clients can send JSON-RPC requests over HTTP with JWT authentication in the Authorization header, or establish a persistent WebSocket connection for real-time bidirectional communication. Additionally, a `/rpc/methods` discovery endpoint lists all registered methods, and a `/health` endpoint provides a REST health check for monitoring and load balancers.

## Acceptance Criteria

- [ ] `POST /rpc` accepts a JSON-RPC 2.0 request body, extracts JWT from the `Authorization: Bearer <token>` header, builds an `RpcContext`, calls `engine.handleRequest()`, and returns the JSON-RPC response with `Content-Type: application/json`
- [ ] `POST /rpc` supports batch requests (JSON array of requests) and returns a JSON array of responses
- [ ] `POST /rpc` returns a JSON-RPC error response (not an HTTP error) when the body is malformed or the method is not found
- [ ] `GET /rpc/methods` returns a JSON array of all registered RPC method names (for client discovery and documentation)
- [ ] `GET /health` returns `{ "status": "ok", "uptime": <seconds> }` with HTTP 200
- [ ] WebSocket server listens on the `/ws` path using the `ws` library
- [ ] WebSocket clients authenticate by sending an `auth.token` JSON-RPC request as the first message; the server verifies the JWT and binds the user context to the connection
- [ ] Unauthenticated WebSocket messages (except `auth.token`) are rejected with a JSON-RPC error response
- [ ] WebSocket messages are parsed as JSON-RPC requests, dispatched to the engine, and responses are sent back as JSON strings
- [ ] CORS is enabled on all HTTP endpoints with configurable allowed origins via environment variable
- [ ] Express body parser is configured with a 10 MB limit to support AI image uploads (base64-encoded)
- [ ] Invalid JSON in HTTP or WebSocket messages returns a JSON-RPC Parse Error (-32700)

## Constraints

- Express 4.x as the HTTP framework (aligned with scaffold)
- `ws` library for WebSocket (not Socket.IO — no need for fallback transports or rooms)
- Body size limit: 10 MB (`express.json({ limit: '10mb' })`)
- CORS origin configurable via `CORS_ORIGIN` environment variable; defaults to `*` in development
- WebSocket connections without successful `auth.token` within 10 seconds are forcefully closed
- No HTTP-level authentication middleware — JWT extraction happens inside the transport and is passed to the engine via `RpcContext`; the engine's auth middleware handles verification
- Health endpoint must not require authentication

## Dependencies

- `specs/00_rpc_engine/` — The transport delegates all request processing to the JSON-RPC 2.0 engine; it only handles protocol-level concerns (HTTP parsing, WebSocket framing, CORS)

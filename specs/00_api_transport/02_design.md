# API Transport (HTTP + WebSocket) — Design

## Technical Decisions

**Express router isolation**
The HTTP transport is implemented as an Express `Router` rather than attaching routes directly to the app. This allows the transport to be mounted at any path prefix and makes it testable in isolation with Supertest. The router owns three routes: `POST /rpc`, `GET /rpc/methods`, and `GET /health`. CORS middleware is applied at the router level so it only affects API routes, not static file serving.

**WebSocket upgrade on /ws path**
The WebSocket server is created with `noServer: true` and attached to the HTTP server's `upgrade` event, filtering by request path (`/ws`). This avoids conflicts with other potential upgrade handlers and keeps the WebSocket lifecycle under explicit control. Each connection maintains its own `RpcContext` that starts unauthenticated and is populated after a successful `auth.token` call.

**auth.token as a JSON-RPC method for WebSocket auth**
Rather than using query-string tokens or a custom handshake protocol, WebSocket authentication uses a standard JSON-RPC call to `auth.token` with the JWT as a parameter. This keeps the protocol uniform — every message on the WebSocket is a JSON-RPC request/response — and allows the same JWT verification logic used by the HTTP transport. A 10-second authentication timeout prevents abandoned connections from consuming resources.

**RpcContext construction**
For HTTP requests, the transport extracts the raw JWT from the Authorization header and places it in `RpcContext.token`. For WebSocket requests, the token is stored on the connection object after `auth.token` succeeds and injected into every subsequent request's context. The transport does NOT verify the JWT — that responsibility belongs to the engine's auth middleware, maintaining a clean separation of concerns.

## Interfaces

```typescript
// packages/server/src/rpc/transport.ts

import { Router, Request, Response } from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { Server as HttpServer } from 'http';
import { RpcEngine } from './engine';

/**
 * Context passed to the RPC engine with every request.
 * The transport populates `token`; the engine's auth middleware
 * resolves it into `userId`, `role`, etc.
 */
interface RpcContext {
  token: string | null;
  ip: string;
  transport: 'http' | 'ws';
}

/**
 * Extended WebSocket with authentication state.
 */
interface AuthenticatedWebSocket extends WebSocket {
  rpcContext: RpcContext;
  isAuthenticated: boolean;
  authTimeout: ReturnType<typeof setTimeout>;
}

/**
 * Configuration for the transport layer.
 */
interface TransportConfig {
  engine: RpcEngine;
  corsOrigin?: string;        // defaults to '*'
  bodyLimit?: string;         // defaults to '10mb'
  wsAuthTimeoutMs?: number;   // defaults to 10000
}

/**
 * Creates the Express router for HTTP transport.
 */
function createHttpTransport(config: TransportConfig): Router;

/**
 * Creates and attaches the WebSocket server to the HTTP server.
 */
function createWsTransport(server: HttpServer, config: TransportConfig): WebSocketServer;

/**
 * Helper: extracts Bearer token from Authorization header.
 * Returns null if header is missing or malformed.
 */
function extractBearerToken(authHeader: string | undefined): string | null;
```

## File Structure

| File | Action | Description |
|------|--------|-------------|
| `packages/server/src/rpc/transport.ts` | create | HTTP router (POST /rpc, GET /rpc/methods, GET /health) and WebSocket server setup with auth.token flow |
| `packages/server/src/index.ts` | modify | Import transport, create HTTP server, mount router, attach WebSocket server |
| `packages/server/.env.example` | modify | Add `CORS_ORIGIN` and `PORT` variables |
| `packages/server/package.json` | modify | Add `ws`, `cors` dependencies |

## Discarded Alternatives

**Socket.IO instead of ws**
Socket.IO provides fallback transports, rooms, and namespaces, but the application only needs raw WebSocket for JSON-RPC message exchange and server-push notifications. Socket.IO's abstraction layer adds bundle size, hides the WebSocket protocol behind its own framing, and makes it harder to maintain strict JSON-RPC 2.0 compliance. The `ws` library is minimal, well-maintained, and gives full control over the message format.

**Query string token for WebSocket auth**
Passing the JWT as a query parameter during the WebSocket handshake (`ws://host/ws?token=xxx`) would allow authentication before the connection is fully established. However, query strings appear in server access logs and browser history, creating a security concern. Using `auth.token` as a JSON-RPC method keeps the token in the message body and maintains protocol uniformity.

**Separate Express apps for API and health**
Running the health check on a separate port or Express instance was considered for environments where the health endpoint should not be exposed publicly. This was rejected as unnecessary complexity for a PaaS deployment where all ports are behind a load balancer. The health endpoint is simply unauthenticated on the same router.

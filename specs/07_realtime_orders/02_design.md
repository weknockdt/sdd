# Real-Time Order Updates -- Design

## Technical Decisions

**Redis Pub/Sub for cross-instance fan-out**
Each server instance maintains a `SubscriptionManager` that tracks which WebSocket clients are subscribed to which channels. When a client subscribes to `orders:{establishmentId}`, the manager checks whether any other client on this server instance is already subscribed to that Redis channel. If not, it subscribes the server's Redis subscriber connection to that channel. When a message arrives from Redis, the manager fans it out to all local WebSocket clients subscribed to that channel. This architecture enables horizontal scaling: multiple server instances behind a load balancer each receive events from Redis and distribute them to their connected clients. The alternative of direct WebSocket-to-WebSocket broadcasting was rejected because it cannot scale beyond a single process.

**Subscription RPC methods over WebSocket**
Subscriptions use standard JSON-RPC methods (`subscribe.orders`, `unsubscribe.orders`) sent over the existing WebSocket connection rather than a separate subscription protocol. This keeps the protocol uniform -- every message is JSON-RPC -- and leverages the existing authentication context on the WebSocket connection. The subscription state is tied to the connection lifecycle: when a WebSocket disconnects, all its subscriptions are automatically cleaned up.

**Fire-and-forget event publishing**
Order mutation handlers (create, update, cancel, review, invoice) publish events to Redis after the database transaction commits but do not await delivery confirmation. The `redis.publish()` call is non-blocking and failures are logged but do not affect the mutation response. This ensures that real-time notifications never degrade the reliability or latency of order operations. Clients that miss events due to disconnection must re-fetch current state on reconnect.

**JSON-RPC notification format for server push**
Server-to-client events use the JSON-RPC 2.0 notification format (no `id` field), with method `notify.orders`. This distinguishes push events from RPC responses and allows the client to route them through a separate event handler without conflicting with pending RPC request/response pairs. The client RPC layer inspects incoming messages: if an `id` is present, it resolves the corresponding promise; if not, it dispatches to the notification handler.

**Client-side auto-reconnect with exponential backoff**
The `useSubscription` hook manages WebSocket reconnection with exponential backoff (1s, 2s, 4s, 8s, capped at 30s). On successful reconnection, the hook re-sends all active subscription messages and triggers a data refresh to catch any events missed during the disconnection window. The backoff timer resets after a stable connection lasting more than 10 seconds. This approach was chosen over a fixed-interval reconnect because it reduces server load during widespread outages.

## Interfaces

```typescript
// packages/server/src/realtime/subscription-manager.ts

import { WebSocket } from 'ws';

export interface OrderEvent {
  type: 'order.created' | 'order.updated' | 'order.reviewed' | 'order.canceled' | 'order.invoiced';
  orderId: number;
  statusCode: number;
  data: {
    id: number;
    orderNumber: number;
    status: number;
    establishmentName: string;
    amount: number;
    updatedAt: string;
  };
}

export interface SubscriptionManager {
  /**
   * Subscribe a WebSocket client to a channel.
   * Manages Redis subscription lifecycle (subscribes to Redis only if
   * this is the first client on this server for that channel).
   */
  subscribe(ws: WebSocket, channel: string): void;

  /**
   * Unsubscribe a WebSocket client from a channel.
   * Unsubscribes from Redis if no more local clients need that channel.
   */
  unsubscribe(ws: WebSocket, channel: string): void;

  /**
   * Remove all subscriptions for a disconnected WebSocket client.
   */
  removeClient(ws: WebSocket): void;

  /**
   * Publish an event to a Redis channel (called by order mutation handlers).
   */
  publish(channel: string, event: OrderEvent): Promise<void>;

  /**
   * Shut down: unsubscribe all Redis channels, clear all state.
   */
  shutdown(): void;
}

export function createSubscriptionManager(): SubscriptionManager;
```

```typescript
// packages/server/src/realtime/order-events.ts

import { PrismaClient } from '@prisma/client';
import { SubscriptionManager, OrderEvent } from './subscription-manager';

/**
 * Publishes an order event to the appropriate Redis channel.
 * Called after order mutations (create, update, cancel, review, invoice).
 * Fire-and-forget: errors are logged but do not propagate.
 */
export function publishOrderEvent(
  manager: SubscriptionManager,
  type: OrderEvent['type'],
  order: { id: number; orderNumber: number; status: number; establishmentId: number; establishmentName: string; amount: number; updatedAt: Date }
): void;
```

```typescript
// packages/server/src/realtime/subscribe.handlers.ts

import { RpcHandler } from '../rpc/engine';

/**
 * subscribe.orders handler (WebSocket only).
 * Params: { establishmentId?: number }
 * Admin: subscribes to all channels or a specific one.
 * Restaurant: must specify establishmentId matching their assignment.
 */
export const subscribeOrdersHandler: RpcHandler;

/**
 * unsubscribe.orders handler (WebSocket only).
 * Params: { establishmentId?: number }
 */
export const unsubscribeOrdersHandler: RpcHandler;

// Registration: engine.registerModule('subscribe', { orders: subscribeOrdersHandler })
// Registration: engine.registerModule('unsubscribe', { orders: unsubscribeOrdersHandler })
```

```typescript
// packages/client/src/hooks/use-subscription.ts

export interface SubscriptionEvent<T = unknown> {
  type: string;
  data: T;
}

export interface UseSubscriptionReturn<T = unknown> {
  /** Latest event received */
  lastEvent: SubscriptionEvent<T> | null;
  /** All events received since subscription (capped at 100) */
  events: SubscriptionEvent<T>[];
  /** Whether the WebSocket is currently connected */
  isConnected: boolean;
  /** Manually unsubscribe */
  unsubscribe: () => void;
}

/**
 * Subscribes to a real-time channel via WebSocket.
 * Handles auto-reconnect with exponential backoff.
 * On reconnect, re-subscribes and triggers onReconnect callback.
 */
export function useSubscription<T = unknown>(
  channel: string,
  params?: Record<string, unknown>,
  onReconnect?: () => void
): UseSubscriptionReturn<T>;
```

```typescript
// packages/client/src/components/layout/ConnectionStatus.tsx

/**
 * Connection status indicator displayed in the app header.
 * Green dot = connected, Red dot = disconnected.
 * Shows tooltip with connection details on hover.
 */
export function ConnectionStatus(): JSX.Element;
```

## File Structure

| File | Action | Description |
|------|--------|-------------|
| `packages/server/src/realtime/subscription-manager.ts` | create | SubscriptionManager: tracks WS-to-channel mappings, manages Redis Pub/Sub lifecycle |
| `packages/server/src/realtime/order-events.ts` | create | publishOrderEvent helper called by order mutation handlers |
| `packages/server/src/realtime/subscribe.handlers.ts` | create | RPC handlers for subscribe.orders and unsubscribe.orders |
| `packages/server/src/realtime/index.ts` | create | Barrel file re-exporting subscription manager, handlers, and types |
| `packages/server/src/modules/orders/orders.service.ts` | modify | Add publishOrderEvent calls after create, update, cancel, review, invoice operations |
| `packages/server/src/index.ts` | modify | Create SubscriptionManager instance, register subscribe/unsubscribe modules, wire into WS disconnect handler |
| `packages/client/src/hooks/use-subscription.ts` | create | useSubscription React hook with auto-reconnect and event stream |
| `packages/client/src/components/layout/ConnectionStatus.tsx` | create | Green/red dot connection indicator for app header |
| `packages/client/src/components/layout/AppLayout.tsx` | modify | Add ConnectionStatus component to header |
| `packages/client/src/pages/orders/OrdersPage.tsx` | modify | Integrate useSubscription for live order list updates with highlight animations |
| `packages/client/src/pages/dashboard/DashboardPage.tsx` | modify | Integrate useSubscription for live counter updates |
| `packages/client/src/lib/rpc-client.ts` | modify | Add notification handler routing for messages without `id` field |
| `packages/shared/src/validation/subscribe.ts` | create | Zod schemas for subscribe/unsubscribe params |

## Discarded Alternatives

**Server-Sent Events (SSE) instead of WebSocket**
SSE provides a simpler server-push mechanism over HTTP with automatic reconnection built into the browser. However, the project already has a WebSocket transport for JSON-RPC, and SSE would require a separate transport layer, separate authentication flow, and cannot support client-to-server messages (needed for subscribe/unsubscribe). Using the existing WebSocket connection avoids duplicating infrastructure.

**Per-order Redis channels (orders:{orderId})**
Subscribing to individual order channels would provide fine-grained targeting but would create thousands of Redis subscriptions per client. Using establishment-level channels (`orders:{establishmentId}`) groups events naturally by the user's access scope and keeps the number of subscriptions manageable (one per establishment the user can access).

**Persisted event log with replay on reconnect**
Storing events in a Redis Stream or database table would allow clients to replay missed events on reconnect. This was rejected because the added complexity (consumer groups, offset tracking, retention policies) is not justified when the client can simply re-fetch the current order list on reconnect. The current order state is always authoritative; events are optimistic UI hints, not the source of truth.

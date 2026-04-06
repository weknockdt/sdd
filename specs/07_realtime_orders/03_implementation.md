# Real-Time Order Updates -- Implementation

## Status
`pending`

## Modified Files

| File | Status | Notes |
|------|--------|-------|
| `packages/server/src/realtime/subscription-manager.ts` | pending | SubscriptionManager with Redis Pub/Sub and WS fan-out |
| `packages/server/src/realtime/order-events.ts` | pending | publishOrderEvent fire-and-forget helper |
| `packages/server/src/realtime/subscribe.handlers.ts` | pending | RPC handlers for subscribe.orders / unsubscribe.orders |
| `packages/server/src/realtime/index.ts` | pending | Barrel re-exports |
| `packages/server/src/modules/orders/orders.service.ts` | pending | Add event publishing after order mutations |
| `packages/server/src/index.ts` | pending | Wire SubscriptionManager, register modules, WS disconnect cleanup |
| `packages/client/src/hooks/use-subscription.ts` | pending | useSubscription hook with reconnect and event stream |
| `packages/client/src/components/layout/ConnectionStatus.tsx` | pending | Green/red dot indicator |
| `packages/client/src/components/layout/AppLayout.tsx` | pending | Add ConnectionStatus to header |
| `packages/client/src/pages/orders/OrdersPage.tsx` | pending | Live updates with highlight animations |
| `packages/client/src/pages/dashboard/DashboardPage.tsx` | pending | Live counter updates from order events |
| `packages/client/src/lib/rpc-client.ts` | pending | Notification handler routing |
| `packages/shared/src/validation/subscribe.ts` | pending | Zod schemas for subscribe/unsubscribe params |

## Implementation Notes

### Step 1: Validation schemas
Create `packages/shared/src/validation/subscribe.ts`:
```typescript
import { z } from 'zod';

export const subscribeOrdersSchema = z.object({
  establishmentId: z.number().int().positive().optional(),
});

export const unsubscribeOrdersSchema = z.object({
  establishmentId: z.number().int().positive().optional(),
});
```

### Step 2: SubscriptionManager
Create `packages/server/src/realtime/subscription-manager.ts`:
- Maintain two maps: `channelToClients: Map<string, Set<WebSocket>>` and `clientToChannels: Map<WebSocket, Set<string>>`
- `subscribe(ws, channel)`:
  1. Add ws to `channelToClients.get(channel)` (create Set if needed)
  2. Add channel to `clientToChannels.get(ws)` (create Set if needed)
  3. If this is the first client for this channel on this server, call `redisSubscriber.subscribe(channel)`
  4. Set up Redis message handler that fans out to all clients in `channelToClients.get(channel)`
- `unsubscribe(ws, channel)`:
  1. Remove ws from `channelToClients.get(channel)`
  2. Remove channel from `clientToChannels.get(ws)`
  3. If no clients remain for this channel, call `redisSubscriber.unsubscribe(channel)`
- `removeClient(ws)`:
  1. For each channel in `clientToChannels.get(ws)`, call `unsubscribe(ws, channel)`
  2. Delete ws from `clientToChannels`
- `publish(channel, event)`: Call `redisPublisher.publish(channel, JSON.stringify(event))`. Log errors but do not throw.
- Fan-out handler: On Redis message, parse JSON, iterate `channelToClients.get(channel)`, send JSON-RPC notification to each connected ws:
  ```typescript
  ws.send(JSON.stringify({
    jsonrpc: '2.0',
    method: 'notify.orders',
    params: event,
  }));
  ```

### Step 3: Order event publishing
Create `packages/server/src/realtime/order-events.ts`:
- `publishOrderEvent(manager, type, order)`:
  1. Build channel: `orders:${order.establishmentId}`
  2. Build event payload with type, orderId, statusCode, and minimal data
  3. Call `manager.publish(channel, event)` -- no await, fire-and-forget

### Step 4: Subscribe/unsubscribe handlers
Create `packages/server/src/realtime/subscribe.handlers.ts`:
- `subscribeOrdersHandler`:
  1. Verify transport is WebSocket (reject HTTP requests with `RpcError`)
  2. Validate params with `subscribeOrdersSchema`
  3. If admin role and no establishmentId: query all establishment IDs, subscribe to each `orders:{id}` channel
  4. If admin role with establishmentId: subscribe to `orders:{establishmentId}`
  5. If restaurant role: verify establishmentId is in user's assigned establishments, subscribe
  6. Return `{ subscribed: true, channel: "orders:{id}" }`
- `unsubscribeOrdersHandler`: Mirror logic, call `manager.unsubscribe()`

### Step 5: Wire into server
In `packages/server/src/index.ts`:
- Create SubscriptionManager instance on startup
- Register `subscribe` and `unsubscribe` modules with the RPC engine
- In the WebSocket `close` event handler, call `manager.removeClient(ws)`
- Pass manager reference to order service (or use a singleton/DI pattern)

### Step 6: Modify order service
In `packages/server/src/modules/orders/orders.service.ts`:
- After each successful order mutation (create, update, cancel, review, invoice), call:
  ```typescript
  publishOrderEvent(subscriptionManager, 'order.created', {
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.statusCode,
    establishmentId: order.establishmentId,
    establishmentName: order.establishment.name,
    amount: order.amount,
    updatedAt: order.updatedAt,
  });
  ```

### Step 7: Client RPC notification routing
In `packages/client/src/lib/rpc-client.ts`:
- In the WebSocket message handler, check if the message has an `id` field
- If no `id`: treat as notification, dispatch to registered notification listeners
- Add `onNotification(method: string, handler: (params) => void)` and `offNotification(method, handler)` methods to the RPC client

### Step 8: useSubscription hook
Create `packages/client/src/hooks/use-subscription.ts`:
- Accept channel name, optional params, optional onReconnect callback
- On mount: send `subscribe.orders` RPC call via WebSocket
- Register notification handler for `notify.orders`
- Maintain state: `lastEvent`, `events` (capped at 100), `isConnected`
- Auto-reconnect with exponential backoff: 1s, 2s, 4s, 8s, max 30s
- On reconnect: re-send subscribe, call onReconnect (which triggers data refresh)
- On unmount: send `unsubscribe.orders`, remove notification handler
- Expose `isConnected` from WebSocket readyState

### Step 9: ConnectionStatus component
Create `packages/client/src/components/layout/ConnectionStatus.tsx`:
- Read `isConnected` from a shared WebSocket connection context or store
- Render a small circle: `bg-green-500` when connected, `bg-red-500` when disconnected
- Tooltip on hover: "Connected" or "Disconnected - reconnecting..."
- Add to AppLayout header bar

### Step 10: OrdersPage integration
Modify `packages/client/src/pages/orders/OrdersPage.tsx`:
- Call `useSubscription('orders')` with onReconnect that re-fetches order list
- On `order.created` event: prepend new order to list, apply `animate-highlight` CSS class (yellow flash that fades over 2s)
- On `order.updated`/`order.reviewed`/`order.canceled`/`order.invoiced`: find order in list by ID, update status, apply `animate-flash` CSS class
- Toast notification via a toast library or custom component

### Step 11: DashboardPage integration
Modify `packages/client/src/pages/dashboard/DashboardPage.tsx`:
- Call `useSubscription('orders')` with onReconnect that re-fetches dashboard
- On any order event: increment/update relevant counters optimistically, or simply re-fetch dashboard data

### Step 12: Validate
- Start two server instances behind a load balancer (or manually test with two ports)
- Create an order via one server, verify the event arrives on clients connected to the other server
- Test reconnection by restarting the server and verifying the client reconnects and re-subscribes
- Verify restaurant users cannot subscribe to unauthorized establishments

## Changelog

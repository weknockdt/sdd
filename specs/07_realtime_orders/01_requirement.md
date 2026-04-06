# Real-Time Order Updates

## Status
- [ ] Requirement (this document)
- [ ] Design
- [ ] Implementation
- [ ] Tests

## Description

The real-time order updates module replaces the legacy 60-second polling mechanism with push-based updates via WebSocket and Redis Pub/Sub. When any order is created, updated, canceled, reviewed, or invoiced, the server publishes an event through Redis that fans out to all connected WebSocket clients subscribed to the relevant establishment channel. Administrators receive events for all establishments while restaurant users receive events only for their assigned establishments. The client displays live order list updates, dashboard counter refreshes, toast notifications, and a persistent connection status indicator.

## Acceptance Criteria

- [ ] When an order is created, the server publishes an event to Redis channel `orders:{establishmentId}` with payload `{ type: "order.created", orderId, statusCode, data }`
- [ ] When an order status changes (updated, reviewed, canceled, invoiced), the server publishes to `orders:{establishmentId}` with the corresponding event type (`order.updated`, `order.reviewed`, `order.canceled`, `order.invoiced`)
- [ ] RPC method `subscribe.orders(establishmentId?)` is available over WebSocket and subscribes the client to order events; omitting `establishmentId` subscribes admin users to all establishment channels
- [ ] RPC method `unsubscribe.orders(establishmentId?)` removes the client's subscription to order events
- [ ] `subscribe.orders` without `establishmentId` is restricted to admin-role users; restaurant users must specify their own establishment IDs
- [ ] Restaurant-role users can only subscribe to establishments assigned to them; attempts to subscribe to other establishments return `RpcError.forbidden`
- [ ] Events are delivered as JSON-RPC notifications over the WebSocket connection (no `id` field, method = `notify.orders`)
- [ ] The `useSubscription(channel)` React hook connects to the WebSocket, sends the subscribe message, listens for events, and exposes the event stream
- [ ] OrdersPage integrates `useSubscription`: new order events are prepended to the list with a highlight animation; status change events update the affected row in-place with a flash effect
- [ ] DashboardPage live counters update automatically when order events are received (totalDeliveries, totalAmount)
- [ ] Toast notifications appear for new orders ("New order #1234 from Pizza Place") and status changes ("Order #1234 reviewed")
- [ ] A connection status indicator is visible in the app header: green dot when WebSocket is connected, red dot when disconnected
- [ ] The WebSocket client automatically reconnects on disconnect with exponential backoff (1s, 2s, 4s, 8s, max 30s)
- [ ] Multiple server instances can fan out events to their respective connected clients via Redis Pub/Sub (horizontal scaling)
- [ ] Redis Pub/Sub subscription is per-server-instance; each server subscribes to channels that its connected clients need
- [ ] When a WebSocket client disconnects, its channel subscriptions are cleaned up; if no clients on a server need a channel, the server unsubscribes from Redis

## Constraints

- WebSocket messages must conform to JSON-RPC 2.0 notification format: `{ jsonrpc: "2.0", method: "notify.orders", params: { type, orderId, statusCode, data } }`
- Redis Pub/Sub is fire-and-forget; events are not persisted or replayed for clients that reconnect (client must re-fetch current state on reconnect)
- Event payload `data` must include only the fields needed for UI update (id, orderNumber, status, establishmentName, amount, updatedAt) to minimize bandwidth
- Auto-reconnect backoff must cap at 30 seconds and reset after a successful connection
- Toast notifications must auto-dismiss after 5 seconds and be dismissible by click
- The subscription manager must track per-connection subscriptions to avoid duplicate Redis subscriptions per server
- Server-side event publishing must not block the order mutation response; publish is fire-and-forget

## Dependencies

- `specs/05_dashboard/` -- Dashboard counters that update in real-time from order events
- `specs/03_orders_crud/` -- Order create/update operations that trigger event publishing
- `specs/03_order_workflow/` -- Order review/cancel/invoice operations that trigger event publishing
- `specs/00_redis/` -- Redis Pub/Sub for cross-instance event fan-out
- `specs/00_api_transport/` -- WebSocket server and authenticated connection handling
- `specs/01_auth_middleware/` -- JWT role extraction for subscription authorization
- `specs/00_rpc_engine/` -- RPC method registration for subscribe/unsubscribe handlers

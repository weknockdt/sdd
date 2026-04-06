# Real-Time Order Updates -- Tests

## Test Cases

### Case 1: Subscribe to orders channel as admin (all establishments)
- **Input:** Authenticated admin WebSocket sends `subscribe.orders({})` (no establishmentId)
- **Expected:** Server subscribes the client to all establishment channels. Returns `{ subscribed: true }`. Subsequent order events for any establishment are delivered to this client.
- **Type:** integration

### Case 2: Subscribe to orders channel as admin (specific establishment)
- **Input:** Authenticated admin WebSocket sends `subscribe.orders({ establishmentId: 5 })`
- **Expected:** Server subscribes the client to `orders:5` only. Returns `{ subscribed: true, channel: "orders:5" }`. Events for other establishments are not delivered.
- **Type:** integration

### Case 3: Subscribe to orders channel as restaurant user (own establishment)
- **Input:** Authenticated restaurant user (assigned to establishments 5, 7) sends `subscribe.orders({ establishmentId: 5 })`
- **Expected:** Server subscribes the client to `orders:5`. Returns `{ subscribed: true, channel: "orders:5" }`.
- **Type:** integration

### Case 4: Subscribe to unauthorized establishment as restaurant user
- **Input:** Authenticated restaurant user (assigned to establishments 5, 7) sends `subscribe.orders({ establishmentId: 99 })`
- **Expected:** Returns `RpcError.forbidden` with message indicating the user does not have access to establishment 99.
- **Type:** unit

### Case 5: Restaurant user subscribes without establishmentId
- **Input:** Authenticated restaurant user sends `subscribe.orders({})` (no establishmentId)
- **Expected:** Returns `RpcError` with code -32602 (invalidParams), message "Restaurant users must specify an establishmentId".
- **Type:** unit

### Case 6: Subscribe via HTTP transport rejected
- **Input:** `subscribe.orders` sent via HTTP `POST /rpc`
- **Expected:** Returns `RpcError` with message "Subscription methods are only available over WebSocket".
- **Type:** unit

### Case 7: Order created event is published and delivered
- **Input:** Admin client subscribed to `orders:5`. A new order is created for establishment 5.
- **Expected:** Client receives JSON-RPC notification: `{ jsonrpc: "2.0", method: "notify.orders", params: { type: "order.created", orderId: <id>, statusCode: 400, data: { ... } } }`
- **Type:** integration

### Case 8: Order status change event is published and delivered
- **Input:** Admin client subscribed to `orders:5`. Order 123 in establishment 5 is reviewed (status 400 -> 500).
- **Expected:** Client receives notification with `type: "order.reviewed"`, `statusCode: 500`, and updated data.
- **Type:** integration

### Case 9: Order canceled event is published and delivered
- **Input:** Admin client subscribed to `orders:5`. Order 123 (businessKindCode 100) is canceled.
- **Expected:** Client receives notification with `type: "order.canceled"`, `statusCode: 1100`.
- **Type:** integration

### Case 10: Order invoiced event is published and delivered
- **Input:** Admin client subscribed to `orders:5`. Order 123 is invoiced (status -> 600).
- **Expected:** Client receives notification with `type: "order.invoiced"`, `statusCode: 600`.
- **Type:** integration

### Case 11: Unsubscribe stops event delivery
- **Input:** Admin client subscribes to `orders:5`, then sends `unsubscribe.orders({ establishmentId: 5 })`. A new order is created for establishment 5.
- **Expected:** Client does NOT receive the order.created notification after unsubscribing.
- **Type:** integration

### Case 12: WebSocket disconnect cleans up subscriptions
- **Input:** Admin client subscribes to `orders:5` and `orders:7`, then disconnects.
- **Expected:** Server removes the client from both channel sets. If no other clients need those channels, the server unsubscribes from Redis for those channels.
- **Type:** integration

### Case 13: Cross-instance fan-out via Redis Pub/Sub
- **Input:** Server A has a client subscribed to `orders:5`. Server B processes an order creation for establishment 5 and publishes to Redis.
- **Expected:** Server A's Redis subscriber receives the event and delivers it to the client on Server A.
- **Type:** integration

### Case 14: Event publishing does not block order mutation
- **Input:** Redis is temporarily unreachable. An order is created.
- **Expected:** The order creation succeeds and returns normally. The publish failure is logged but does not cause an error response.
- **Type:** integration

### Case 15: Client auto-reconnect with exponential backoff
- **Input:** WebSocket connection is severed. Client attempts reconnection.
- **Expected:** Client retries at 1s, 2s, 4s, 8s, 16s, 30s (capped). After successful reconnect, re-sends subscribe messages and triggers data refresh.
- **Type:** e2e

### Case 16: Connection status indicator shows connected
- **Input:** WebSocket is connected and authenticated.
- **Expected:** Green dot visible in app header. Tooltip reads "Connected".
- **Type:** e2e

### Case 17: Connection status indicator shows disconnected
- **Input:** WebSocket connection is lost.
- **Expected:** Red dot visible in app header. Tooltip reads "Disconnected - reconnecting...".
- **Type:** e2e

### Case 18: OrdersPage prepends new order with highlight animation
- **Input:** OrdersPage is open with existing orders. A new order event arrives.
- **Expected:** New order row appears at the top of the list with a yellow highlight that fades over 2 seconds. A toast notification appears: "New order #1234 from Pizza Place".
- **Type:** e2e

### Case 19: OrdersPage updates order status in-place with flash
- **Input:** OrdersPage is open. An order.reviewed event arrives for an order visible in the list.
- **Expected:** The order's status column updates to the new status with a brief flash animation. A toast notification appears: "Order #1234 reviewed".
- **Type:** e2e

### Case 20: DashboardPage counters update on order event
- **Input:** DashboardPage is open with counters showing totalDeliveries=50. An order.created event arrives.
- **Expected:** totalDeliveries counter updates (either optimistically incremented to 51 or dashboard data is re-fetched).
- **Type:** e2e

### Case 21: Multiple clients on same channel receive same event
- **Input:** Two admin clients are subscribed to `orders:5`. An order is created for establishment 5.
- **Expected:** Both clients receive the `order.created` notification.
- **Type:** integration

### Case 22: Unauthenticated WebSocket cannot subscribe
- **Input:** WebSocket connection that has not completed `auth.token`. Sends `subscribe.orders({})`.
- **Expected:** Returns `RpcError.unauthorized`.
- **Type:** unit

## Edge Cases

- Client subscribes to the same channel twice: should be idempotent, not duplicate events
- Server receives Redis message for a channel with no remaining local clients (race condition during disconnect): message is dropped silently
- Very high event throughput (100+ orders/second): subscription manager must not bottleneck; consider batching or throttling UI updates
- Client reconnects during a burst of events: missed events are not replayed; client relies on re-fetch for consistency
- Admin subscribes to all channels, then a new establishment is created: admin does not automatically receive events for the new establishment until they re-subscribe
- WebSocket send fails for a specific client (buffer full): that client is disconnected and cleaned up, other clients are unaffected
- Order mutation triggers multiple events (e.g., bulk review): each event is published independently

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
| 21 | pending | |
| 22 | pending | |

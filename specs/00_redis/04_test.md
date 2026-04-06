# Redis Service — Tests

## Test Cases

### Case 1: cacheSet and cacheGet round-trip
- **Input:** `cacheSet("test:key", { name: "Alice", score: 42 }, 60)` then `cacheGet<{ name: string; score: number }>("test:key")`
- **Expected:** Returns `{ name: "Alice", score: 42 }`
- **Type:** integration

### Case 2: cacheGet returns null for missing key
- **Input:** `cacheGet("test:nonexistent")`
- **Expected:** Returns `null`
- **Type:** integration

### Case 3: cacheSet respects TTL
- **Input:** `cacheSet("test:ttl", "value", 1)` then wait 1.5 seconds, then `cacheGet("test:ttl")`
- **Expected:** Returns `null` after TTL expires
- **Type:** integration

### Case 4: cacheDel removes a key
- **Input:** `cacheSet("test:del", "value", 60)` then `cacheDel("test:del")` then `cacheGet("test:del")`
- **Expected:** Returns `null`
- **Type:** integration

### Case 5: publish and subscribe deliver messages
- **Input:** `subscribe("test:channel", handler)` then `publish("test:channel", { event: "order.created", id: 1 })`
- **Expected:** handler is called with `{ event: "order.created", id: 1 }`
- **Type:** integration

### Case 6: unsubscribe stops message delivery
- **Input:** `subscribe("test:channel", handler)` then `unsubscribe("test:channel")` then `publish("test:channel", "ignored")`
- **Expected:** handler is not called after unsubscribe
- **Type:** integration

### Case 7: rateLimit allows requests within window
- **Input:** `rateLimit("test:rl", 60, 3)` called 3 times
- **Expected:** All three return `{ allowed: true, remaining: 2/1/0, retryAfter: 0 }`
- **Type:** integration

### Case 8: rateLimit blocks requests exceeding max
- **Input:** `rateLimit("test:rl", 60, 2)` called 3 times
- **Expected:** Third call returns `{ allowed: false, remaining: 0, retryAfter: >0 }`
- **Type:** integration

### Case 9: rateLimit resets after window expires
- **Input:** `rateLimit("test:rl", 1, 1)` twice (second blocked), wait 1.5s, call again
- **Expected:** Third call after wait returns `{ allowed: true, remaining: 0, retryAfter: 0 }`
- **Type:** integration

### Case 10: healthCheck reports connected
- **Input:** `healthCheck()` on a connected service
- **Expected:** Returns `{ connected: true, latencyMs: <some positive number> }`
- **Type:** integration

### Case 11: healthCheck reports disconnected
- **Input:** `healthCheck()` after calling `disconnect()`
- **Expected:** Returns `{ connected: false, latencyMs: -1 }` or similar indicator
- **Type:** integration

### Case 12: disconnect closes both connections
- **Input:** `disconnect()` then attempt `cacheGet("any")`
- **Expected:** Throws or returns error indicating closed connection
- **Type:** integration

## Edge Cases

- Publishing to a channel with no subscribers should not throw
- `cacheSet` with TTL of 0 should throw or be treated as invalid
- `cacheGet` with an empty string key should throw or return null
- Multiple concurrent `rateLimit` calls on the same key should not produce race conditions
- Reconnect after Redis restart should re-establish both command and subscriber connections
- `subscribe` called twice on the same channel should replace the previous handler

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

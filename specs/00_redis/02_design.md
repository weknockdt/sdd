# Redis Service — Design

## Technical Decisions

**ioredis with dual connections**
ioredis requires a dedicated connection for pub/sub because once a client enters subscriber mode it can only execute SUBSCRIBE, UNSUBSCRIBE, and PING. The service creates two ioredis instances from the same `REDIS_URL`: one for commands (cache, rate limiting, health) and one for subscriptions. Both share the same reconnect strategy. This is the standard pattern recommended by the ioredis documentation.

**Sliding-window rate limiter via sorted sets**
The rate limiter uses a Redis sorted set per key. Each request adds a member with the current timestamp as both score and value. Before counting, it removes entries older than the window. The count of remaining members determines whether the request is allowed. All operations are wrapped in a MULTI/EXEC transaction for atomicity. This approach is more accurate than a simple INCR+EXPIRE fixed-window counter because it prevents the burst-at-boundary problem, and avoids the complexity of a Lua script while remaining atomic.

**Lazy singleton pattern**
The Redis service exports a singleton object created on first access. This avoids connecting to Redis at import time (which would break tests that don't need Redis) while ensuring all modules share the same connections. A `createRedisService(url)` factory is also exported for testing with custom URLs or mocks.

**JSON serialization for all cache values**
All values stored via `cacheSet` are `JSON.stringify`'d and all values from `cacheGet` are `JSON.parse`'d. This keeps the interface type-safe (`cacheGet<T>` returns `T | null`) and avoids callers needing to handle serialization. The trade-off is that raw string caching has a tiny overhead from double-quoting, which is negligible for the expected cache sizes (dashboard aggregations, config objects).

## Interfaces

```typescript
// packages/server/src/services/redis.ts

import type Redis from "ioredis";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfter: number; // seconds until the window resets, 0 if allowed
}

export interface HealthCheckResult {
  connected: boolean;
  latencyMs: number;
}

export interface RedisService {
  /** The underlying ioredis command client (for advanced use) */
  readonly client: Redis;

  // --- Cache ---
  cacheGet<T = unknown>(key: string): Promise<T | null>;
  cacheSet(key: string, value: unknown, ttlSeconds: number): Promise<void>;
  cacheDel(key: string): Promise<void>;

  // --- Pub/Sub ---
  publish(channel: string, payload: unknown): Promise<void>;
  subscribe(channel: string, handler: (payload: unknown) => void): Promise<void>;
  unsubscribe(channel: string): Promise<void>;

  // --- Rate Limiting ---
  rateLimit(key: string, windowSeconds: number, maxHits: number): Promise<RateLimitResult>;

  // --- Health ---
  healthCheck(): Promise<HealthCheckResult>;

  // --- Lifecycle ---
  disconnect(): Promise<void>;
}

export function createRedisService(url?: string): RedisService;
```

## File Structure

| File | Action | Description |
|------|--------|-------------|
| `packages/server/src/services/redis.ts` | create | Redis service: dual ioredis connections, cache helpers, pub/sub, rate limiter, health check |
| `packages/server/tests/services/redis.test.ts` | create | Unit and integration tests for all Redis service methods |

## Discarded Alternatives

**node-redis (official Redis client)**
node-redis v4 was considered as the official client. It was rejected because ioredis has better TypeScript support out of the box, built-in cluster support, a more mature reconnection strategy, and is already the de-facto standard in the Express/Node ecosystem. The architecture document mandates ioredis.

**Lua scripts for rate limiting**
A Lua script would execute the entire rate-limit logic server-side in a single atomic call. This was rejected in favor of MULTI/EXEC with sorted sets because: (1) Lua scripts are harder to debug and test, (2) the sorted-set approach with MULTI/EXEC is already atomic for a single-instance Redis deployment, and (3) the project does not require Redis Cluster where MULTI/EXEC across keys would be problematic. If scaling to Redis Cluster becomes necessary, the implementation can be migrated to Lua without changing the interface.

**Bull/BullMQ for job queues**
Including a job queue in the Redis service was considered for background tasks (report generation, email sending). This was rejected because the current scope does not require job queues, and adding one would couple this foundation module to a specific queue library. Job queues can be added as a separate service in a later phase if needed.

# Redis Service

## Status
- [ ] Requirement (this document)
- [ ] Design
- [ ] Implementation
- [ ] Tests

## Description

The Redis service provides a centralized client for all Redis operations in the backend. It exposes cache helpers (get/set/del with TTL), pub/sub helpers for WebSocket fan-out, a rate limiting utility based on sliding-window counters, and a health check endpoint. Every server component that needs caching, real-time messaging, JWT blacklisting, or throttling depends on this service.

## Acceptance Criteria

- [ ] ioredis client connects to Redis 7 using `REDIS_URL` from environment, with automatic reconnect on failure
- [ ] `cacheGet<T>(key)` returns parsed JSON or `null`; `cacheSet(key, value, ttlSeconds)` stores JSON-serialized data; `cacheDel(key)` removes the key
- [ ] `publish(channel, payload)` sends JSON-serialized messages; `subscribe(channel, handler)` invokes handler with parsed payload on every message; `unsubscribe(channel)` removes the subscription
- [ ] `rateLimit(key, windowSeconds, maxHits)` returns `{ allowed: boolean; remaining: number; retryAfter: number }` using atomic Redis operations (MULTI/EXEC or Lua script)
- [ ] `healthCheck()` returns `{ connected: boolean; latencyMs: number }` by issuing a PING command
- [ ] A dedicated subscriber connection is created for pub/sub (ioredis requirement: pub/sub client cannot issue regular commands)
- [ ] `disconnect()` gracefully closes both the main and subscriber connections

## Constraints

- Redis 7 is the target version; no Redis Stack modules (RedisJSON, RediSearch) are used
- ioredis is the mandated client library (not node-redis)
- All cache values are JSON-serialized strings; binary storage is out of scope
- Rate limiter must be atomic — no race conditions under concurrent requests
- Reconnect strategy: exponential backoff with a max delay of 30 seconds
- Environment variable: `REDIS_URL` (defaults to `redis://localhost:6379`)

## Dependencies

- `specs/00_scaffold/` — Monorepo structure, TypeScript config, environment variable loading

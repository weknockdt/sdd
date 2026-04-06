# Authentication — Middleware & Authorization — Design

## Technical Decisions

**Two-phase check: authentication then authorization**
The middleware executes in two sequential phases. Phase 1 checks if the method is public (skip auth entirely), then verifies the JWT and checks the Redis blacklist. Phase 2 checks if the method is admin-only and compares against the user's role. This separation keeps the logic clean and ensures that authentication errors (invalid token) produce `RpcError.unauthorized` while authorization errors (insufficient role) produce `RpcError.forbidden`, matching standard HTTP semantics.

**Redis-backed JWT blacklist with TTL**
When a user logs out or a token is revoked, the token's hash (SHA-256 of the raw JWT string) is stored in Redis with a key like `blacklist:jwt:<hash>`. The TTL is set to the token's remaining lifetime (extracted from the `exp` claim). This means blacklist entries are automatically cleaned up by Redis — no cron job or manual purge is needed. The blacklist check adds a single Redis GET per authenticated request, which is sub-millisecond on localhost. Using a hash instead of the raw token prevents the key from being excessively long.

**Constant arrays for public and admin-only methods**
The `PUBLIC_METHODS` and `ADMIN_ONLY_METHODS` arrays are defined as `as const` tuples in a dedicated configuration file. This makes it easy to audit which methods have which access level, and the arrays serve as documentation. Wildcard entries like `management.*` are matched using a simple `startsWith` check (comparing `method.startsWith(pattern.replace('.*', '.'))`) rather than a full glob library, since only prefix wildcards are needed.

**canAccessFeature as a shared utility**
The `canAccessFeature(role, feature)` function lives in `@finanzas/shared` so both the server (for potential server-side menu filtering) and the client (for sidebar/route visibility) can use it. It maps feature names (route paths or logical feature names) to required roles. Features not in the map are accessible to all authenticated users. This avoids duplicating access control logic between frontend and backend.

**Context enrichment pattern**
The middleware modifies the `RpcContext` object in-place to add `userId`, `userName`, and `role` after successful JWT verification. This is the standard Express/Koa middleware pattern where earlier middleware enriches the context for later middleware and handlers. The `RpcContext` interface has these fields typed as `string | null` to accommodate both pre-auth (null) and post-auth (populated) states.

## Interfaces

```typescript
// packages/server/src/auth/auth.middleware.ts

import { RpcMiddleware, RpcContext } from '../rpc/engine';

/**
 * Methods that skip authentication entirely.
 */
export const PUBLIC_METHODS = [
  'auth.login',
  'auth.refreshToken',
  'system.listMethods',
  'system.health',
] as const;

/**
 * Methods restricted to admin role only.
 * Entries ending with '.*' match all methods in that namespace.
 */
export const ADMIN_ONLY_METHODS = [
  'users.create',
  'users.delete',
  'userGroups.*',
  'establishments.create',
  'establishments.delete',
  'consortium.create',
  'consortium.delete',
  'deliveryZones.create',
  'deliveryZones.delete',
  'businessKind.create',
  'businessKind.delete',
  'management.*',
  'dashboard.admin',
  'ai.analyze',
] as const;

/**
 * Creates the authentication/authorization middleware.
 * Must be registered via engine.use() before any handlers.
 */
export function createAuthMiddleware(deps: {
  verifyToken: (token: string) => JwtPayload;
  isTokenBlacklisted: (token: string) => Promise<boolean>;
}): RpcMiddleware;

/**
 * Checks if a method name matches any entry in the given access list.
 * Supports exact match and wildcard prefix match (e.g., 'management.*').
 */
export function matchesMethodPattern(method: string, patterns: readonly string[]): boolean;
```

```typescript
// packages/server/src/auth/token-blacklist.ts

export interface TokenBlacklist {
  /**
   * Add a token to the blacklist.
   * TTL is calculated from the token's exp claim.
   */
  add(token: string, expiresAt: number): Promise<void>;

  /**
   * Check if a token is blacklisted.
   */
  isBlacklisted(token: string): Promise<boolean>;
}

export function createTokenBlacklist(redis: RedisService): TokenBlacklist;
```

```typescript
// packages/shared/src/auth-access.ts

import { UserRole } from './types';

/**
 * Feature access map: feature name → minimum roles that can access it.
 * Features not in this map are accessible to all authenticated users.
 */
export const FEATURE_ACCESS: Record<string, UserRole[]>;

/**
 * Check if a role can access a specific feature.
 * Returns true if the feature is not in the access map (default: accessible).
 */
export function canAccessFeature(role: UserRole, feature: string): boolean;
```

```typescript
// packages/server/src/auth/logout.handler.ts

import { RpcHandler } from '../rpc/engine';

/**
 * auth.logout handler: adds the current JWT to the blacklist.
 * Extracts the token from context, decodes exp, stores in Redis.
 */
export const logoutHandler: RpcHandler;
```

## File Structure

| File | Action | Description |
|------|--------|-------------|
| `packages/server/src/auth/auth.middleware.ts` | create | RPC middleware: JWT verification, blacklist check, role-based authorization |
| `packages/server/src/auth/token-blacklist.ts` | create | Redis-backed JWT blacklist with SHA-256 hashing and TTL |
| `packages/server/src/auth/logout.handler.ts` | create | auth.logout RPC handler that blacklists the current token |
| `packages/server/src/auth/method-access.ts` | create | PUBLIC_METHODS and ADMIN_ONLY_METHODS constants, matchesMethodPattern helper |
| `packages/shared/src/auth-access.ts` | create | canAccessFeature function and FEATURE_ACCESS map for frontend menu visibility |
| `packages/shared/src/index.ts` | modify | Re-export canAccessFeature and FEATURE_ACCESS |
| `packages/server/src/auth/index.ts` | modify | Re-export middleware, blacklist, and logout handler |
| `packages/server/src/index.ts` | modify | Register auth middleware via engine.use(), register auth.logout handler |

## Discarded Alternatives

**Role-based method registration (per-handler decorators)**
An approach where each handler declares its required role at registration time (e.g., `engine.register('users.create', handler, { role: 'admin' })`) was considered. This was rejected because it fragments access control across dozens of handler files, making it difficult to audit the complete access matrix. A centralized `ADMIN_ONLY_METHODS` array provides a single place to review and modify all access rules.

**JWT ID (jti) claim for blacklist key**
Using a unique `jti` claim in each JWT as the blacklist key was considered. This was rejected because it would require generating and including a UUID in every token (increasing token size) and changing the token generation logic. SHA-256 hashing the raw token string is simpler, requires no changes to token generation, and produces a fixed-length key.

**Casbin or CASL for authorization**
Full-featured authorization libraries were evaluated for fine-grained access control (per-resource, per-field). These were rejected because the application has only three roles with simple method-level access control. The complexity of defining and maintaining Casbin policies or CASL abilities outweighs the benefit for this use case. If per-resource authorization is needed later (e.g., "restaurant users can only see their own orders"), it can be added as handler-level logic without a framework.

# Authentication — Middleware & Authorization — Implementation

## Status
`pending`

## Modified Files

| File | Status | Notes |
|------|--------|-------|
| `packages/server/src/auth/auth.middleware.ts` | pending | RPC middleware with JWT verification, blacklist check, role authorization |
| `packages/server/src/auth/token-blacklist.ts` | pending | Redis-backed blacklist using SHA-256 token hashing with TTL |
| `packages/server/src/auth/logout.handler.ts` | pending | auth.logout handler that blacklists current token |
| `packages/server/src/auth/method-access.ts` | pending | PUBLIC_METHODS, ADMIN_ONLY_METHODS constants, matchesMethodPattern |
| `packages/shared/src/auth-access.ts` | pending | canAccessFeature function and FEATURE_ACCESS map |
| `packages/shared/src/index.ts` | pending | Re-export auth-access module |
| `packages/server/src/auth/index.ts` | pending | Re-export middleware, blacklist, logout |
| `packages/server/src/index.ts` | pending | engine.use(authMiddleware), register auth.logout |

## Implementation Notes

### Step 1: Method access constants
Create `packages/server/src/auth/method-access.ts`:
```typescript
export const PUBLIC_METHODS = [
  'auth.login', 'auth.refreshToken', 'system.listMethods', 'system.health',
] as const;

export const ADMIN_ONLY_METHODS = [
  'users.create', 'users.delete', 'userGroups.*',
  'establishments.create', 'establishments.delete',
  'consortium.create', 'consortium.delete',
  'deliveryZones.create', 'deliveryZones.delete',
  'businessKind.create', 'businessKind.delete',
  'management.*', 'dashboard.admin', 'ai.analyze',
] as const;

export function matchesMethodPattern(method: string, patterns: readonly string[]): boolean {
  return patterns.some(pattern => {
    if (pattern.endsWith('.*')) {
      return method.startsWith(pattern.slice(0, -1)); // 'management.*' → 'management.'
    }
    return method === pattern;
  });
}
```

### Step 2: Token blacklist
Create `packages/server/src/auth/token-blacklist.ts`:
```typescript
import crypto from 'crypto';
import { RedisService } from '../services/redis';

const PREFIX = 'blacklist:jwt:';

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function createTokenBlacklist(redis: RedisService) {
  return {
    async add(token: string, expiresAt: number): Promise<void> {
      const ttl = Math.max(expiresAt - Math.floor(Date.now() / 1000), 1);
      await redis.cacheSet(PREFIX + hashToken(token), true, ttl);
    },
    async isBlacklisted(token: string): Promise<boolean> {
      const result = await redis.cacheGet(PREFIX + hashToken(token));
      return result !== null;
    },
  };
}
```

### Step 3: Auth middleware
Create `packages/server/src/auth/auth.middleware.ts`:
```typescript
// 1. Check if method is in PUBLIC_METHODS → call next() immediately
// 2. Extract token from ctx.token
// 3. If no token → throw RpcError.unauthorized('Authentication required')
// 4. Check blacklist → if blacklisted, throw RpcError.unauthorized('Token has been revoked')
// 5. Verify JWT via authService.verifyToken(token)
// 6. Populate ctx.userId, ctx.userName, ctx.role from JWT payload
// 7. Check if method is in ADMIN_ONLY_METHODS and ctx.role !== 'admin' → throw RpcError.forbidden()
// 8. Call next()
```

### Step 4: Logout handler
Create `packages/server/src/auth/logout.handler.ts`:
```typescript
// Extract token from ctx, decode to get exp claim
// Call tokenBlacklist.add(token, payload.exp)
// Return { success: true }
```

### Step 5: Shared canAccessFeature
Create `packages/shared/src/auth-access.ts`:
```typescript
import { UserRole } from './types';

export const FEATURE_ACCESS: Record<string, UserRole[]> = {
  '/users':            [UserRole.ADMIN],
  '/user-groups':      [UserRole.ADMIN],
  '/management':       [UserRole.ADMIN],
  '/ai-assistant':     [UserRole.ADMIN],
  '/dashboard':        [UserRole.ADMIN, UserRole.RESTAURANT, UserRole.DRIVER],
  '/orders':           [UserRole.ADMIN, UserRole.RESTAURANT, UserRole.DRIVER],
  '/invoices':         [UserRole.ADMIN, UserRole.RESTAURANT],
  '/payments':         [UserRole.ADMIN, UserRole.RESTAURANT],
  '/adjustments':      [UserRole.ADMIN, UserRole.RESTAURANT],
  '/establishments':   [UserRole.ADMIN, UserRole.RESTAURANT],
  '/consortium':       [UserRole.ADMIN],
  '/delivery-zones':   [UserRole.ADMIN],
  '/business-kind':    [UserRole.ADMIN],
  '/reports':          [UserRole.ADMIN, UserRole.RESTAURANT],
};

export function canAccessFeature(role: UserRole, feature: string): boolean {
  const allowed = FEATURE_ACCESS[feature];
  if (!allowed) return true; // not in map → accessible to all authenticated users
  return allowed.includes(role);
}
```

### Step 6: Register middleware
In `packages/server/src/index.ts`:
```typescript
const tokenBlacklist = createTokenBlacklist(redisService);
const authMiddleware = createAuthMiddleware({
  verifyToken: authService.verifyToken,
  isTokenBlacklisted: tokenBlacklist.isBlacklisted,
});
engine.use(authMiddleware);
engine.registerModule('auth', { /* ..., */ logout: logoutHandler });
```

## Changelog

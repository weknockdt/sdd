# Authentication — Login, Profile & Password — Implementation

## Status
`pending`

## Modified Files

| File | Status | Notes |
|------|--------|-------|
| `packages/server/src/auth/auth.service.ts` | pending | AuthService: login, getProfile, changePassword, verifyToken, generateToken |
| `packages/server/src/auth/auth.handlers.ts` | pending | RPC handlers: loginHandler, meHandler, changePasswordHandler |
| `packages/server/src/auth/role-mapper.ts` | pending | mapLegacyRole function with ADMIN_GROUP_NAMES lookup |
| `packages/server/src/auth/jwt.config.ts` | pending | getJwtConfig from env vars with validation |
| `packages/server/src/auth/index.ts` | pending | Barrel re-exports |
| `packages/server/src/index.ts` | pending | Register auth module with RPC engine |
| `packages/server/package.json` | pending | Add jsonwebtoken, bcryptjs, @types/* |
| `packages/shared/src/validation.ts` | pending | Add loginParamsSchema, changePasswordParamsSchema |

## Implementation Notes

### Step 1: Install dependencies
```bash
cd packages/server
npm install jsonwebtoken bcryptjs
npm install -D @types/jsonwebtoken @types/bcryptjs
```

### Step 2: JWT configuration
Create `packages/server/src/auth/jwt.config.ts`:
```typescript
export interface JwtConfig {
  secret: string;
  expiresIn: string;
}

export function getJwtConfig(): JwtConfig {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET environment variable is required');
  if (secret.length < 32) throw new Error('JWT_SECRET must be at least 32 characters');
  return {
    secret,
    expiresIn: process.env.JWT_EXPIRY || '24h',
  };
}
```

### Step 3: Role mapper
Create `packages/server/src/auth/role-mapper.ts`:
```typescript
import { UserRole } from '@finanzas/shared';

export const ADMIN_GROUP_NAMES = [
  'Administrator', 'Dispatcher', 'Business_Manager',
  'Manager', 'Supervisor', 'Support',
] as const;

export function mapLegacyRole(groupName: string): UserRole {
  if (ADMIN_GROUP_NAMES.includes(groupName as any)) return UserRole.ADMIN;
  if (groupName === 'Establishment') return UserRole.RESTAURANT;
  return UserRole.DRIVER;
}
```

### Step 4: Auth service
Create `packages/server/src/auth/auth.service.ts`:
- `login()`: Query user with `prisma.user.findUnique({ where: { name }, include: { person: true, group: true } })`. Check `disabledAt` is null. Convert password hash prefix `$2y$` to `$2a$`. Call `bcrypt.compare()`. Map role via `mapLegacyRole(user.group.name)`. Generate JWT. Return `{ token, user }`.
- `getProfile()`: Query user by ID with includes. Return profile object.
- `changePassword()`: Load user, verify current password with bcrypt, hash new password with `bcrypt.hash(newPassword, 10)`, update via `prisma.user.update()`.
- `verifyToken()`: Call `jwt.verify(token, config.secret)`. Cast and return payload. Catch errors and throw `RpcError.unauthorized`.
- `generateToken()`: Call `jwt.sign(payload, config.secret, { expiresIn: config.expiresIn })`.

### Step 5: RPC handlers
Create `packages/server/src/auth/auth.handlers.ts`:
```typescript
// loginHandler: validate params with loginParamsSchema, call authService.login()
// meHandler: extract JwtPayload from ctx, call authService.getProfile()
// changePasswordHandler: validate params, call authService.changePassword()
```

### Step 6: Validation schemas
Add to `packages/shared/src/validation.ts`:
```typescript
export const loginParamsSchema = z.object({
  username: z.string().min(1, 'Username is required'),
  password: z.string().min(1, 'Password is required'),
});

export const changePasswordParamsSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: passwordSchema, // reuse existing passwordSchema (8+ chars, uppercase, lowercase, digit)
});
```

### Step 7: Register with engine
In `packages/server/src/index.ts`:
```typescript
import { loginHandler, meHandler, changePasswordHandler } from './auth/auth.handlers';
engine.registerModule('auth', {
  login: loginHandler,
  me: meHandler,
  changePassword: changePasswordHandler,
});
```

### Step 8: Validate
- Run `npx tsc --noEmit` to confirm all types compile
- Test login with the seed admin user `s.admin` / `admin123`

## Changelog

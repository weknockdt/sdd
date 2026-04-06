# Authentication — SAML 2.0 SSO Integration — Implementation

## Status
`pending`

## Modified Files

| File | Status | Notes |
|------|--------|-------|
| `packages/server/src/auth/saml/saml.config.ts` | pending | SAML config from env, returns null if disabled |
| `packages/server/src/auth/saml/saml.strategy.ts` | pending | Passport-saml strategy, attribute extraction |
| `packages/server/src/auth/saml/saml.service.ts` | pending | User provisioning, group mapping, JWT generation |
| `packages/server/src/auth/saml/saml.routes.ts` | pending | Express routes: /auth/saml/login, /auth/saml/callback |
| `packages/server/src/auth/saml/index.ts` | pending | Barrel exports, conditional init |
| `packages/server/src/auth/saml.handler.ts` | pending | auth.samlStatus RPC handler |
| `packages/server/src/index.ts` | pending | Conditionally mount SAML routes, register samlStatus |
| `packages/server/package.json` | pending | Add passport, @node-saml/passport-saml |
| `.env.example` | pending | Add SAML env vars |

## Implementation Notes

### Step 1: Install dependencies
```bash
cd packages/server
npm install passport @node-saml/passport-saml
npm install -D @types/passport
```

### Step 2: SAML configuration
Create `packages/server/src/auth/saml/saml.config.ts`:
```typescript
import fs from 'fs';

export function getSamlConfig(): SamlConfig | null {
  const entryPoint = process.env.SAML_ENTRY_POINT;
  if (!entryPoint) return null;

  let cert = process.env.SAML_CERT || '';
  // If cert is a file path, read the file
  if (cert && !cert.includes('BEGIN CERTIFICATE') && fs.existsSync(cert)) {
    cert = fs.readFileSync(cert, 'utf-8');
  }

  return {
    entryPoint,
    issuer: process.env.SAML_ISSUER || 'weknock-finanzas',
    cert,
    callbackUrl: process.env.SAML_CALLBACK_URL || 'http://localhost:3001/auth/saml/callback',
    frontendUrl: process.env.SAML_FRONTEND_URL || 'http://localhost:5173',
  };
}
```

### Step 3: SAML strategy
Create `packages/server/src/auth/saml/saml.strategy.ts`:
- Configure passport-saml Strategy with config options
- Verify callback extracts profile attributes
- `extractSamlAttributes()` maps common SAML attribute names:
  - email: `nameID`, `email`, `http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress`
  - firstName: `firstName`, `givenName`, `http://schemas.xmlsoap.org/ws/2005/05/identity/claims/givenname`
  - lastName: `lastName`, `surname`, `http://schemas.xmlsoap.org/ws/2005/05/identity/claims/surname`
  - groups: `groups`, `memberOf`, `http://schemas.xmlsoap.org/claims/Group` (always normalized to string array)

### Step 4: SAML service
Create `packages/server/src/auth/saml/saml.service.ts`:
```typescript
// mapSamlGroupToRole(groups):
//   groups.some(g => /admin|administrator/i.test(g)) → UserRole.ADMIN
//   groups.some(g => /restaurant|establishment/i.test(g)) → UserRole.RESTAURANT
//   else → UserRole.DRIVER

// processUser(attributes):
// 1. Find existing person by email: prisma.person.findFirst({ where: { email } })
// 2. If person exists, find their user: prisma.user.findFirst({ where: { personId: person.id } })
// 3. If user exists → update updatedAt, generate JWT, return LoginResult
// 4. If no person/user → auto-provision:
//    a. Determine role from mapSamlGroupToRole(attributes.groups)
//    b. Find or create user group for the role
//    c. Create person: { firstName, lastName, email }
//    d. Create user: { name: email, password: bcrypt(crypto.randomBytes(32).toString('base64')), personId, groupId }
//    e. Generate JWT, return LoginResult
```

### Step 5: SAML routes
Create `packages/server/src/auth/saml/saml.routes.ts`:
```typescript
// GET /auth/saml/login → passport.authenticate('saml')
// POST /auth/saml/callback → passport.authenticate('saml', { session: false })
//   On success: redirect to `${frontendUrl}/#/auth/callback?token=${jwt}`
//   On failure: redirect to `${frontendUrl}/#/login?error=saml_auth_failed`
```

### Step 6: RPC handler for samlStatus
Create `packages/server/src/auth/saml.handler.ts`:
```typescript
export const samlStatusHandler: RpcHandler = async () => {
  const config = getSamlConfig();
  return {
    enabled: config !== null,
    entryPoint: config?.entryPoint ?? null,
  };
};
```

### Step 7: Mount conditionally
In `packages/server/src/index.ts`:
```typescript
const samlConfig = getSamlConfig();
if (samlConfig) {
  const samlRouter = createSamlRouter(samlService, samlConfig);
  app.use(samlRouter);
}
engine.registerModule('auth', { /* ..., */ samlStatus: samlStatusHandler });
```

## Changelog

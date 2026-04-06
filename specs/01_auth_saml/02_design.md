# Authentication — SAML 2.0 SSO Integration — Design

## Technical Decisions

**passport-saml with conditional initialization**
The `@node-saml/passport-saml` library is only initialized if the `SAML_ENTRY_POINT` environment variable is set. This conditional setup ensures that SAML is fully optional — development environments and deployments without SSO requirements incur zero overhead. When SAML is not configured, the routes are never mounted, and `auth.samlStatus` returns `{ enabled: false }`. Passport.js is used specifically for SAML because its strategy pattern handles the complex SAML request/response lifecycle (AuthnRequest generation, assertion parsing, signature verification) that would be prohibitively complex to implement manually.

**Express routes instead of JSON-RPC for SAML endpoints**
SAML authentication uses HTTP redirects and form POSTs, which are fundamentally incompatible with JSON-RPC's request/response model. The IdP redirects the browser to `GET /auth/saml/login`, and the callback `POST /auth/saml/callback` receives a URL-encoded form body (not JSON). These are implemented as standard Express routes mounted directly on the app, separate from the RPC transport. Only the `auth.samlStatus` check method is registered as an RPC method since it follows the standard request/response pattern.

**Frontend redirect with token fragment**
After successful SAML callback, the server redirects to the frontend URL with the JWT as a URL hash fragment (`/#/auth/callback?token=<jwt>`). Using a hash fragment instead of a query parameter ensures the token is not sent to the server on subsequent requests and is not logged by proxies or web servers. The frontend's auth callback route extracts the token from the fragment, stores it, and redirects to the dashboard.

**SAML group mapping separate from legacy role mapping**
SAML groups come from the IdP and follow different naming conventions than the legacy `sys_user_group` names. The SAML group mapper uses case-insensitive substring matching: if any group contains "admin" or "administrator", the role is admin; if any group contains "restaurant" or "establishment", the role is restaurant; otherwise, the role is driver. This is a separate function from `mapLegacyRole()` to keep the two mapping strategies independent and avoid coupling IdP configuration to legacy database conventions.

**Auto-provisioning with random password**
Auto-provisioned SAML users receive a cryptographically random password (32 bytes from `crypto.randomBytes`, base64-encoded, then bcrypt-hashed). This password is never communicated to the user — they always authenticate via SAML. The random password ensures the `sys_user.password` column is never null or empty (which could be a security risk if password-based login is attempted), while being effectively unguessable.

## Interfaces

```typescript
// packages/server/src/auth/saml/saml.config.ts

export interface SamlConfig {
  entryPoint: string;      // IdP SSO URL
  issuer: string;          // SP entity ID
  cert: string;            // IdP certificate (PEM)
  callbackUrl: string;     // SP ACS URL
  frontendUrl: string;     // Frontend redirect base URL
}

/**
 * Loads SAML configuration from environment variables.
 * Returns null if SAML_ENTRY_POINT is not set (SAML disabled).
 */
export function getSamlConfig(): SamlConfig | null;
```

```typescript
// packages/server/src/auth/saml/saml.strategy.ts

import { Strategy as SamlStrategy } from '@node-saml/passport-saml';

export interface SamlUserAttributes {
  email: string;
  firstName: string;
  lastName: string;
  groups: string[];
}

/**
 * Creates a passport-saml strategy with the given configuration.
 * The verify callback extracts user attributes from the SAML assertion.
 */
export function createSamlStrategy(config: SamlConfig): SamlStrategy;

/**
 * Extracts user attributes from the raw SAML profile.
 * Maps common attribute names across IdPs (nameID, email,
 * http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress, etc.)
 */
export function extractSamlAttributes(profile: Record<string, unknown>): SamlUserAttributes;
```

```typescript
// packages/server/src/auth/saml/saml.service.ts

import { UserRole } from '@finanzas/shared';
import { JwtPayload, LoginResult } from '../auth.service';

export interface SamlService {
  /**
   * Process a SAML authenticated user.
   * Finds or creates the user, maps roles, generates JWT.
   */
  processUser(attributes: SamlUserAttributes): Promise<LoginResult>;

  /**
   * Map SAML group names to an application role.
   * Case-insensitive substring matching.
   */
  mapSamlGroupToRole(groups: string[]): UserRole;

  /**
   * Check if SAML is configured and return status.
   */
  getStatus(): { enabled: boolean; entryPoint: string | null };
}
```

```typescript
// packages/server/src/auth/saml/saml.routes.ts

import { Router } from 'express';

/**
 * Creates Express router with SAML routes.
 * GET  /auth/saml/login    → Redirect to IdP
 * POST /auth/saml/callback → Process SAML response, redirect to frontend with token
 */
export function createSamlRouter(samlService: SamlService, config: SamlConfig): Router;
```

## File Structure

| File | Action | Description |
|------|--------|-------------|
| `packages/server/src/auth/saml/saml.config.ts` | create | SAML configuration loader from environment variables |
| `packages/server/src/auth/saml/saml.strategy.ts` | create | Passport-saml strategy creation and attribute extraction |
| `packages/server/src/auth/saml/saml.service.ts` | create | User lookup/provisioning, SAML group mapping, JWT generation |
| `packages/server/src/auth/saml/saml.routes.ts` | create | Express routes for /auth/saml/login and /auth/saml/callback |
| `packages/server/src/auth/saml/index.ts` | create | Barrel re-exports and conditional initialization |
| `packages/server/src/auth/saml.handler.ts` | create | RPC handler for auth.samlStatus method |
| `packages/server/src/index.ts` | modify | Conditionally mount SAML routes if config is present, register auth.samlStatus |
| `packages/server/package.json` | modify | Add `@node-saml/passport-saml`, `passport` dependencies |
| `.env.example` | modify | Add SAML_ENTRY_POINT, SAML_ISSUER, SAML_CERT, SAML_CALLBACK_URL, SAML_FRONTEND_URL |

## Discarded Alternatives

**OpenID Connect (OIDC) instead of SAML**
OIDC is simpler and more modern than SAML, with better JWT integration. It was rejected because the client's enterprise IdP (corporate Active Directory via ADFS) primarily supports SAML 2.0. OIDC support via Azure AD is available but would require additional Azure configuration that the client's IT team has not approved. SAML provides the broadest compatibility with enterprise IdPs.

**Custom SAML implementation without Passport.js**
Using the `xml2js` and `xml-crypto` libraries directly to parse and validate SAML assertions was considered. This was rejected because SAML 2.0 has numerous edge cases (deflated responses, multiple assertion types, signing vs. encryption, relay state management) that `passport-saml` handles correctly after years of production use. The security risk of a custom implementation outweighs any simplicity gains.

**Token in cookie instead of URL fragment**
Setting the JWT as an HttpOnly cookie after SAML callback was considered. This was rejected because the JWT needs to be accessible to the JavaScript client for API calls (stored in Zustand state and sent as Authorization header), and the application uses the same JWT for both HTTP and WebSocket authentication. URL fragment delivery allows the client to capture and store the token in its auth store.

**Just-in-time provisioning disabled by default**
Requiring admin approval before SAML-authenticated users can access the system was considered. This was rejected because it creates a poor onboarding experience and defeats the purpose of SSO (seamless access). Auto-provisioning with a default role (driver) is safe because driver-level access is read-mostly, and admins can adjust roles after provisioning.

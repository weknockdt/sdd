# Authentication — SAML 2.0 SSO Integration

## Status
- [ ] Requirement (this document)
- [ ] Design
- [ ] Implementation
- [ ] Tests

## Description

The SAML 2.0 SSO module enables enterprise single sign-on for WeKnock Finances v2. Organizations that use an Identity Provider (IdP) such as Okta, Azure AD, or OneLogin can authenticate their users without requiring separate WeKnock credentials. The system acts as a SAML Service Provider (SP): it redirects users to the IdP for authentication, receives a signed SAML assertion on callback, extracts user attributes, and either matches the user to an existing `sys_user` record or auto-provisions a new person and user with a role mapped from the IdP's SAML group attributes. After successful SAML authentication, the system issues the same JWT used by the standard login flow.

## Acceptance Criteria

- [ ] SAML is configured via environment variables: `SAML_ENTRY_POINT`, `SAML_ISSUER`, `SAML_CERT` (IdP public certificate)
- [ ] `GET /auth/saml/login` redirects the user to the configured IdP entry point with a valid SAML AuthnRequest
- [ ] `POST /auth/saml/callback` receives the SAML response from the IdP, validates the assertion signature against `SAML_CERT`, and extracts user attributes (email, firstName, lastName, groups)
- [ ] If the SAML user's email matches an existing `sys_user` (via `sys_person.email`), the system updates the last login timestamp and issues a JWT
- [ ] If the SAML user does not exist, the system auto-provisions: creates a `sys_person` record (firstName, lastName, email from SAML attributes) and a `sys_user` record (username = email, random password, group mapped from SAML groups)
- [ ] SAML group-to-role mapping: groups containing "admin" or "administrator" → admin user group, groups containing "restaurant" or "establishment" → restaurant user group, all others → driver user group
- [ ] After successful SAML callback, the user is redirected to the frontend with the JWT as a URL fragment (e.g., `/#/auth/callback?token=<jwt>`)
- [ ] RPC method `auth.samlStatus` returns `{ enabled: boolean, entryPoint: string | null }` indicating whether SAML is configured
- [ ] SAML is entirely optional: if `SAML_ENTRY_POINT` is not set, the SAML routes are not mounted and `auth.samlStatus` returns `{ enabled: false }`
- [ ] SAML assertion validation failures return a redirect to the frontend login page with an error parameter

## Constraints

- `passport-saml` (via `@node-saml/passport-saml`) is the required library for SAML handling
- The SAML callback URL must be configurable via `SAML_CALLBACK_URL` env var (defaults to `http://localhost:3001/auth/saml/callback`)
- Auto-provisioned users receive a cryptographically random 32-character password (they authenticate via SAML, never via password)
- The SAML certificate (`SAML_CERT`) can be provided as a file path or inline PEM string
- SAML routes are standard Express routes (not JSON-RPC), mounted on the Express app alongside the RPC transport
- The frontend redirect URL after SAML callback is configurable via `SAML_FRONTEND_URL` env var (defaults to `http://localhost:5173`)

## Dependencies

- `specs/01_auth_login/` — Provides `AuthService.generateToken()` for JWT issuance after SAML authentication, and `mapLegacyRole()` is not used (SAML has its own group mapping)
- `specs/00_database/` — Prisma schema provides `User`, `Person`, and `UserGroup` models for user lookup and auto-provisioning

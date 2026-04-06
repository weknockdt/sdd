# Authentication — SAML 2.0 SSO Integration — Tests

## Test Cases

### Case 1: SAML disabled when env var not set
- **Input:** Call `getSamlConfig()` with `SAML_ENTRY_POINT` unset
- **Expected:** Returns `null`
- **Type:** unit

### Case 2: SAML enabled when env vars are set
- **Input:** Set `SAML_ENTRY_POINT="https://idp.example.com/sso"`, `SAML_ISSUER="weknock"`, `SAML_CERT="<cert>"`, call `getSamlConfig()`
- **Expected:** Returns `SamlConfig` object with all fields populated
- **Type:** unit

### Case 3: SAML cert loaded from file path
- **Input:** Set `SAML_CERT="/path/to/cert.pem"` where file contains a PEM certificate, call `getSamlConfig()`
- **Expected:** Returns config with `cert` containing the PEM file contents (not the file path)
- **Type:** unit

### Case 4: auth.samlStatus returns disabled when not configured
- **Input:** Call `auth.samlStatus` with no SAML env vars set
- **Expected:** Returns `{ enabled: false, entryPoint: null }`
- **Type:** integration

### Case 5: auth.samlStatus returns enabled when configured
- **Input:** Call `auth.samlStatus` with SAML env vars set
- **Expected:** Returns `{ enabled: true, entryPoint: "https://idp.example.com/sso" }`
- **Type:** integration

### Case 6: GET /auth/saml/login redirects to IdP
- **Input:** HTTP GET to `/auth/saml/login` with SAML configured
- **Expected:** Response is a 302 redirect to the IdP entry point URL with a valid SAMLRequest parameter
- **Type:** integration

### Case 7: SAML routes not mounted when disabled
- **Input:** HTTP GET to `/auth/saml/login` with SAML not configured
- **Expected:** Response is 404 (route does not exist)
- **Type:** integration

### Case 8: SAML group mapping — admin groups
- **Input:** `mapSamlGroupToRole(["WeKnock Administrators", "Users"])`
- **Expected:** Returns `UserRole.ADMIN` (matches "administrator" substring case-insensitively)
- **Type:** unit

### Case 9: SAML group mapping — restaurant group
- **Input:** `mapSamlGroupToRole(["Restaurant Managers", "Users"])`
- **Expected:** Returns `UserRole.RESTAURANT`
- **Type:** unit

### Case 10: SAML group mapping — establishment group
- **Input:** `mapSamlGroupToRole(["Establishment Owners"])`
- **Expected:** Returns `UserRole.RESTAURANT` (matches "establishment")
- **Type:** unit

### Case 11: SAML group mapping — default to driver
- **Input:** `mapSamlGroupToRole(["Delivery Staff", "Contractors"])`
- **Expected:** Returns `UserRole.DRIVER`
- **Type:** unit

### Case 12: SAML group mapping — empty groups default to driver
- **Input:** `mapSamlGroupToRole([])`
- **Expected:** Returns `UserRole.DRIVER`
- **Type:** unit

### Case 13: Existing user login via SAML
- **Input:** Create a user with email "john@example.com", then process a SAML assertion with email "john@example.com"
- **Expected:** No new user or person created. Returns a JWT with the existing user's credentials. User's `updatedAt` is updated.
- **Type:** integration

### Case 14: Auto-provisioning new user via SAML
- **Input:** Process a SAML assertion with email "newuser@example.com", firstName "Jane", lastName "Doe", groups ["Delivery Staff"]
- **Expected:** A new `sys_person` is created with firstName "Jane", lastName "Doe", email "newuser@example.com". A new `sys_user` is created with name "newuser@example.com" and a bcrypt-hashed random password. Returns a JWT with role "driver".
- **Type:** integration

### Case 15: Auto-provisioned user has correct group assignment
- **Input:** Process SAML with groups ["WeKnock Admin Team"], email "admin@corp.com"
- **Expected:** New user is assigned to a user group with role "admin". JWT contains role "admin".
- **Type:** integration

### Case 16: SAML callback redirects to frontend with token
- **Input:** Simulate a successful SAML callback POST with a valid SAML response
- **Expected:** Response is a 302 redirect to `http://localhost:5173/#/auth/callback?token=<valid-jwt>`
- **Type:** integration

### Case 17: SAML callback failure redirects with error
- **Input:** POST to `/auth/saml/callback` with an invalid/unsigned SAML response
- **Expected:** Response is a 302 redirect to `http://localhost:5173/#/login?error=saml_auth_failed`
- **Type:** integration

### Case 18: Attribute extraction — standard attribute names
- **Input:** SAML profile with `{ email: "user@example.com", firstName: "John", lastName: "Smith", groups: ["Admin"] }`
- **Expected:** `extractSamlAttributes()` returns `{ email: "user@example.com", firstName: "John", lastName: "Smith", groups: ["Admin"] }`
- **Type:** unit

### Case 19: Attribute extraction — schema-based attribute names
- **Input:** SAML profile with `{ "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress": "user@example.com", "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/givenname": "John" }`
- **Expected:** `extractSamlAttributes()` returns `{ email: "user@example.com", firstName: "John", ... }`
- **Type:** unit

### Case 20: Attribute extraction — groups as comma-separated string
- **Input:** SAML profile with `{ groups: "Admin,Users,Managers" }` (string instead of array)
- **Expected:** `extractSamlAttributes()` returns `{ groups: ["Admin", "Users", "Managers"] }`
- **Type:** unit

### Case 21: Auto-provisioned user password is not blank
- **Input:** Auto-provision a user, then read the `sys_user.password` from database
- **Expected:** Password field is a valid bcrypt hash (starts with `$2b$10$`) and is 60 characters long
- **Type:** integration

## Edge Cases

- SAML response replay attack: passport-saml validates the `InResponseTo` field and timestamp to prevent replays
- SAML assertion with missing email: should reject with error redirect, email is required for user lookup/provisioning
- SAML assertion with email matching a disabled user: should reject authentication (disabled users cannot login via any method)
- Multiple users with the same email in `sys_person`: should match the first active user found
- IdP certificate rotation: requires updating `SAML_CERT` env var and restarting the server
- Very long SAML group names: substring matching should work regardless of group name length
- Concurrent SAML auto-provisioning for the same email: Prisma unique constraint on `sys_user.name` prevents duplicate user creation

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

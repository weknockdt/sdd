# Authentication — Frontend UI

## Status
- [ ] Requirement (this document)
- [ ] Design
- [ ] Implementation
- [ ] Tests

## Description

The authentication UI provides the frontend components for the WeKnock Finances v2 login experience. Users see a branded login page with username and password fields, an optional "Sign in with SSO" button when SAML is configured, and clear error messages for failed login attempts. After successful authentication, the JWT token is stored in localStorage and the Zustand auth store maintains the user's session state across the application. A protected route guard prevents unauthenticated users from accessing any application page. The header displays the logged-in user's name and role badge with a logout button, and an authenticated user can change their password through a dialog accessible from the header.

## Acceptance Criteria

- [ ] LoginPage renders a centered card with WeKnock logo, username field, password field, and "Sign In" button
- [ ] LoginPage displays a "Sign in with SSO" button only when `auth.samlStatus` returns `{ enabled: true }`
- [ ] LoginPage shows inline error messages for failed login attempts (wrong credentials, server error)
- [ ] LoginPage disables the submit button and shows a loading spinner during the login request
- [ ] Zustand auth store exposes: `user`, `token`, `isAuthenticated`, `isLoading`, `login()`, `logout()`, `loadUser()`
- [ ] Successful login stores the JWT in localStorage under the key `finanzas_token` and sets the user in the auth store
- [ ] `logout()` clears the token from localStorage, resets the auth store, calls `auth.logout` RPC to blacklist the token, and redirects to `/login`
- [ ] Protected route guard redirects unauthenticated users to `/login` and authenticated users can access protected routes
- [ ] On application mount, the auth store checks for an existing token in localStorage, validates it via `auth.me`, and restores the session
- [ ] If `auth.me` returns unauthorized (expired/invalid token), the store clears the token and redirects to `/login`
- [ ] Header component displays the current user's full name, a role badge (color-coded: admin=red, restaurant=blue, driver=green), and a logout button
- [ ] Sidebar navigation filters items based on `canAccessFeature(role, feature)` — users only see menu items they can access
- [ ] Change password dialog: opens from header menu, has current password/new password/confirm password fields, validates that new passwords match and meet strength requirements, calls `auth.changePassword` RPC
- [ ] SAML callback route (`/auth/callback`) extracts the token from URL parameters, stores it, loads the user profile, and redirects to the dashboard

## Constraints

- Token storage key is exactly `finanzas_token` in localStorage
- The auth store must be initialized before any protected route renders (loading state while checking token)
- All RPC calls from the frontend include the token in the JSON-RPC request metadata or Authorization header
- The login form must be accessible (keyboard navigation, ARIA labels, focus management on error)
- The change password form enforces the same validation rules as the backend: min 8 characters, at least one uppercase, one lowercase, one digit
- The SSO button redirects to `/auth/saml/login` (server-side route, not a client route)

## Dependencies

- `specs/01_auth_login/` — Backend RPC methods `auth.login`, `auth.me`, `auth.changePassword` that the UI calls
- `specs/00_ui_shell/` — `AppLayout`, `Header`, `Sidebar` components that the auth UI integrates with; `UiState` store pattern
- `specs/01_auth_middleware/` — `canAccessFeature` function used for sidebar filtering and route guards

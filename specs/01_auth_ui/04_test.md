# Authentication — Frontend UI — Tests

## Test Cases

### Case 1: LoginPage renders all required elements
- **Input:** Navigate to `/login` (unauthenticated)
- **Expected:** Page displays WeKnock logo, username input, password input, and "Sign In" button. All inputs have proper ARIA labels.
- **Type:** e2e

### Case 2: Successful login redirects to dashboard
- **Input:** Enter valid username "s.admin" and password "admin123", click "Sign In"
- **Expected:** Loading spinner appears on button. After successful response, user is redirected to `/dashboard`. Auth store has `isAuthenticated: true` and `user` populated.
- **Type:** e2e

### Case 3: Failed login shows error message
- **Input:** Enter username "s.admin" and password "wrongpass", click "Sign In"
- **Expected:** Error message "Invalid username or password" appears below the form. User remains on `/login`. Form fields are not cleared.
- **Type:** e2e

### Case 4: Login button disabled during loading
- **Input:** Click "Sign In" while the login request is in progress
- **Expected:** Button shows a spinner icon, is disabled, and cannot be clicked again until the request completes.
- **Type:** e2e

### Case 5: SSO button shown when SAML is configured
- **Input:** Navigate to `/login` when `auth.samlStatus` returns `{ enabled: true }`
- **Expected:** A divider with "or" text appears, followed by a "Sign in with SSO" button
- **Type:** e2e

### Case 6: SSO button hidden when SAML is not configured
- **Input:** Navigate to `/login` when `auth.samlStatus` returns `{ enabled: false }`
- **Expected:** No SSO button or divider is rendered
- **Type:** e2e

### Case 7: SSO button redirects to SAML login
- **Input:** Click "Sign in with SSO" button
- **Expected:** Browser navigates to `/auth/saml/login` (full page navigation, not client-side routing)
- **Type:** e2e

### Case 8: Token stored in localStorage on login
- **Input:** Successfully log in with valid credentials
- **Expected:** `localStorage.getItem('finanzas_token')` returns the JWT string
- **Type:** unit

### Case 9: Token cleared from localStorage on logout
- **Input:** Log in, then call `authStore.logout()`
- **Expected:** `localStorage.getItem('finanzas_token')` returns `null`. User is redirected to `/login`.
- **Type:** unit

### Case 10: Auth store loadUser restores session from localStorage
- **Input:** Set a valid token in localStorage, then call `authStore.loadUser()`
- **Expected:** Store calls `auth.me`, populates `user`, sets `isAuthenticated: true`, sets `isLoading: false`
- **Type:** unit

### Case 11: Auth store loadUser clears expired token
- **Input:** Set an expired/invalid token in localStorage, then call `authStore.loadUser()`
- **Expected:** `auth.me` fails, store clears the token from localStorage, sets `isAuthenticated: false`, `isLoading: false`
- **Type:** unit

### Case 12: ProtectedRoute redirects to login when unauthenticated
- **Input:** Navigate to `/dashboard` without being logged in (no token in localStorage)
- **Expected:** User is redirected to `/login`
- **Type:** e2e

### Case 13: ProtectedRoute shows spinner while loading
- **Input:** Navigate to `/dashboard` with a token in localStorage (auth.me request pending)
- **Expected:** Full-screen spinner is displayed until `loadUser()` completes
- **Type:** e2e

### Case 14: ProtectedRoute allows access when authenticated
- **Input:** Log in successfully, then navigate to `/dashboard`
- **Expected:** Dashboard page renders inside AppLayout
- **Type:** e2e

### Case 15: Header displays user name and role badge
- **Input:** Log in as admin user "System Administrator"
- **Expected:** Header shows "System Administrator" text and a red "admin" badge
- **Type:** e2e

### Case 16: Role badge color — restaurant
- **Input:** Log in as a user with role "restaurant"
- **Expected:** Role badge has blue background color
- **Type:** e2e

### Case 17: Role badge color — driver
- **Input:** Log in as a user with role "driver"
- **Expected:** Role badge has green background color
- **Type:** e2e

### Case 18: Logout button clears state and redirects
- **Input:** Click the logout button in the header
- **Expected:** `auth.logout` RPC is called (best-effort), token is cleared from localStorage, auth store is reset, user is redirected to `/login`
- **Type:** e2e

### Case 19: Sidebar filters items by role — admin sees all
- **Input:** Log in as admin user
- **Expected:** Sidebar shows all nav items including Users, User Groups, Management, AI Assistant
- **Type:** e2e

### Case 20: Sidebar filters items by role — restaurant sees subset
- **Input:** Log in as restaurant user
- **Expected:** Sidebar shows Dashboard, Orders, Invoices, Payments, Adjustments, Establishments, Reports. Does not show Users, User Groups, Management, AI Assistant, Consortium, Delivery Zones, Business Kind.
- **Type:** e2e

### Case 21: Sidebar filters items by role — driver sees minimal
- **Input:** Log in as driver user
- **Expected:** Sidebar shows Dashboard and Orders. Does not show Invoices, Payments, Users, Management, etc.
- **Type:** e2e

### Case 22: Change password dialog opens from header
- **Input:** Click user dropdown in header, click "Change Password"
- **Expected:** Modal dialog appears with current password, new password, and confirm password fields
- **Type:** e2e

### Case 23: Change password — validation prevents weak password
- **Input:** Enter current password, enter new password "weak" (no uppercase, no digit, < 8 chars), click submit
- **Expected:** Validation error messages appear: "Password must be at least 8 characters", "must contain at least one uppercase letter", "must contain at least one number". Form is not submitted.
- **Type:** e2e

### Case 24: Change password — passwords must match
- **Input:** Enter new password "StrongPass1" and confirm password "StrongPass2"
- **Expected:** Validation error "Passwords do not match" is displayed
- **Type:** e2e

### Case 25: Change password — successful change
- **Input:** Enter correct current password, valid new password matching confirmation, click submit
- **Expected:** `auth.changePassword` RPC is called. On success, dialog closes. Success toast/notification appears.
- **Type:** e2e

### Case 26: Change password — wrong current password
- **Input:** Enter incorrect current password, valid new password, click submit
- **Expected:** Error message "Current password is incorrect" displayed in dialog. Dialog remains open.
- **Type:** e2e

### Case 27: SAML callback page stores token and redirects
- **Input:** Navigate to `/auth/callback` with URL hash `#/auth/callback?token=<valid-jwt>`
- **Expected:** Token is stored in localStorage. `auth.me` is called to load user profile. User is redirected to `/dashboard`.
- **Type:** e2e

### Case 28: SAML callback page handles missing token
- **Input:** Navigate to `/auth/callback` with no token parameter
- **Expected:** User is redirected to `/login`
- **Type:** e2e

### Case 29: RPC client auto-redirects on 401
- **Input:** Make any RPC call that returns error code -32001 (unauthorized)
- **Expected:** Token is cleared from localStorage. User is redirected to `/login`.
- **Type:** unit

### Case 30: Already authenticated user visiting /login redirects to dashboard
- **Input:** Navigate to `/login` while already authenticated
- **Expected:** User is redirected to `/dashboard`
- **Type:** e2e

## Edge Cases

- Token in localStorage but network offline: loadUser fails, should show error state not infinite spinner
- Multiple browser tabs: logout in one tab should ideally clear the other (not required in v1, but localStorage events could enable this)
- Very long user names: header should truncate with ellipsis, not break layout
- SAML callback with error parameter: `/auth/callback?error=saml_auth_failed` should redirect to login with error message
- Rapid login button clicks: debounce or disable prevents duplicate auth.login calls
- Browser back button after logout: should not show cached authenticated pages (no-cache headers or route guard re-check)
- localStorage disabled/unavailable (private browsing in some browsers): should fall back gracefully with an error message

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
| 22 | pending | |
| 23 | pending | |
| 24 | pending | |
| 25 | pending | |
| 26 | pending | |
| 27 | pending | |
| 28 | pending | |
| 29 | pending | |
| 30 | pending | |

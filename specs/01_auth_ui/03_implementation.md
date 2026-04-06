# Authentication — Frontend UI — Implementation

## Status
`pending`

## Modified Files

| File | Status | Notes |
|------|--------|-------|
| `packages/client/src/stores/auth-store.ts` | pending | Zustand store: user, token, login, logout, loadUser |
| `packages/client/src/lib/token.ts` | pending | localStorage helpers for finanzas_token |
| `packages/client/src/lib/rpc-client.ts` | pending | JSON-RPC fetch wrapper with auto-auth and 401 redirect |
| `packages/client/src/components/auth/ProtectedRoute.tsx` | pending | Auth guard wrapper component |
| `packages/client/src/components/auth/ChangePasswordDialog.tsx` | pending | Change password modal dialog |
| `packages/client/src/pages/LoginPage.tsx` | pending | Full login page with form, SSO, branding |
| `packages/client/src/pages/AuthCallbackPage.tsx` | pending | SAML callback token handler |
| `packages/client/src/components/layout/Header.tsx` | pending | Add user info, role badge, logout, change password |
| `packages/client/src/components/layout/Sidebar.tsx` | pending | Filter nav items by canAccessFeature |
| `packages/client/src/components/layout/navigation.ts` | pending | Add roles field to NavItem |
| `packages/client/src/App.tsx` | pending | Add ProtectedRoute wrapper, login/callback routes |

## Implementation Notes

### Step 1: Token utilities
Create `packages/client/src/lib/token.ts`:
```typescript
const TOKEN_KEY = 'finanzas_token';

export const getStoredToken = (): string | null => localStorage.getItem(TOKEN_KEY);
export const setStoredToken = (token: string): void => localStorage.setItem(TOKEN_KEY, token);
export const clearStoredToken = (): void => localStorage.removeItem(TOKEN_KEY);
```

### Step 2: RPC client
Create `packages/client/src/lib/rpc-client.ts`:
```typescript
import { getStoredToken, clearStoredToken } from './token';

let requestId = 0;

export async function rpcCall<T>(options: { method: string; params?: Record<string, unknown> }): Promise<T> {
  const token = getStoredToken();
  const response = await fetch('/rpc', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({
      jsonrpc: '2.0',
      method: options.method,
      params: options.params ?? {},
      id: ++requestId,
    }),
  });

  const json = await response.json();

  if (json.error) {
    if (json.error.code === -32001) {
      // Unauthorized — clear token and redirect
      clearStoredToken();
      window.location.href = '/login';
    }
    throw new Error(json.error.message);
  }

  return json.result as T;
}
```

### Step 3: Auth store
Create `packages/client/src/stores/auth-store.ts`:
```typescript
// login(username, password):
//   set({ isLoading: true })
//   result = await rpcCall({ method: 'auth.login', params: { username, password } })
//   setStoredToken(result.token)
//   set({ user: result.user, token: result.token, isAuthenticated: true, isLoading: false })

// logout():
//   try { await rpcCall({ method: 'auth.logout' }) } catch { /* ignore */ }
//   clearStoredToken()
//   set({ user: null, token: null, isAuthenticated: false })
//   window.location.href = '/login'

// loadUser():
//   token = getStoredToken()
//   if (!token) { set({ isLoading: false }); return }
//   try {
//     user = await rpcCall({ method: 'auth.me' })
//     set({ user, token, isAuthenticated: true, isLoading: false })
//   } catch {
//     clearStoredToken()
//     set({ isLoading: false })
//   }
```

### Step 4: ProtectedRoute component
Create `packages/client/src/components/auth/ProtectedRoute.tsx`:
```typescript
// Uses useAuthStore() to check isLoading and isAuthenticated
// useEffect → loadUser() on mount
// if isLoading → return full-screen spinner with WeKnock logo
// if !isAuthenticated → return <Navigate to="/login" />
// else → return <Outlet />
```

### Step 5: LoginPage
Modify `packages/client/src/pages/LoginPage.tsx`:
- Centered card layout with `max-w-md mx-auto mt-20`
- WeKnock logo at top
- Username input: `type="text"`, ARIA label, auto-focus
- Password input: `type="password"`, ARIA label
- "Sign In" button: calls `authStore.login()`, disabled during isLoading, shows spinner
- Error state: red alert box below the form
- SSO section: on mount, call `rpcCall({ method: 'auth.samlStatus' })`. If enabled, render a divider ("or") and "Sign in with SSO" button that navigates to `/auth/saml/login`
- If already authenticated, redirect to `/dashboard`

### Step 6: AuthCallbackPage
Create `packages/client/src/pages/AuthCallbackPage.tsx`:
```typescript
// On mount:
// 1. Extract token from URL: new URLSearchParams(window.location.hash.split('?')[1]).get('token')
// 2. If token exists: setStoredToken(token), loadUser(), navigate('/dashboard')
// 3. If no token or error param: navigate('/login')
```

### Step 7: ChangePasswordDialog
Create `packages/client/src/components/auth/ChangePasswordDialog.tsx`:
- Modal overlay with form
- Three fields: currentPassword, newPassword, confirmPassword
- Client-side validation: newPassword matches passwordSchema, confirmPassword === newPassword
- Submit calls `rpcCall({ method: 'auth.changePassword', params: { currentPassword, newPassword } })`
- Success: close dialog, show toast notification
- Error: display error message in dialog

### Step 8: Header modifications
Modify `packages/client/src/components/layout/Header.tsx`:
- Import `useAuthStore`
- Display `user.firstName + ' ' + user.lastName` (or `user.name` if person fields empty)
- Role badge: `<span className="px-2 py-0.5 rounded text-xs font-medium ...">` with role-based color
- Logout button: calls `authStore.logout()`
- Dropdown menu item: "Change Password" → opens ChangePasswordDialog

### Step 9: Sidebar modifications
Modify `packages/client/src/components/layout/Sidebar.tsx`:
- Import `useAuthStore` and `canAccessFeature` from `@finanzas/shared`
- Filter NAV_ITEMS: `items.filter(item => !user || canAccessFeature(user.role, item.path))`
- Show loading skeleton if auth store is loading

### Step 10: Router updates
Modify `packages/client/src/App.tsx`:
```typescript
<Routes>
  <Route path="/login" element={<LoginPage />} />
  <Route path="/auth/callback" element={<AuthCallbackPage />} />
  <Route element={<ProtectedRoute />}>
    <Route element={<AppLayout />}>
      <Route path="/dashboard" element={<PlaceholderPage moduleName="Dashboard" />} />
      {/* ... all other routes */}
    </Route>
  </Route>
  <Route path="*" element={<Navigate to="/dashboard" />} />
</Routes>
```

## Changelog

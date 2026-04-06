# Authentication — Frontend UI — Design

## Technical Decisions

**Zustand auth store with localStorage persistence**
The auth store uses Zustand (consistent with the UI shell's `ui-store`) to manage `user`, `token`, `isAuthenticated`, and `isLoading`. The token is separately persisted to localStorage via explicit `setToken()`/`clearToken()` helpers rather than Zustand's `persist` middleware, because the token must be accessible synchronously by the RPC client (which reads it from localStorage for every request's Authorization header). The store's `loadUser()` method reads the token from localStorage on mount, calls `auth.me` to validate it, and either restores the session or clears the stale token.

**RPC client with automatic token injection**
The frontend RPC client (a thin wrapper around `fetch` to `/rpc`) reads the token from localStorage and injects it as a Bearer Authorization header on every request. On receiving a -32001 (unauthorized) error response, the client automatically calls `clearToken()` and redirects to `/login`. This centralized error handling prevents every component from needing to handle auth expiry individually.

**Protected route via wrapper component**
A `ProtectedRoute` component wraps the `AppLayout` in the router tree. It checks `isAuthenticated` from the auth store: if false and not loading, it redirects to `/login`; if loading (initial token validation in progress), it renders a full-screen spinner. This is implemented as a route element wrapper rather than a per-route HOC to ensure authentication is checked exactly once at the layout level.

**Role badge with color coding**
The header displays the user's role as a small badge next to their name. Colors follow a consistent scheme: admin = red/brand (reflecting authority), restaurant = blue (neutral business), driver = green (active/delivery). The badge uses TailwindCSS utility classes with a `roleBadgeStyles` lookup object rather than conditional CSS to keep the mapping centralized and easily extendable.

**Change password as a dialog, not a page**
The change password functionality is implemented as a modal dialog (triggered from the header's user dropdown) rather than a separate route. This avoids navigation away from the current context and keeps the interaction lightweight. The dialog uses the shared `passwordSchema` from `@finanzas/shared` for client-side validation before calling the `auth.changePassword` RPC method.

**SAML callback route**
The `/auth/callback` route is a thin component that extracts the `token` query parameter from the URL hash fragment, stores it via `setToken()`, calls `loadUser()` to populate the auth store, and redirects to `/dashboard`. This route handles the redirect from the SAML callback and provides a seamless SSO experience.

## Interfaces

```typescript
// packages/client/src/stores/auth-store.ts

import { create } from 'zustand';
import { UserRole } from '@finanzas/shared';

interface UserProfile {
  id: number;
  name: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  role: UserRole;
  groupName: string;
}

interface AuthState {
  user: UserProfile | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;

  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  loadUser: () => Promise<void>;
  setToken: (token: string) => void;
  clearToken: () => void;
}

const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  token: null,
  isAuthenticated: false,
  isLoading: true, // true on init to prevent flash of login page

  login: async (username, password) => { /* ... */ },
  logout: async () => { /* ... */ },
  loadUser: async () => { /* ... */ },
  setToken: (token) => { /* ... */ },
  clearToken: () => { /* ... */ },
}));
```

```typescript
// packages/client/src/lib/token.ts

const TOKEN_KEY = 'finanzas_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearStoredToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}
```

```typescript
// packages/client/src/lib/rpc-client.ts

export interface RpcCallOptions {
  method: string;
  params?: Record<string, unknown>;
}

/**
 * Calls the JSON-RPC backend.
 * Automatically injects the Bearer token from localStorage.
 * On -32001 error, clears token and redirects to /login.
 */
export async function rpcCall<T = unknown>(options: RpcCallOptions): Promise<T>;
```

```typescript
// packages/client/src/components/auth/ProtectedRoute.tsx

/**
 * Route wrapper that checks authentication state.
 * - isLoading → renders full-screen spinner
 * - !isAuthenticated → redirects to /login
 * - isAuthenticated → renders <Outlet />
 */
export function ProtectedRoute(): JSX.Element;
```

```typescript
// packages/client/src/pages/LoginPage.tsx

/**
 * Login page with:
 * - WeKnock logo and branding
 * - Username and password fields
 * - "Sign In" button with loading state
 * - "Sign in with SSO" button (conditionally shown)
 * - Error message display
 */
export function LoginPage(): JSX.Element;
```

```typescript
// packages/client/src/components/auth/ChangePasswordDialog.tsx

interface ChangePasswordDialogProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Modal dialog for changing password.
 * Fields: current password, new password, confirm new password.
 * Validates password strength and match before submitting.
 */
export function ChangePasswordDialog(props: ChangePasswordDialogProps): JSX.Element;
```

```typescript
// packages/client/src/pages/AuthCallbackPage.tsx

/**
 * SAML callback handler page.
 * Extracts token from URL fragment/query, stores it, loads user, redirects to dashboard.
 */
export function AuthCallbackPage(): JSX.Element;
```

```typescript
// packages/client/src/components/layout/Header.tsx (modifications)

// Additions to existing Header:
// - Display user.firstName + user.lastName from auth store
// - Role badge with color: admin=brand-600, restaurant=blue-600, driver=green-600
// - Logout button that calls authStore.logout()
// - User dropdown menu with "Change Password" option

// packages/client/src/components/layout/Sidebar.tsx (modifications)

// Additions to existing Sidebar:
// - Import canAccessFeature from @finanzas/shared
// - Filter NAV_ITEMS: only show items where canAccessFeature(user.role, item.path) is true
// - Add roles field to NavItem type
```

## File Structure

| File | Action | Description |
|------|--------|-------------|
| `packages/client/src/stores/auth-store.ts` | create | Zustand auth store: user, token, login, logout, loadUser |
| `packages/client/src/lib/token.ts` | create | localStorage token helpers: get, set, clear |
| `packages/client/src/lib/rpc-client.ts` | create | JSON-RPC client with auto token injection and 401 handling |
| `packages/client/src/components/auth/ProtectedRoute.tsx` | create | Route guard: check auth, show spinner, redirect to login |
| `packages/client/src/components/auth/ChangePasswordDialog.tsx` | create | Change password modal with validation |
| `packages/client/src/pages/LoginPage.tsx` | modify | Full login page replacing placeholder: form, SSO button, errors, branding |
| `packages/client/src/pages/AuthCallbackPage.tsx` | create | SAML callback token extraction and redirect |
| `packages/client/src/components/layout/Header.tsx` | modify | Add user name, role badge, logout button, change password menu item |
| `packages/client/src/components/layout/Sidebar.tsx` | modify | Filter nav items by role using canAccessFeature |
| `packages/client/src/components/layout/navigation.ts` | modify | Add roles field to NavItem interface |
| `packages/client/src/App.tsx` | modify | Wrap routes with ProtectedRoute, add /login and /auth/callback routes |

## Discarded Alternatives

**React Context instead of Zustand for auth state**
Using React Context with `useReducer` for auth state was considered since it requires no additional dependency. This was rejected because the project already uses Zustand for UI state (sidebar), and mixing state management approaches within the same application creates inconsistency. Zustand also provides better DevTools support, simpler syntax, and avoids the re-render cascading issues that Context has when the auth state changes frequently.

**Cookie-based token storage**
Storing the JWT in an HttpOnly cookie (set by the server) instead of localStorage was considered for improved XSS protection. This was rejected because: (1) the JWT must be accessible to the JavaScript RPC client for Authorization header injection, (2) the WebSocket transport requires sending the token in a message body (not as a cookie), and (3) CSRF protection would need to be added for cookie-based auth. localStorage with proper Content-Security-Policy headers provides adequate protection.

**Per-route role guards**
Implementing role checks at every route component (e.g., `<AdminRoute>`, `<RestaurantRoute>`) was considered. This was rejected in favor of a single `ProtectedRoute` wrapper combined with `canAccessFeature()` sidebar filtering. The route guard only checks authentication (logged in or not); authorization (role-based access) is enforced server-side by the RPC middleware. Hiding menu items the user cannot access via sidebar filtering provides the UX benefit without duplicating authorization logic in the frontend.

**Separate login and SSO pages**
Having a dedicated `/sso` page for SAML login was considered. This was rejected because the SSO button is a simple link to `/auth/saml/login` that redirects to the IdP — it does not need its own page. Placing the SSO button on the main login page provides a unified entry point and reduces navigation confusion for users who may not know which authentication method their organization uses.

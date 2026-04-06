# UI Shell — Design

## Technical Decisions

**AppLayout with React Router Outlet**
The application uses a nested route structure where `AppLayout` is the parent route element containing the `Sidebar`, `Header`, and an `<Outlet />` for child route content. This avoids re-mounting the sidebar and header on every navigation, preserves sidebar collapse state, and provides a natural place for a future auth guard wrapper. The login page is rendered outside the `AppLayout` as a standalone route.

**Zustand for UI state (sidebar collapse)**
The sidebar collapse state is managed via a small Zustand store (`ui-store.ts`) rather than local component state. This allows the header's hamburger button and the sidebar itself to share collapse state without prop drilling, and persists the preference if `localStorage` middleware is added later. The store is minimal — just `sidebarCollapsed` and `toggleSidebar()`.

**Static navigation array with future role-based filtering**
Navigation items are defined as a typed array of objects (`{ label, path, icon }`) in a dedicated file. This array is rendered directly in the sidebar without filtering. When `01_auth_ui` is implemented, a `roles` field will be added to each item and the sidebar will filter based on the authenticated user's role. This design avoids premature abstraction while making the extension point obvious.

**WeKnock brand color palette**
The TailwindCSS configuration extends the default theme with a `brand` color scale (50-950) based on WeKnock's red identity. The primary shades used are `brand-600` for interactive elements, `brand-700` for hover states, and `brand-50` for subtle backgrounds. The sidebar uses a dark background (`gray-900`) with `brand-500` accents for the active navigation item.

## Interfaces

```typescript
// packages/client/src/stores/ui-store.ts
import { create } from 'zustand';

interface UiState {
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
}

const useUiStore = create<UiState>((set) => ({
  sidebarCollapsed: false,
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
}));

// packages/client/src/components/layout/navigation.ts
interface NavItem {
  label: string;
  path: string;
  icon: string;        // Lucide icon name or component reference
  // roles?: UserRole[];  // Added in 01_auth_ui
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard',      path: '/dashboard',       icon: 'LayoutDashboard' },
  { label: 'Orders',         path: '/orders',          icon: 'ShoppingCart' },
  { label: 'Invoices',       path: '/invoices',        icon: 'FileText' },
  { label: 'Payments',       path: '/payments',        icon: 'CreditCard' },
  { label: 'Adjustments',    path: '/adjustments',     icon: 'SlidersHorizontal' },
  { label: 'Establishments', path: '/establishments',  icon: 'Store' },
  { label: 'Consortium',     path: '/consortium',      icon: 'Building2' },
  { label: 'Delivery Zones', path: '/delivery-zones',  icon: 'MapPin' },
  { label: 'Business Kind',  path: '/business-kind',   icon: 'Briefcase' },
  { label: 'Users',          path: '/users',           icon: 'Users' },
  { label: 'User Groups',    path: '/user-groups',     icon: 'Shield' },
  { label: 'Reports',        path: '/reports',         icon: 'BarChart3' },
  { label: 'AI Assistant',   path: '/ai-assistant',    icon: 'Bot' },
  { label: 'Management',     path: '/management',      icon: 'Settings' },
];

// packages/client/src/components/layout/AppLayout.tsx
// Renders: Sidebar | main area (Header + Outlet)
// Listens to sidebarCollapsed from useUiStore
// On window resize below 768px, auto-collapses sidebar

// packages/client/src/components/layout/Sidebar.tsx
// Props: none (reads from useUiStore and NAV_ITEMS)
// Renders: logo area, nav links with active highlight (NavLink), user info footer

// packages/client/src/components/layout/Header.tsx
// Props: none (reads from useUiStore)
// Renders: hamburger toggle, page title area, username, role badge, logout button

// packages/client/src/pages/PlaceholderPage.tsx
interface PlaceholderPageProps {
  moduleName: string;
}
// Renders centered: moduleName heading + "Module ready for implementation" text
```

## File Structure

| File | Action | Description |
|------|--------|-------------|
| `packages/client/vite.config.ts` | modify | Add proxy configuration for `/rpc` and `/ws` to `http://localhost:3001` |
| `packages/client/tailwind.config.js` | modify | Add `brand` color palette (red tones) to theme extend |
| `packages/client/src/index.css` | modify | Ensure Tailwind directives are present, add base body styles |
| `packages/client/src/main.tsx` | modify | Wrap app with BrowserRouter |
| `packages/client/src/App.tsx` | create | Route definitions with AppLayout parent and placeholder children |
| `packages/client/src/stores/ui-store.ts` | create | Zustand store for sidebar collapse state |
| `packages/client/src/components/layout/navigation.ts` | create | NAV_ITEMS constant array and NavItem type |
| `packages/client/src/components/layout/AppLayout.tsx` | create | Layout shell: sidebar + header + Outlet with responsive behavior |
| `packages/client/src/components/layout/Sidebar.tsx` | create | Sidebar with logo, nav links (NavLink), user info footer |
| `packages/client/src/components/layout/Header.tsx` | create | Header with hamburger toggle, username, role badge, logout button |
| `packages/client/src/pages/PlaceholderPage.tsx` | create | Generic placeholder page component |
| `packages/client/src/pages/LoginPage.tsx` | create | Placeholder login page (outside AppLayout) |

## Discarded Alternatives

**React Router lazy loading for placeholder pages**
Using `React.lazy()` and code splitting for each placeholder page was considered. Since all placeholders are identical components with different props, there is no bundle size benefit to splitting them. Lazy loading will be introduced when real page components are implemented in later phases and actually contain substantial code.

**CSS Modules or styled-components instead of TailwindCSS**
The architecture document mandates TailwindCSS with shadcn/ui. CSS Modules were briefly considered for component-scoped styles but rejected because TailwindCSS utilities provide the same scoping benefit without the context-switching between `.module.css` files and JSX. The entire team benefits from a single styling paradigm.

**Full sidebar component library (e.g., react-sidebar)**
A third-party sidebar library would provide animations and gesture support out of the box. However, the sidebar requirements are straightforward (collapse/expand, responsive breakpoint, active highlight), and using TailwindCSS transitions keeps the implementation simple, dependency-free, and fully customizable. Adding a library for this would be over-engineering.

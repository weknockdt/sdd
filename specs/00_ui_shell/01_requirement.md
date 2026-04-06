# UI Shell

## Status
- [ ] Requirement (this document)
- [ ] Design
- [ ] Implementation
- [ ] Tests

## Description

The UI shell provides the foundational React application structure for WeKnock Finances v2. When this feature is complete, a developer can start the Vite dev server and see a fully functional application skeleton: a responsive sidebar with navigation links for every module, a header with user info and logout button, and placeholder pages at each route. The sidebar collapses on mobile and all pages display "Module ready for implementation" text, establishing the routing and layout framework that every subsequent feature plugs into.

## Acceptance Criteria

- [ ] Vite config proxies `/rpc` and `/ws` requests to `http://localhost:3001` so the dev server works without CORS issues
- [ ] TailwindCSS is configured with a custom brand color palette using red tones matching the WeKnock brand identity
- [ ] `AppLayout` component renders a sidebar, header, and content outlet (using React Router `<Outlet />`)
- [ ] Sidebar displays the WeKnock logo area at the top, navigation links in the middle, and a user info footer at the bottom
- [ ] Sidebar navigation includes links for: Dashboard, Orders, Invoices, Payments, Adjustments, Establishments, Consortium, Delivery Zones, Business Kind, Users, User Groups, Reports, AI Assistant, Management
- [ ] Header displays a username placeholder, a role badge, and a logout button
- [ ] Route structure is configured with paths: `/login`, `/dashboard`, `/orders`, `/invoices`, `/payments`, `/adjustments`, `/establishments`, `/consortium`, `/delivery-zones`, `/business-kind`, `/users`, `/user-groups`, `/reports`, `/ai-assistant`, `/management`
- [ ] Each route renders a placeholder page component displaying the module name and "Module ready for implementation"
- [ ] The sidebar collapses to an icon-only view on screens narrower than 768px (responsive breakpoint)
- [ ] A hamburger/toggle button allows manual sidebar collapse/expand on any screen size
- [ ] The active route is visually highlighted in the sidebar navigation
- [ ] The root path `/` redirects to `/dashboard`

## Constraints

- React 19 with React Router v7 for routing
- Vite 6.x as the build tool and dev server
- TailwindCSS 4.x for styling (utility-first, no separate CSS-in-JS)
- shadcn/ui primitives may be used for buttons and badges but are not required at this stage
- No authentication logic — the login page is a placeholder; auth guard is deferred to `01_auth_ui`
- No API calls — all data is hardcoded placeholders (username, role)
- Sidebar navigation items are defined as a static array (role-based filtering is deferred to `01_auth_ui`)
- The layout must not break or produce console errors with React 19 strict mode

## Dependencies

- `specs/00_scaffold/` — The monorepo structure, Vite configuration base, TailwindCSS installation, and the `@finanzas/client` package setup

# UI Shell — Tests

## Test Cases

### Case 1: AppLayout renders sidebar, header, and outlet
- **Input:** Navigate to `/dashboard`
- **Expected:** Page renders with a visible sidebar on the left, a header at the top, and the dashboard placeholder content in the main area
- **Type:** integration

### Case 2: All navigation links are present in sidebar
- **Input:** Render the Sidebar component
- **Expected:** 14 navigation links are visible: Dashboard, Orders, Invoices, Payments, Adjustments, Establishments, Consortium, Delivery Zones, Business Kind, Users, User Groups, Reports, AI Assistant, Management
- **Type:** unit

### Case 3: Active route is highlighted in sidebar
- **Input:** Navigate to `/orders`
- **Expected:** The "Orders" navigation link has an active visual style (e.g., `brand-500` background or left border accent) distinct from other links
- **Type:** integration

### Case 4: Placeholder page displays module name
- **Input:** Navigate to `/invoices`
- **Expected:** Page content area shows "Invoices" as a heading and "Module ready for implementation" as supporting text
- **Type:** unit

### Case 5: Root path redirects to /dashboard
- **Input:** Navigate to `/`
- **Expected:** Browser URL changes to `/dashboard` and the dashboard placeholder page is displayed
- **Type:** integration

### Case 6: Login page renders without AppLayout
- **Input:** Navigate to `/login`
- **Expected:** Login placeholder page is displayed without the sidebar or header (standalone layout)
- **Type:** integration

### Case 7: Sidebar collapses on toggle button click
- **Input:** Click the sidebar toggle/hamburger button in the header
- **Expected:** Sidebar collapses to icon-only view (narrow width), content area expands to fill the available space
- **Type:** integration

### Case 8: Sidebar auto-collapses on mobile viewport
- **Input:** Resize the browser window to 600px width
- **Expected:** Sidebar automatically collapses to icon-only view
- **Type:** integration

### Case 9: Sidebar expands back on toggle when collapsed
- **Input:** With sidebar collapsed, click the toggle button again
- **Expected:** Sidebar expands to full width showing labels alongside icons
- **Type:** integration

### Case 10: Header displays username and role badge
- **Input:** Render the Header component
- **Expected:** A placeholder username (e.g., "Admin User") and a role badge (e.g., "admin") are visible in the header
- **Type:** unit

### Case 11: Logout button is present and clickable
- **Input:** Render the Header component and click the logout button
- **Expected:** The logout button is visible; clicking it does not crash (no-op in this phase, auth logic deferred)
- **Type:** unit

### Case 12: Vite proxy configuration is correct
- **Input:** Read `vite.config.ts` and verify proxy entries
- **Expected:** `/rpc` proxies to `http://localhost:3001` and `/ws` proxies to `ws://localhost:3001` with WebSocket upgrade enabled
- **Type:** unit

### Case 13: TailwindCSS brand colors are available
- **Input:** Render a component with class `bg-brand-600`
- **Expected:** The element has a red-tone background color defined by the custom brand palette
- **Type:** unit

### Case 14: No console errors in strict mode
- **Input:** Start the application with React 19 strict mode enabled and navigate through all routes
- **Expected:** No React warnings or errors in the browser console
- **Type:** e2e

## Edge Cases

- Rapidly toggling sidebar collapse/expand does not cause layout jank or state desync
- Navigating to an undefined route (e.g., `/nonexistent`) shows a fallback or redirects to dashboard
- Window resize from mobile to desktop width restores sidebar to expanded state
- Multiple browser tabs maintain independent sidebar collapse state
- Very long navigation labels do not overflow the sidebar in collapsed or expanded state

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

# Orders UI — Design

## Technical Decisions

**Master-detail layout with resizable split pane**
The Orders page uses a horizontal split layout: the left/center area (approximately 65% width) contains the search bar, filters, toolbar, and data table; the right area (approximately 35% width) contains the detail panel for the selected order. This mirrors the legacy `tabnorders.xhtml` layout that users are accustomed to. A CSS flexbox layout with a minimum width on each panel ensures both sections remain usable. The detail panel collapses to a "select an order" placeholder when no order is selected.

**Zustand store for orders page state**
A dedicated `useOrdersStore` Zustand store manages: the current search filters (date, searchBy, searchValue, businessKindCode, statusCode, establishmentId), pagination state (page, pageSize, total, totalPages), the fetched orders list, the selected order ID, the full selected order detail, and auto-refresh state. This centralizes all page state and avoids prop drilling across the search bar, table, toolbar, and detail panel components. The store exposes actions like `search()`, `selectOrder()`, `nextPage()`, `prevPage()`, and `toggleAutoRefresh()`.

**Auto-refresh with useEffect interval**
The auto-refresh feature uses a `useEffect` with `setInterval(60000)` that calls the store's `search()` action with the current filters. When the toggle is off, the interval is cleared. The refresh preserves the selected order ID so the detail panel does not flash or reset. If the selected order no longer appears in the results (e.g., it was canceled by another user), the detail panel shows a stale indicator and the user can click to re-fetch.

**Status badge as a reusable component**
The `StatusBadge` component maps status codes to colors and labels using the shared `ORDER_STATUS_NAMES` constant. Colors: 400=yellow/amber background with dark text, 500=blue background with white text, 600=green background with white text, 1100-1400=red background with white text. The badge uses TailwindCSS utility classes and is used both in the table rows and the detail panel header.

**Dialog-based forms for create, modify, assign driver**
Create Order, Modify Order, and Assign Driver are implemented as modal dialogs (not inline editing) to match the legacy system's workflow where users explicitly enter an editing mode. Each dialog is a separate component that receives the order ID (for modify/assign) and calls the appropriate RPC method on submit. The dialogs use controlled form state and validate inputs before submission.

**Fee field editing with authorization prompt**
When a user edits the fee or fee driver field in the detail panel and the new value violates a fee rule (driver fee > order fee * 1.25, or fee below calculated), the UI shows an authorization dialog prompting for the supervisor password. On success, the authorization is stored server-side in Redis and the update is retried. This two-step flow is handled by a `useAuthorizationFlow` hook that manages the state transitions: attempt -> auth required -> prompt -> authorize -> retry.

**Conditional field visibility based on business kind**
The detail panel fields grid conditionally shows/hides fields based on the selected order's business kind code. Catering (300) shows: catering persons, qty meals, meals delivered. On-Route (400) shows: order miles, out-of-town fee. All business kinds show: ticket, fee, fee driver, extra miles establishment, extra miles driver, compensation. The conditional logic uses the order's `businessKindCode` directly, not the filter dropdown.

**Role-based button visibility via useAuth hook**
The toolbar buttons are conditionally rendered based on the user's role from the `useAuthStore` hook. Admin sees all buttons. Restaurant sees: Search, Filter, Refresh, View More, Auto Refresh. Driver sees: Search, Filter, Refresh, Auto Refresh (read-only). The role check happens at render time, not via CSS hiding, to prevent DOM inspection of hidden buttons.

## Interfaces

```typescript
// packages/web/src/stores/orders-store.ts

import { create } from 'zustand';
import { OrderListItem, OrderDetail, OrderSearchParams } from '@finanzas/shared';

export interface OrdersState {
  // Search/filter state
  filters: {
    date: string; // YYYY-MM-DD, defaults to today
    searchBy: string | null;
    searchValue: string;
    businessKindCode: number | null;
    statusCode: number | null;
    establishmentId: number | null;
  };
  
  // Pagination
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  
  // Data
  orders: OrderListItem[];
  selectedOrderId: number | null;
  selectedOrder: OrderDetail | null;
  
  // UI state
  isLoading: boolean;
  isDetailLoading: boolean;
  autoRefresh: boolean;
  
  // Actions
  search: () => Promise<void>;
  selectOrder: (id: number) => Promise<void>;
  clearSelection: () => void;
  setFilter: (key: string, value: unknown) => void;
  setPage: (page: number) => void;
  nextPage: () => void;
  prevPage: () => void;
  toggleAutoRefresh: () => void;
  refresh: () => Promise<void>;
}

export const useOrdersStore: () => OrdersState;
```

```typescript
// packages/web/src/pages/orders/OrdersPage.tsx

import { FC } from 'react';

export const OrdersPage: FC;
```

```typescript
// packages/web/src/pages/orders/components/OrdersToolbar.tsx

import { FC } from 'react';

export interface OrdersToolbarProps {
  onAddOrder: () => void;
  onModifyOrder: () => void;
  onDeleteOrder: () => void;
  onAssignDriver: () => void;
  onSearch: () => void;
  onRefresh: () => void;
  autoRefresh: boolean;
  onToggleAutoRefresh: () => void;
  hasSelection: boolean;
  userRole: string;
}

export const OrdersToolbar: FC<OrdersToolbarProps>;
```

```typescript
// packages/web/src/pages/orders/components/OrdersSearchBar.tsx

import { FC } from 'react';

export interface OrdersSearchBarProps {
  date: string;
  searchBy: string | null;
  searchValue: string;
  businessKindCode: number | null;
  onDateChange: (date: string) => void;
  onSearchByChange: (searchBy: string | null) => void;
  onSearchValueChange: (value: string) => void;
  onBusinessKindChange: (code: number | null) => void;
  onSearch: () => void;
  onRefresh: () => void;
}

export const OrdersSearchBar: FC<OrdersSearchBarProps>;
```

```typescript
// packages/web/src/pages/orders/components/OrdersTable.tsx

import { FC } from 'react';
import { OrderListItem } from '@finanzas/shared';

export interface OrdersTableProps {
  orders: OrderListItem[];
  selectedOrderId: number | null;
  onSelectOrder: (id: number) => void;
  isLoading: boolean;
  page: number;
  totalPages: number;
  total: number;
  onNextPage: () => void;
  onPrevPage: () => void;
}

export const OrdersTable: FC<OrdersTableProps>;
```

```typescript
// packages/web/src/pages/orders/components/OrderDetailPanel.tsx

import { FC } from 'react';
import { OrderDetail } from '@finanzas/shared';

export interface OrderDetailPanelProps {
  order: OrderDetail | null;
  isLoading: boolean;
  userRole: string;
  onUpdateField: (field: string, value: unknown) => Promise<void>;
  onAddPayment: () => void;
  onRemovePayment: (paymentId: number) => void;
  onAddTip: () => void;
  onRemoveTip: (tipId: number) => void;
}

export const OrderDetailPanel: FC<OrderDetailPanelProps>;
```

```typescript
// packages/web/src/pages/orders/components/StatusBadge.tsx

import { FC } from 'react';

export interface StatusBadgeProps {
  statusCode: number;
  statusName: string;
}

export const StatusBadge: FC<StatusBadgeProps>;
```

```typescript
// packages/web/src/pages/orders/dialogs/CreateOrderDialog.tsx

import { FC } from 'react';

export interface CreateOrderDialogProps {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}

export const CreateOrderDialog: FC<CreateOrderDialogProps>;
```

```typescript
// packages/web/src/pages/orders/dialogs/ModifyOrderDialog.tsx

import { FC } from 'react';

export interface ModifyOrderDialogProps {
  open: boolean;
  orderId: number;
  onClose: () => void;
  onUpdated: () => void;
}

export const ModifyOrderDialog: FC<ModifyOrderDialogProps>;
```

```typescript
// packages/web/src/pages/orders/dialogs/AssignDriverDialog.tsx

import { FC } from 'react';

export interface AssignDriverDialogProps {
  open: boolean;
  orderId: number;
  currentDriverId: number | null;
  onClose: () => void;
  onAssigned: () => void;
}

export const AssignDriverDialog: FC<AssignDriverDialogProps>;
```

```typescript
// packages/web/src/pages/orders/dialogs/AddPaymentDialog.tsx

import { FC } from 'react';

export interface AddPaymentDialogProps {
  open: boolean;
  orderId: number;
  type: 'payment' | 'tip';
  onClose: () => void;
  onAdded: () => void;
}

export const AddPaymentDialog: FC<AddPaymentDialogProps>;
```

```typescript
// packages/web/src/pages/orders/dialogs/AuthorizationDialog.tsx

import { FC } from 'react';

export interface AuthorizationDialogProps {
  open: boolean;
  orderId: number;
  action: string;
  message: string;
  onClose: () => void;
  onAuthorized: () => void;
}

export const AuthorizationDialog: FC<AuthorizationDialogProps>;
```

```typescript
// packages/web/src/pages/orders/hooks/useAuthorizationFlow.ts

export interface UseAuthorizationFlowReturn {
  isAuthRequired: boolean;
  requiredAction: string | null;
  authMessage: string | null;
  handleAuthRequired: (action: string, message: string) => void;
  handleAuthorized: () => void;
  reset: () => void;
}

export function useAuthorizationFlow(): UseAuthorizationFlowReturn;
```

## File Structure

| File | Action | Description |
|------|--------|-------------|
| `packages/web/src/stores/orders-store.ts` | create | Zustand store for orders page state: filters, pagination, selection, auto-refresh |
| `packages/web/src/pages/orders/OrdersPage.tsx` | create | Main page component: master-detail layout, wires store to sub-components |
| `packages/web/src/pages/orders/components/OrdersToolbar.tsx` | create | Toolbar with role-based action buttons |
| `packages/web/src/pages/orders/components/OrdersSearchBar.tsx` | create | Search bar: date picker, searchBy dropdown, search input, BK filter |
| `packages/web/src/pages/orders/components/OrdersTable.tsx` | create | Paginated data table with sortable columns and row selection |
| `packages/web/src/pages/orders/components/OrderDetailPanel.tsx` | create | Right-side panel: payments, tips, editable fields grid |
| `packages/web/src/pages/orders/components/StatusBadge.tsx` | create | Color-coded status badge component |
| `packages/web/src/pages/orders/dialogs/CreateOrderDialog.tsx` | create | Dialog form for creating a new order |
| `packages/web/src/pages/orders/dialogs/ModifyOrderDialog.tsx` | create | Dialog form for editing an existing order |
| `packages/web/src/pages/orders/dialogs/AssignDriverDialog.tsx` | create | Dialog with driver search/select for assigning to an order |
| `packages/web/src/pages/orders/dialogs/AddPaymentDialog.tsx` | create | Shared dialog for adding a payment or tip (type prop) |
| `packages/web/src/pages/orders/dialogs/AuthorizationDialog.tsx` | create | Password prompt dialog for fee override authorization |
| `packages/web/src/pages/orders/hooks/useAuthorizationFlow.ts` | create | Hook managing the attempt -> auth -> retry flow |
| `packages/web/src/pages/orders/index.ts` | create | Route export for lazy loading |

## Discarded Alternatives

**Inline row editing in the table**
Allowing users to click a cell in the table and edit it directly (like a spreadsheet) was considered for quick modifications. This was rejected because: (1) the legacy system uses a separate detail panel and users expect that workflow, (2) inline editing in a table with 11+ columns creates a confusing UX with many clickable areas, (3) the detail panel provides space for related data (payments, tips) that cannot fit in a table row, and (4) validation feedback and authorization prompts are easier to manage in a dedicated panel than in an inline editing context.

**React Query for data fetching and caching**
Using React Query (TanStack Query) for the orders search and detail fetching was considered for its built-in caching, refetching, and stale-while-revalidate features. This was rejected because: (1) the project already uses a JSON-RPC client with Zustand stores as the standard pattern (established in Phase 0/1), (2) adding React Query would introduce a second data fetching paradigm and increase the learning curve, and (3) the auto-refresh feature is simple enough to implement with `setInterval` + store action. If data fetching complexity grows significantly, React Query can be adopted project-wide in a future phase.

**Separate pages for order detail instead of side panel**
Routing to a separate `/orders/:id` page for order detail was considered for a simpler layout. This was rejected because: (1) the legacy system's side-by-side layout allows users to quickly scan multiple orders by clicking through the table without page navigation, (2) a separate page requires back/forward navigation which disrupts the scan-and-review workflow, and (3) the detail panel is the primary workspace during order review sessions where an operator processes dozens of orders sequentially.

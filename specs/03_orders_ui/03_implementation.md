# Orders UI — Implementation

## Status
`pending`

## Modified Files

| File | Status | Notes |
|------|--------|-------|
| `packages/web/src/stores/orders-store.ts` | pending | Zustand store for orders page state |
| `packages/web/src/pages/orders/OrdersPage.tsx` | pending | Main page with master-detail layout |
| `packages/web/src/pages/orders/components/OrdersToolbar.tsx` | pending | Toolbar with role-based action buttons |
| `packages/web/src/pages/orders/components/OrdersSearchBar.tsx` | pending | Date picker, searchBy dropdown, search input, BK filter |
| `packages/web/src/pages/orders/components/OrdersTable.tsx` | pending | Paginated data table with row selection |
| `packages/web/src/pages/orders/components/OrderDetailPanel.tsx` | pending | Detail panel: payments, tips, fields grid |
| `packages/web/src/pages/orders/components/StatusBadge.tsx` | pending | Color-coded status badge |
| `packages/web/src/pages/orders/dialogs/CreateOrderDialog.tsx` | pending | Create order dialog |
| `packages/web/src/pages/orders/dialogs/ModifyOrderDialog.tsx` | pending | Modify order dialog |
| `packages/web/src/pages/orders/dialogs/AssignDriverDialog.tsx` | pending | Assign driver dialog |
| `packages/web/src/pages/orders/dialogs/AddPaymentDialog.tsx` | pending | Add payment/tip dialog |
| `packages/web/src/pages/orders/dialogs/AuthorizationDialog.tsx` | pending | Authorization password prompt |
| `packages/web/src/pages/orders/hooks/useAuthorizationFlow.ts` | pending | Authorization attempt-retry hook |
| `packages/web/src/pages/orders/index.ts` | pending | Route export |
| `packages/web/src/App.tsx` | pending | Add /orders route |

## Implementation Notes

### Step 1: Zustand orders store
Create `packages/web/src/stores/orders-store.ts`:
```typescript
import { create } from 'zustand';
import { rpcClient } from '../lib/rpc-client';

export const useOrdersStore = create<OrdersState>((set, get) => ({
  filters: {
    date: new Date().toISOString().split('T')[0], // today YYYY-MM-DD
    searchBy: null,
    searchValue: '',
    businessKindCode: null,
    statusCode: null,
    establishmentId: null,
  },
  page: 1,
  pageSize: 50,
  total: 0,
  totalPages: 0,
  orders: [],
  selectedOrderId: null,
  selectedOrder: null,
  isLoading: false,
  isDetailLoading: false,
  autoRefresh: false,

  search: async () => {
    const { filters, page, pageSize } = get();
    set({ isLoading: true });
    try {
      const result = await rpcClient.call('orders.search', {
        page,
        pageSize,
        date: filters.date || undefined,
        searchBy: filters.searchBy || undefined,
        searchValue: filters.searchValue || undefined,
        businessKindCode: filters.businessKindCode || undefined,
        statusCode: filters.statusCode || undefined,
        establishmentId: filters.establishmentId || undefined,
      });
      set({
        orders: result.items,
        total: result.total,
        totalPages: result.totalPages,
      });
    } finally {
      set({ isLoading: false });
    }
  },

  selectOrder: async (id: number) => {
    set({ selectedOrderId: id, isDetailLoading: true });
    try {
      const order = await rpcClient.call('orders.getById', { id });
      set({ selectedOrder: order });
    } finally {
      set({ isDetailLoading: false });
    }
  },

  clearSelection: () => set({ selectedOrderId: null, selectedOrder: null }),

  setFilter: (key, value) => set((state) => ({
    filters: { ...state.filters, [key]: value },
    page: 1, // reset to page 1 on filter change
  })),

  setPage: (page) => { set({ page }); get().search(); },
  nextPage: () => { const { page, totalPages } = get(); if (page < totalPages) get().setPage(page + 1); },
  prevPage: () => { const { page } = get(); if (page > 1) get().setPage(page - 1); },

  toggleAutoRefresh: () => set((state) => ({ autoRefresh: !state.autoRefresh })),

  refresh: async () => {
    await get().search();
    // Re-fetch selected order if one is selected
    const { selectedOrderId } = get();
    if (selectedOrderId) await get().selectOrder(selectedOrderId);
  },
}));
```

### Step 2: StatusBadge component
Create `packages/web/src/pages/orders/components/StatusBadge.tsx`:
```typescript
// Maps statusCode to TailwindCSS classes:
// 400 → "bg-amber-100 text-amber-800" (Processing/yellow)
// 500 → "bg-blue-100 text-blue-800" (Reviewed/blue)
// 600 → "bg-green-100 text-green-800" (Invoiced/green)
// >= 1000 → "bg-red-100 text-red-800" (Canceled/red)
// Uses ORDER_STATUS_NAMES from @finanzas/shared for the label text
// Renders as: <span className={badgeClasses}>{statusName}</span>
```

### Step 3: OrdersSearchBar component
Create `packages/web/src/pages/orders/components/OrdersSearchBar.tsx`:
```typescript
// Layout: flex row with gap-2
// 1. Date input type="date" bound to filters.date
// 2. Select dropdown for searchBy with options:
//    [{ value: "address", label: "Address" }, { value: "driver", label: "Driver" },
//     { value: "comment", label: "Comment" }, { value: "establishment", label: "Establishment" },
//     { value: "phone", label: "Phone" }, { value: "status", label: "Status" },
//     { value: "ticket", label: "Ticket" }, { value: "customer", label: "Customer" },
//     { value: "id", label: "ID" }, { value: "system", label: "System" }]
// 3. Text input for searchValue, onKeyDown Enter triggers search
// 4. Search button (magnifying glass icon)
// 5. Refresh button (refresh icon)
// 6. Business Kind filter dropdown: All | On-Demand | Exclusive | Catering | On-Route
```

### Step 4: OrdersToolbar component
Create `packages/web/src/pages/orders/components/OrdersToolbar.tsx`:
```typescript
// Flex row of icon+label buttons
// Conditionally rendered based on userRole:
// - admin: Add Order, Modify, Delete, Assign Driver, Search, Filter, Refresh, View More, Auto Refresh
// - restaurant: Search, Filter, Refresh, View More, Auto Refresh
// - driver: Search, Filter, Refresh, Auto Refresh
// Modify, Delete, Assign Driver disabled when hasSelection is false
// Auto Refresh renders as a toggle button (on/off visual state)
```

### Step 5: OrdersTable component
Create `packages/web/src/pages/orders/components/OrdersTable.tsx`:
```typescript
// HTML table with thead and tbody
// Columns: Establishment, Phone, Status (StatusBadge), Address, Driver, Ticket, Customer, Comment, BK, Delivery At, Created At
// Row click calls onSelectOrder(order.id)
// Selected row highlighted with bg-blue-50 or similar
// Pagination footer: "Page {page} of {totalPages} ({total} orders)" with Prev/Next buttons
// Loading state: skeleton rows or spinner overlay
// Empty state: "No orders found" message
```

### Step 6: OrderDetailPanel component
Create `packages/web/src/pages/orders/components/OrderDetailPanel.tsx`:
```typescript
// When order is null: show placeholder "Select an order to view details"
// When order is loaded:
// Header: StatusBadge + order ID + establishment name
//
// Payment Section:
//   <h3>Payments</h3>
//   <ul> of payments: "{method} - ${amount}" with delete button (X icon)
//   Footer: "Total: ${sum}"
//   Add Payment button → opens AddPaymentDialog with type="payment"
//
// Tip Section (same layout as payments):
//   <h3>Tips</h3>
//   <ul> of tips with delete button
//   Footer: "Total: ${sum}"
//   Add Tip button → opens AddPaymentDialog with type="tip"
//
// Fields Grid (2-column CSS grid):
//   - Ticket: text input (editable if not invoiced, admin/restaurant)
//   - Catering Persons: number input (only if BK 300)
//   - Fee: number input (editable by admin only)
//   - Fee Driver: number input (editable by admin only)
//   - Extra Miles Est.: number input
//   - Extra Miles Driver: number input
//   - Order Miles: number input
//   - Compensation: read-only display (calculated)
//   - Qty Meals: number input
//   - Meals Delivered: number input
//   - Provider Fee: number input (conditional)
//
// Fields trigger onUpdateField on blur or Enter key
// Invoiced orders (600): all fields read-only
// Driver role: all fields read-only
```

### Step 7: CreateOrderDialog
Create `packages/web/src/pages/orders/dialogs/CreateOrderDialog.tsx`:
```typescript
// Modal dialog with form fields:
// - Business Kind: dropdown (On-Demand, Exclusive, Catering, On-Route)
// - Establishment: searchable dropdown (fetches from establishments.search)
// - Delivery Zone: dropdown (optional, fetches from deliveryZones.search)
// - Destination Address: text input (required)
// - Destination Phone: text input
// - Customer Name: text input
// - Ticket: text input
// - Comment: textarea
// - Order Miles: number input
// - Qty Meals: number input (shown for BK 300)
// - Catering Persons: number input (shown for BK 300)
// Submit calls orders.create, on success closes dialog and triggers refresh
```

### Step 8: ModifyOrderDialog
Create `packages/web/src/pages/orders/dialogs/ModifyOrderDialog.tsx`:
```typescript
// Same form layout as CreateOrderDialog but pre-populated with existing values
// Loads order via orders.getById on open
// Submit calls orders.update with only changed fields
// Rejects if order is invoiced (600) — button is disabled for invoiced orders
```

### Step 9: AssignDriverDialog
Create `packages/web/src/pages/orders/dialogs/AssignDriverDialog.tsx`:
```typescript
// Modal dialog with:
// - Search input for driver name
// - List of matching drivers (from drivers.search)
// - Current driver highlighted if assigned
// - Select button to confirm assignment
// - Calls orders.update({ id, driverId }) on confirm
```

### Step 10: AddPaymentDialog
Create `packages/web/src/pages/orders/dialogs/AddPaymentDialog.tsx`:
```typescript
// Modal dialog, shared for payments and tips (controlled by `type` prop)
// Fields:
// - Method: dropdown from PAYMENT_METHODS constant
// - Amount: number input with 2 decimal places
// - Detail: text input (optional, max 500 chars)
// Submit calls orders.addPayment or orders.addTip based on type
// Shows warning from response if payment total doesn't match order amount
```

### Step 11: AuthorizationDialog
Create `packages/web/src/pages/orders/dialogs/AuthorizationDialog.tsx`:
```typescript
// Modal dialog with:
// - Message explaining why authorization is needed
// - Password input (type="password")
// - Submit button calls orders.authorize({ orderId, password, action })
// - If returns true: calls onAuthorized callback
// - If returns false: shows "Invalid password" error
```

### Step 12: useAuthorizationFlow hook
Create `packages/web/src/pages/orders/hooks/useAuthorizationFlow.ts`:
```typescript
// State: { isAuthRequired, requiredAction, authMessage, pendingCallback }
// handleAuthRequired(action, message): sets state to show AuthorizationDialog
// handleAuthorized(): clears auth state, calls pendingCallback (retries the original action)
// reset(): clears all state
// Used by OrderDetailPanel when fee edits trigger auth requirements
```

### Step 13: OrdersPage assembly
Create `packages/web/src/pages/orders/OrdersPage.tsx`:
```typescript
// Uses useOrdersStore for all state
// Uses useAuthStore for current user role
// Layout:
//   <div className="flex h-full">
//     <div className="flex-1 flex flex-col min-w-0">
//       <OrdersToolbar ... />
//       <OrdersSearchBar ... />
//       <OrdersTable ... />
//     </div>
//     <div className="w-[400px] border-l overflow-y-auto">
//       <OrderDetailPanel ... />
//     </div>
//   </div>
//
// useEffect on mount: search() with default filters (today's date)
// useEffect for auto-refresh: setInterval(60000) when autoRefresh is true
// Dialog state managed via useState for each: showCreate, showModify, showAssign
```

### Step 14: Route registration
Add to `packages/web/src/App.tsx`:
```typescript
import { OrdersPage } from './pages/orders';
// Inside router: <Route path="/orders" element={<OrdersPage />} />
```

Create `packages/web/src/pages/orders/index.ts`:
```typescript
export { OrdersPage } from './OrdersPage';
```

### Step 15: Validate
- Run `npm run dev:client` and verify the page renders at /orders
- Test search with various filter combinations
- Test pagination navigation
- Test detail panel loading on row click
- Test payment/tip add/remove in detail panel
- Test role-based button visibility (switch between admin/restaurant/driver)
- Test auto-refresh toggle starts and stops the 60-second timer

## Changelog

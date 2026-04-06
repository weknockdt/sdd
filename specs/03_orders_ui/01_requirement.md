# Orders UI

## Status
- [ ] Requirement (this document)
- [ ] Design
- [ ] Implementation
- [ ] Tests

## Description

The Orders page is the primary workspace for WeKnock Finances v2, replicating the legacy `tabnorders.xhtml` layout. It presents a master-detail view where the left/center area displays a searchable, filterable, paginated table of delivery orders, and the right panel shows the selected order's detail with editable fields, payment/tip management, and fee information. The page supports 10 search field types, business kind filtering, date filtering, auto-refresh on a 60-second timer, and role-based visibility of action buttons. Status badges provide at-a-glance order lifecycle information. The toolbar provides buttons for creating, modifying, canceling, assigning drivers, and refreshing orders.

## Acceptance Criteria

- [ ] The Orders page renders a master-detail layout with a data table on the left/center and a detail panel on the right
- [ ] The data table displays columns: Establishment, Phone, Status (as badge), Address, Driver, Ticket, Customer, Comment, Business Kind, Delivery At, Created At
- [ ] Hidden columns (not displayed by default but available in data): Id, Updated At, Disabled At, Disabled By, Canceled At, Canceled By
- [ ] Status badges use color coding: Processing (400) = yellow, Reviewed (500) = blue, Invoiced (600) = green, Canceled (1100-1400) = red
- [ ] The search bar contains: a date picker, a searchBy dropdown with 10 options (address, driver, comment, establishment, phone, status, ticket, customer, id, system), a text input for searchValue, a Search button, and a Refresh button
- [ ] An auto-refresh toggle enables a 60-second polling timer that re-fetches the current search results
- [ ] A business kind filter dropdown allows filtering by: All, On-Demand (100), Exclusive (200), Catering (300), On-Route (400)
- [ ] Clicking a table row selects the order and populates the detail panel on the right
- [ ] The detail panel displays a Payment section: a list of payments showing method + amount, Add/Delete buttons, and a total footer
- [ ] The detail panel displays a Tip section: same layout as payments with method + amount, Add/Delete, and total footer
- [ ] The detail panel displays an editable fields grid: ticket, catering persons (conditional on BK 300), fee (editable), fee driver (editable), extra miles establishment, extra miles driver, order miles, compensation (calculated, read-only), qty meals, meals delivered, provider fee (conditional)
- [ ] The toolbar contains buttons: Add Order, Modify, Delete (Cancel), Assign Driver, Search, Filter, Refresh, View More, Auto Refresh toggle
- [ ] Pagination shows 50 orders per page with Previous/Next buttons and a "Page X of Y" indicator
- [ ] Restaurant-role users cannot see the Add Order, Modify, Delete, or Assign Driver buttons
- [ ] Driver-role users see the entire page as read-only with no action buttons
- [ ] Add Order opens a dialog/form to create a new order via `orders.create`
- [ ] Modify opens a dialog/form to edit the selected order via `orders.update`
- [ ] Delete (Cancel) prompts for confirmation and optional reason, then calls `orders.cancel`
- [ ] Assign Driver opens a dialog to search/select a driver and update the order's driverId via `orders.update`
- [ ] The Add Payment dialog accepts method (dropdown), amount (number input), and optional detail (text input)
- [ ] The Add Tip dialog has the same layout as Add Payment
- [ ] Editing fee or fee driver fields triggers client-side validation and may prompt for authorization password if the value violates fee rules
- [ ] The page loads with today's date pre-selected in the date picker and fetches the first page of orders on mount
- [ ] Search is triggered by clicking the Search button or pressing Enter in the search input
- [ ] The Refresh button re-fetches the current page with current filters without resetting the search

## Constraints

- The detail panel must remain responsive and not block the main table interaction (no full-page modals for detail)
- The page must handle datasets of up to 5,000 orders per day without noticeable lag
- Auto-refresh must not disrupt the user's current selection or scroll position in the table
- All RPC calls must show a loading spinner or skeleton state while pending
- Date picker must default to today's date and support manual date entry in YYYY-MM-DD format
- The business kind filter and searchBy dropdown must use values from shared constants (not hardcoded labels)
- Payment method dropdown options must come from the shared `PAYMENT_METHODS` constant
- Mobile/tablet responsiveness is not required for Phase 3; desktop-first layout (minimum 1280px width)
- The detail panel fields grid should match the legacy layout order as closely as possible for user familiarity

## Dependencies

- `specs/03_order_workflow/` — Provides orders.review, orders.cancel, orders.authorize RPC methods called from toolbar actions
- `specs/03_order_payments/` — Provides orders.addPayment, orders.removePayment, orders.addTip, orders.removeTip for the detail panel
- `specs/03_orders_crud/` — Provides orders.search, orders.getById, orders.create, orders.update for the main table and dialogs
- `specs/02_drivers/` — Provides driver search/selection for the Assign Driver dialog
- `specs/00_ui_shell/` — Provides AppLayout with sidebar navigation where the Orders page is mounted
- `specs/01_auth_middleware/` — Provides the current user's role for conditional rendering of action buttons

# Orders UI — Tests

## Test Cases

### Case 1: Page renders with default state
- **Input:** Navigate to /orders as an admin user
- **Expected:** Page loads with today's date in the date picker, empty search input, "All" business kind filter, orders table showing first page of results (up to 50), no order selected in detail panel (placeholder shown)
- **Type:** e2e

### Case 2: Search by address filters results
- **Input:** Select "Address" from searchBy dropdown, type "Main St" in search input, click Search button
- **Expected:** Table updates to show only orders whose address contains "Main St". Page resets to 1.
- **Type:** e2e

### Case 3: Search triggered by Enter key
- **Input:** Type a search value in the input and press Enter
- **Expected:** Search is triggered (same as clicking the Search button)
- **Type:** e2e

### Case 4: Business kind filter narrows results
- **Input:** Select "Catering" from the business kind dropdown
- **Expected:** Table shows only orders with businessKindCode=300. Page resets to 1.
- **Type:** e2e

### Case 5: Date picker changes the date filter
- **Input:** Change the date picker to "2026-03-15"
- **Expected:** Search is re-triggered with date=2026-03-15. Table updates to show orders for that date.
- **Type:** e2e

### Case 6: Pagination navigates pages
- **Input:** With 120 orders, click the Next Page button from page 1
- **Expected:** Table shows page 2 (orders 51-100). Page indicator reads "Page 2 of 3 (120 orders)". Previous button becomes enabled.
- **Type:** e2e

### Case 7: Pagination Previous on first page is disabled
- **Input:** On page 1, check the Previous button state
- **Expected:** Previous button is disabled/grayed out. Next button is enabled (if total > pageSize).
- **Type:** e2e

### Case 8: Row selection populates detail panel
- **Input:** Click on a row in the orders table
- **Expected:** Row is visually highlighted. Detail panel loads and displays the selected order's full detail: status badge, establishment name, payments list, tips list, and fields grid.
- **Type:** e2e

### Case 9: Detail panel shows payments list with totals
- **Input:** Select an order that has 2 payments: cash $15.00 and card $10.00
- **Expected:** Payment section shows two items: "cash - $15.00" and "card - $10.00". Footer shows "Total: $25.00".
- **Type:** e2e

### Case 10: Detail panel shows tips list with totals
- **Input:** Select an order that has 1 tip: cash $5.00
- **Expected:** Tip section shows "cash - $5.00". Footer shows "Total: $5.00".
- **Type:** e2e

### Case 11: Status badges display correct colors
- **Input:** Table contains orders in statuses 400, 500, 600, and 1100
- **Expected:** Processing (400) badge is yellow/amber, Reviewed (500) is blue, Invoiced (600) is green, Canceled (1100) is red. Each badge shows the correct status name.
- **Type:** e2e

### Case 12: Add Payment dialog opens and submits
- **Input:** Select an order in Processing status. Click "Add Payment" in detail panel. Select method "cash", enter amount 25.00, click Submit.
- **Expected:** Dialog closes. Payment appears in the payment list. Total updates. A warning may appear if total does not match order amount.
- **Type:** e2e

### Case 13: Remove Payment from detail panel
- **Input:** Select an order with an existing payment. Click the delete (X) button on the payment.
- **Expected:** Confirmation prompt appears. On confirm, payment disappears from the list. Total updates.
- **Type:** e2e

### Case 14: Add Tip dialog works the same as Add Payment
- **Input:** Click "Add Tip" in detail panel. Select method "card", enter amount 5.00, click Submit.
- **Expected:** Tip appears in the tip list. Total updates.
- **Type:** e2e

### Case 15: Payment/tip operations blocked on invoiced orders
- **Input:** Select an invoiced order (status 600). Check the Add Payment and Add Tip buttons.
- **Expected:** Add Payment and Add Tip buttons are disabled. Remove buttons on existing payments/tips are disabled.
- **Type:** e2e

### Case 16: Create Order dialog opens and creates
- **Input:** Click "Add Order" in toolbar. Fill: BK=On-Demand, Establishment=selected, Address="123 Test St". Click Submit.
- **Expected:** Dialog closes. Table refreshes. New order appears in the list with status Processing (400).
- **Type:** e2e

### Case 17: Modify Order dialog pre-fills existing values
- **Input:** Select an order. Click "Modify" in toolbar. Check the form fields.
- **Expected:** Dialog opens with all fields pre-filled with the selected order's current values.
- **Type:** e2e

### Case 18: Delete (Cancel) prompts for confirmation
- **Input:** Select a Processing order. Click "Delete" in toolbar.
- **Expected:** Confirmation dialog appears: "Cancel this order? This cannot be undone." with optional reason text input. On confirm, order transitions to canceled status and table refreshes.
- **Type:** e2e

### Case 19: Assign Driver dialog shows driver list
- **Input:** Select an order. Click "Assign Driver" in toolbar.
- **Expected:** Dialog opens with a search input and a list of available drivers. Typing filters the list. Clicking a driver and confirming assigns them to the order.
- **Type:** e2e

### Case 20: Restaurant-role user cannot see admin buttons
- **Input:** Log in as a restaurant-role user and navigate to /orders
- **Expected:** Toolbar does NOT show: Add Order, Modify, Delete, Assign Driver buttons. Search, Filter, Refresh, Auto Refresh are visible.
- **Type:** e2e

### Case 21: Driver-role user sees read-only page
- **Input:** Log in as a driver-role user and navigate to /orders
- **Expected:** No action buttons in toolbar (except Search, Filter, Refresh). Detail panel fields are all read-only. No Add/Remove buttons on payments/tips.
- **Type:** e2e

### Case 22: Auto-refresh toggle starts polling
- **Input:** Click the Auto Refresh toggle to enable it
- **Expected:** Toggle shows "on" state. After 60 seconds, the table data re-fetches automatically. The selected order remains selected and the detail panel does not flash.
- **Type:** e2e

### Case 23: Auto-refresh toggle stops polling
- **Input:** With auto-refresh enabled, click the toggle again to disable
- **Expected:** Toggle shows "off" state. No further automatic refreshes occur.
- **Type:** e2e

### Case 24: Refresh button re-fetches current view
- **Input:** Click the Refresh button without changing any filters
- **Expected:** Table data re-fetches with current filters and page. Loading spinner shown briefly.
- **Type:** e2e

### Case 25: Conditional fields for Catering (BK 300)
- **Input:** Select a Catering order (BK 300) in the table
- **Expected:** Detail panel shows: Catering Persons field, Qty Meals field, Meals Delivered field (in addition to standard fields)
- **Type:** e2e

### Case 26: Conditional fields hidden for non-Catering orders
- **Input:** Select an On-Demand order (BK 100) in the table
- **Expected:** Detail panel does NOT show Catering Persons field. Standard fields (ticket, fee, fee driver, extra miles, compensation) are shown.
- **Type:** e2e

### Case 27: Fee field edit triggers authorization when rule violated
- **Input:** As admin, select an order. Edit the fee driver field to a value exceeding feeOrder * 1.25. Press Enter or blur.
- **Expected:** Authorization dialog appears explaining "Driver fee exceeds 125% of order fee. Authorization required." User enters password "#aprovemorefee#" and submits. Dialog closes and fee update is applied.
- **Type:** e2e

### Case 28: Fee field edit with wrong authorization password
- **Input:** In the authorization dialog, enter an incorrect password and submit
- **Expected:** Error message "Invalid password" is displayed. The fee update is NOT applied. Dialog remains open for retry.
- **Type:** e2e

### Case 29: Empty search results show message
- **Input:** Search for a value that matches no orders (e.g., searchBy=ticket, searchValue="ZZZZZZ")
- **Expected:** Table shows "No orders found" message. Pagination shows "Page 1 of 0 (0 orders)".
- **Type:** e2e

### Case 30: Loading state during search
- **Input:** Trigger a search (may need network throttle to observe)
- **Expected:** Table shows a loading spinner or skeleton rows while the RPC call is pending. Toolbar buttons may be disabled during load.
- **Type:** e2e

### Case 31: Detail panel loading state
- **Input:** Click a table row (may need network throttle to observe)
- **Expected:** Detail panel shows a loading spinner while `orders.getById` is pending. On completion, detail is rendered.
- **Type:** e2e

### Case 32: Invoiced order fields are read-only
- **Input:** Select an invoiced order (status 600). Check all fields in the detail panel.
- **Expected:** All fields (ticket, fee, fee driver, extra miles, etc.) are read-only/disabled. No edit controls are interactive.
- **Type:** e2e

### Case 33: Create Order dialog — BK selection shows conditional fields
- **Input:** In the Create Order dialog, select BK "Catering"
- **Expected:** Catering Persons and Qty Meals fields become visible. Selecting BK "On-Demand" hides them.
- **Type:** e2e

### Case 34: Modify button disabled when no order selected
- **Input:** No order is selected in the table. Check the Modify button state.
- **Expected:** Modify, Delete, and Assign Driver buttons are disabled/grayed out.
- **Type:** e2e

### Case 35: Page initializes with today's date
- **Input:** Navigate to /orders fresh (no previous state)
- **Expected:** Date picker shows today's date (2026-03-31 or current date). Initial search uses today's date as filter.
- **Type:** e2e

## Edge Cases

- Auto-refresh during an active dialog (Create/Modify/Assign): the table should refresh in the background but the dialog should not be disrupted or closed
- Selecting an order that gets canceled by another user between click and detail load: the detail panel should still display the canceled order with its canceled status
- Very long establishment name or address truncation in table cells: should truncate with ellipsis and show full text on hover (title attribute)
- Search with special characters in searchValue (quotes, ampersand, etc.): must be safely transmitted via JSON-RPC without injection
- Page refresh (F5) should reset the store to default state (today's date, page 1)
- Multiple rapid clicks on different table rows: only the last clicked order's detail should be displayed (race condition handled by checking selectedOrderId matches the response)
- Modifying a field on the detail panel and immediately clicking another row: the pending update should complete before switching (or be debounced/canceled)
- Payment amount display should always show 2 decimal places (e.g., "$5.00" not "$5")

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
| 31 | pending | |
| 32 | pending | |
| 33 | pending | |
| 34 | pending | |
| 35 | pending | |

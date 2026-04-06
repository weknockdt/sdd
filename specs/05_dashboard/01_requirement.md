# Dashboard

## Status
- [ ] Requirement (this document)
- [ ] Design
- [ ] Implementation
- [ ] Tests

## Description

The dashboard module provides administrators and restaurant users with aggregated delivery and financial metrics over a configurable date range. Administrators see a full analytics view with filters for business kind, consortium, and establishment, along with interactive bar and pie charts rendered via Recharts. Restaurant users see the same metrics automatically scoped to their assigned establishments. Results are cached in Redis with a 60-second TTL to reduce database load on repeated queries, with cache invalidation triggered by order changes.

## Acceptance Criteria

- [ ] RPC method `dashboard.admin` accepts `fromDate`, `toDate`, and optional filter flags: `showAllBusinessKind`, `showAllConsortium`, `showAllEstablishment`, `consolidateConsortium`, `businessKindCode`, `consortiumId`, `establishmentId`
- [ ] `dashboard.admin` returns `totalDeliveries`: count of non-canceled orders in the date range matching filters
- [ ] `dashboard.admin` returns `ordersWithTip`: count of orders where tip > 0
- [ ] `dashboard.admin` returns `percentOrdersWithTip`: `(ordersWithTip / totalDeliveries) * 100`, rounded to 2 decimals
- [ ] `dashboard.admin` returns `totalTip`: sum of all tip values
- [ ] `dashboard.admin` returns `averageTip`: `totalTip / totalDeliveries`, rounded to 2 decimals
- [ ] `dashboard.admin` returns `averageTipOrdersWithTip`: `totalTip / ordersWithTip`, rounded to 2 decimals (0 if no tipped orders)
- [ ] `dashboard.admin` returns `totalFeeEstablishment`: sum of establishment fees across all orders
- [ ] `dashboard.admin` returns `averageFee`: `totalFeeEstablishment / totalDeliveries`, rounded to 2 decimals
- [ ] `dashboard.admin` returns `totalFeeDriver`: sum of driver fees
- [ ] `dashboard.admin` returns `totalFeeKK`: sum of platform (WeKnock) fees
- [ ] `dashboard.admin` returns `profitKK`: calculated platform profit (totalFeeKK minus costs)
- [ ] `dashboard.admin` returns `totalMiles`: sum of delivery miles
- [ ] `dashboard.admin` returns `totalAmount`: sum of order amounts
- [ ] `dashboard.admin` returns `byEstablishment`: array of per-establishment breakdowns, each containing all the above metrics plus `establishmentId` and `establishmentName`
- [ ] `dashboard.admin` is restricted to admin-role users; non-admin users receive `RpcError.forbidden`
- [ ] RPC method `dashboard.restaurant` accepts `fromDate` and `toDate` only
- [ ] `dashboard.restaurant` auto-scopes results to the authenticated user's assigned establishments
- [ ] `dashboard.restaurant` returns the same metric structure as `dashboard.admin` but without the `byEstablishment` breakdown
- [ ] Dashboard results are cached in Redis with key pattern `dashboard:{method}:{paramHash}` and TTL of 60 seconds
- [ ] Redis cache is invalidated (keys matching `dashboard:*` are deleted) when orders are created, updated, or canceled
- [ ] UI displays a date range picker for `fromDate` and `toDate`
- [ ] UI provides filter checkboxes: "Show all BusinessKind", "Show all Consortium", "Show all Establishment", "Consolidate Consortium", "Consolidate By Business Kind"
- [ ] UI provides an "Order by" dropdown with options: Deliveries, Amount
- [ ] UI provides "Show fields for graphics" checkboxes: Deliveries, Orders with tip, Percent orders with tip, Total tip, Average tip, Average tip (orders with tip), Total fee establishment, Average fee, Total fee driver, Total fee KK, Profit KK, Total miles, Total amount
- [ ] UI renders KPI cards row showing primary metrics (totalDeliveries, totalAmount, profitKK, totalTip)
- [ ] UI renders a BarChart (Recharts) showing selected metrics by establishment, ordered by the selected "Order by" field
- [ ] UI renders a PieChart (Recharts) showing fee distribution (feeEstablishment, feeDriver, feeKK)
- [ ] UI renders a data table with per-establishment rows and all metric columns
- [ ] UI provides a "Dashboard" button to refresh data
- [ ] UI provides a "Download XLS" button that exports the current dashboard data as XLSX
- [ ] UI provides a "View Chart" button to toggle chart visibility

## Constraints

- Admin access enforced at the RPC handler level via role check from JWT context; restaurant users may only call `dashboard.restaurant`
- Aggregation queries must use raw SQL with proper indexes and complete in under 2 seconds for up to 100,000 orders
- All monetary calculations performed server-side using `DECIMAL` column types; no floating-point arithmetic in application code
- Redis cache TTL is 60 seconds; cache key includes all filter parameters to prevent stale cross-filter results
- The `byEstablishment` array must be sorted by the requested "Order by" field (deliveries or amount) descending
- Chart rendering must handle up to 200 establishments without performance degradation

## Dependencies

- `specs/04_management/` — Management panel provides the financial context; dashboard extends the overview with detailed analytics
- `specs/03_orders_crud/` — Order data is the primary source for all dashboard aggregations
- `specs/02_establishments/` — Establishment lookup for per-establishment breakdown and restaurant user scoping
- `specs/02_consortium/` — Consortium filtering and consolidation options
- `specs/02_business_kind/` — Business kind filtering
- `specs/01_auth_middleware/` — JWT role extraction for admin/restaurant access control
- `specs/00_rpc_engine/` — RPC method registration, RpcContext, and RpcError
- `specs/00_redis/` — Redis client for caching dashboard results
- `specs/00_database/` — Prisma schema for order, establishment, consortium models

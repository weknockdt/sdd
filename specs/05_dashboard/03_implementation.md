# Dashboard — Implementation

## Status
`pending`

## Modified Files

| File | Status | Notes |
|------|--------|-------|
| `packages/server/src/dashboard/dashboard.service.ts` | pending | DashboardService: aggregate(), admin(), restaurant() |
| `packages/server/src/dashboard/dashboard.cache.ts` | pending | Redis cache wrapper for dashboard results |
| `packages/server/src/dashboard/dashboard.handlers.ts` | pending | RPC handlers with role checks and Zod validation |
| `packages/server/src/dashboard/index.ts` | pending | Barrel re-exports |
| `packages/server/src/index.ts` | pending | Register dashboard module with RPC engine |
| `packages/server/src/modules/orders/index.ts` | pending | Add dashboard cache invalidation on order mutations |
| `packages/shared/src/validation/dashboard.ts` | pending | Zod schemas for dashboard params |
| `packages/client/src/pages/dashboard/DashboardPage.tsx` | pending | Main dashboard page layout |
| `packages/client/src/pages/dashboard/DashboardFilters.tsx` | pending | Filter bar component |
| `packages/client/src/pages/dashboard/DashboardCharts.tsx` | pending | Recharts BarChart and PieChart |
| `packages/client/src/pages/dashboard/DashboardTable.tsx` | pending | Per-establishment data table |
| `packages/client/src/pages/dashboard/KpiCards.tsx` | pending | KPI card row |
| `packages/client/src/pages/dashboard/useDashboard.ts` | pending | React hooks for dashboard RPC |
| `packages/client/src/pages/dashboard/dashboardExport.ts` | pending | Client-side XLSX export |
| `packages/client/src/pages/dashboard/index.ts` | pending | Barrel file |
| `packages/client/src/router.tsx` | pending | Add dashboard route |

## Implementation Notes

### Step 1: Validation schemas
Create `packages/shared/src/validation/dashboard.ts` with Zod schemas for `dashboardAdminSchema` and `dashboardRestaurantSchema`.

### Step 2: Redis cache layer
Create `packages/server/src/dashboard/dashboard.cache.ts`:
- `get<T>(method, params)`: Build key as `dashboard:${method}:${md5(JSON.stringify(sortKeys(params)))}`, call `redis.get(key)`, parse JSON, return typed result or null.
- `set(method, params, data, ttlSeconds = 60)`: Build same key, call `redis.setex(key, ttlSeconds, JSON.stringify(data))`.
- `invalidateAll()`: Call `redis.keys('dashboard:*')` then `redis.del(...keys)` if any keys found. Use `SCAN` in production to avoid blocking on large key sets.

### Step 3: Dashboard service
Create `packages/server/src/dashboard/dashboard.service.ts`:
- `aggregate(whereClause, establishmentIds?)`: Core aggregation method using `prisma.$queryRaw`:
  ```sql
  SELECT
    o.establishmentId,
    e.name AS establishmentName,
    COUNT(*) AS totalDeliveries,
    SUM(CASE WHEN o.tip > 0 THEN 1 ELSE 0 END) AS ordersWithTip,
    ROUND(SUM(CASE WHEN o.tip > 0 THEN 1 ELSE 0 END) / COUNT(*) * 100, 2) AS percentOrdersWithTip,
    COALESCE(SUM(o.tip), 0) AS totalTip,
    ROUND(COALESCE(SUM(o.tip), 0) / COUNT(*), 2) AS averageTip,
    ROUND(COALESCE(SUM(o.tip), 0) / NULLIF(SUM(CASE WHEN o.tip > 0 THEN 1 ELSE 0 END), 0), 2) AS averageTipOrdersWithTip,
    COALESCE(SUM(o.fee), 0) AS totalFeeEstablishment,
    ROUND(COALESCE(SUM(o.fee), 0) / COUNT(*), 2) AS averageFee,
    COALESCE(SUM(o.feeDriver), 0) AS totalFeeDriver,
    COALESCE(SUM(o.feeKK), 0) AS totalFeeKK,
    COALESCE(SUM(o.feeKK), 0) AS profitKK,
    COALESCE(SUM(o.miles), 0) AS totalMiles,
    COALESCE(SUM(o.amount), 0) AS totalAmount
  FROM biz_order o
  JOIN biz_establishment e ON o.establishmentId = e.id
  WHERE o.status < 1000
    AND o.disabledAt IS NULL
    AND o.date >= ?
    AND o.date <= ?
    ${establishmentIds ? 'AND o.establishmentId IN (?)' : ''}
    ${businessKindCode ? 'AND o.businessKindCode = ?' : ''}
    ${consortiumId ? 'AND e.consortiumId = ?' : ''}
  GROUP BY o.establishmentId, e.name
  ```
- `admin(params)`:
  1. Check Redis cache, return if hit
  2. Build WHERE clause from filter flags: if `showAllBusinessKind` is false and `businessKindCode` is set, add BK filter; same pattern for consortium and establishment
  3. Call `aggregate()` to get per-establishment rows
  4. Sum all establishment rows into global totals for the top-level metrics
  5. Sort `byEstablishment` by requested order (deliveries or amount DESC)
  6. Store result in Redis cache
  7. Return `DashboardAdminResult`
- `restaurant(params, userEstablishmentIds)`:
  1. Check Redis cache
  2. Call `aggregate()` with `establishmentIds` filter set to the user's assigned establishments
  3. Sum rows into single result (no byEstablishment breakdown)
  4. Cache and return `DashboardRestaurantResult`

### Step 4: RPC handlers
Create `packages/server/src/dashboard/dashboard.handlers.ts`:
- `adminHandler`: Wrapped with `requireAdmin()`. Validate with `dashboardAdminSchema`. Call `service.admin()`.
- `restaurantHandler`: Check `ctx.user.role` is `restaurant` or `admin`. Extract user's establishment IDs from `ctx.user.establishments`. Validate with `dashboardRestaurantSchema`. Call `service.restaurant()`.

### Step 5: Register module
In `packages/server/src/index.ts`:
```typescript
import { adminHandler, restaurantHandler } from './dashboard/dashboard.handlers';
engine.registerModule('dashboard', {
  admin: adminHandler,
  restaurant: restaurantHandler,
});
```

### Step 6: Cache invalidation in order module
In `packages/server/src/modules/orders/index.ts`, after order create/update/cancel operations:
```typescript
import { dashboardCache } from '../dashboard/dashboard.cache';
// After successful order mutation:
dashboardCache.invalidateAll().catch(err => logger.error('Dashboard cache invalidation failed', err));
```

### Step 7: Client hooks
Create `packages/client/src/pages/dashboard/useDashboard.ts`:
- `useDashboardAdmin(params)`: Calls `dashboard.admin` RPC, manages loading/error/data state
- `useDashboardRestaurant(params)`: Calls `dashboard.restaurant` RPC
- Both hooks re-fetch when params change (useEffect dependency)

### Step 8: Client components
- `KpiCards.tsx`: Row of 4 cards using TailwindCSS grid. Each card shows metric label, value (formatted with toLocaleString), and an icon.
- `DashboardFilters.tsx`: Date range pickers (input type="date"), checkbox group for show-all/consolidate flags, select dropdown for "Order by", checkbox group for chart field selection.
- `DashboardCharts.tsx`:
  - `<ResponsiveContainer>` wrapping a `<BarChart>` with dynamic `<Bar>` elements based on selected chart fields. X-axis = establishment name, Y-axis = metric values.
  - `<ResponsiveContainer>` wrapping a `<PieChart>` with 3 slices: feeEstablishment, feeDriver, feeKK. Custom tooltip and legend.
- `DashboardTable.tsx`: HTML table with sticky header. Columns for establishment name + all metrics. Rows from `byEstablishment` array. Sortable by clicking column headers.
- `DashboardPage.tsx`: Orchestrates all components. Manages filter state, calls useDashboard hook, passes data down.

### Step 9: Client-side export
Create `packages/client/src/pages/dashboard/dashboardExport.ts`:
```typescript
import * as XLSX from 'xlsx';
export function exportDashboardXlsx(data: EstablishmentMetrics[], filename: string): void {
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Dashboard');
  XLSX.writeFile(wb, filename);
}
```

### Step 10: Route registration
In `packages/client/src/router.tsx`, add dashboard route. Admin users see full DashboardPage; restaurant users see the same page but the useDashboard hook calls `dashboard.restaurant` instead of `dashboard.admin`, and filter controls are hidden.

### Step 11: Validate
- Run `npx tsc --noEmit` to confirm all types compile
- Test admin dashboard with seed data across multiple establishments
- Test restaurant dashboard scoping
- Verify Redis cache hit/miss behavior
- Verify cache invalidation on order changes

## Changelog

# Dashboard — Design

## Technical Decisions

**Raw SQL aggregation for dashboard metrics**
The dashboard uses `prisma.$queryRaw` with aggregate SQL (COUNT, SUM, CASE WHEN) rather than loading orders into memory. This is critical for performance with datasets up to 100K orders. The query groups by establishment and computes all metrics in a single pass. Conditional aggregation (`SUM(CASE WHEN tip > 0 THEN 1 ELSE 0 END)`) avoids multiple queries for derived metrics like ordersWithTip. Percentage and average calculations are performed in SQL to minimize data transfer.

**Redis caching with parameter-based key hashing**
Dashboard results are cached in Redis using a key pattern `dashboard:{method}:{md5(JSON.stringify(sortedParams))}` with a 60-second TTL. The parameter hash ensures that different filter combinations get separate cache entries while identical queries hit the cache. Cache invalidation uses a wildcard delete (`dashboard:*`) triggered by order create/update/cancel hooks in the order module. The 60-second TTL provides a fallback expiry even if invalidation is missed.

**Separate admin and restaurant endpoints**
Rather than a single endpoint with dynamic scoping, `dashboard.admin` and `dashboard.restaurant` are separate RPC methods. This makes the role boundary explicit: admin gets all filters and the byEstablishment breakdown, while restaurant auto-scopes to the user's establishments with no filter overrides. The underlying aggregation logic is shared via a single `DashboardService.aggregate()` method that accepts an optional establishment filter.

**Client-side chart field selection**
The "Show fields for graphics" checkboxes control which data series appear on the Recharts charts. This filtering happens entirely client-side by toggling which `dataKey` props are passed to the chart components. The full dataset is always returned from the server; the field selection only controls visualization. This avoids unnecessary RPC calls when toggling chart fields.

**Client-side XLSX export for dashboard data**
The "Download XLS" button on the dashboard exports the current data table using SheetJS (xlsx) client-side. Unlike the reports module which does server-side export for large datasets, dashboard data is already loaded in the client and is typically small (one row per establishment, max ~200 rows), making client-side generation appropriate and avoiding a round-trip.

## Interfaces

```typescript
// packages/server/src/dashboard/dashboard.service.ts

export interface DashboardAdminParams {
  fromDate: string;
  toDate: string;
  showAllBusinessKind?: boolean;
  showAllConsortium?: boolean;
  showAllEstablishment?: boolean;
  consolidateConsortium?: boolean;
  businessKindCode?: number;
  consortiumId?: number;
  establishmentId?: number;
}

export interface DashboardRestaurantParams {
  fromDate: string;
  toDate: string;
}

export interface DashboardMetrics {
  totalDeliveries: number;
  ordersWithTip: number;
  percentOrdersWithTip: number;
  totalTip: number;
  averageTip: number;
  averageTipOrdersWithTip: number;
  totalFeeEstablishment: number;
  averageFee: number;
  totalFeeDriver: number;
  totalFeeKK: number;
  profitKK: number;
  totalMiles: number;
  totalAmount: number;
}

export interface EstablishmentMetrics extends DashboardMetrics {
  establishmentId: number;
  establishmentName: string;
}

export interface DashboardAdminResult extends DashboardMetrics {
  byEstablishment: EstablishmentMetrics[];
}

export interface DashboardRestaurantResult extends DashboardMetrics {}

export interface DashboardService {
  admin(params: DashboardAdminParams): Promise<DashboardAdminResult>;
  restaurant(params: DashboardRestaurantParams, userEstablishmentIds: number[]): Promise<DashboardRestaurantResult>;
}

// packages/server/src/dashboard/dashboard.handlers.ts

import { RpcHandler } from '../rpc/engine';

export const adminHandler: RpcHandler;
export const restaurantHandler: RpcHandler;

// Registration: engine.registerModule('dashboard', { admin, restaurant })
```

```typescript
// packages/server/src/dashboard/dashboard.cache.ts

export interface DashboardCache {
  get<T>(method: string, params: Record<string, unknown>): Promise<T | null>;
  set(method: string, params: Record<string, unknown>, data: unknown, ttlSeconds?: number): Promise<void>;
  invalidateAll(): Promise<void>;
}
```

```typescript
// packages/shared/src/validation/dashboard.ts

import { z } from 'zod';

export const dashboardAdminSchema = z.object({
  fromDate: z.string().datetime(),
  toDate: z.string().datetime(),
  showAllBusinessKind: z.boolean().optional(),
  showAllConsortium: z.boolean().optional(),
  showAllEstablishment: z.boolean().optional(),
  consolidateConsortium: z.boolean().optional(),
  businessKindCode: z.number().int().optional(),
  consortiumId: z.number().int().positive().optional(),
  establishmentId: z.number().int().positive().optional(),
});

export const dashboardRestaurantSchema = z.object({
  fromDate: z.string().datetime(),
  toDate: z.string().datetime(),
});
```

```typescript
// packages/client/src/pages/dashboard/DashboardPage.tsx

export interface DashboardPageProps {}

// Layout:
// - Header: "Dashboard" title with "Dashboard" (refresh), "Download XLS", "View Chart" buttons
// - Filter bar: date range picker, filter checkboxes (Show all BK/Consortium/Establishment,
//   Consolidate Consortium, Consolidate By BK), Order by dropdown (Deliveries/Amount)
// - KPI cards row: 4 cards showing totalDeliveries, totalAmount, profitKK, totalTip
// - Charts section (toggleable via "View Chart"):
//   - "Show fields for graphics" checkboxes to select which metrics appear on charts
//   - BarChart by establishment with selected metrics
//   - PieChart showing fee distribution (feeEstablishment, feeDriver, feeKK)
// - Data table: rows per establishment with all metric columns, sortable by "Order by" selection
```

## File Structure

| File | Action | Description |
|------|--------|-------------|
| `packages/server/src/dashboard/dashboard.service.ts` | create | DashboardService: aggregate(), admin(), restaurant() with raw SQL aggregation |
| `packages/server/src/dashboard/dashboard.cache.ts` | create | Redis cache wrapper: get, set, invalidateAll for dashboard results |
| `packages/server/src/dashboard/dashboard.handlers.ts` | create | RPC handlers: adminHandler (admin-only), restaurantHandler (restaurant-scoped) |
| `packages/server/src/dashboard/index.ts` | create | Barrel file re-exporting service, handlers, cache, and types |
| `packages/server/src/index.ts` | modify | Register dashboard module with RPC engine |
| `packages/server/src/modules/orders/index.ts` | modify | Add cache invalidation hook on order create/update/cancel |
| `packages/shared/src/validation/dashboard.ts` | create | Zod schemas for dashboard RPC params |
| `packages/client/src/pages/dashboard/DashboardPage.tsx` | create | Main dashboard page with filters, KPI cards, charts, data table |
| `packages/client/src/pages/dashboard/DashboardFilters.tsx` | create | Filter bar component with checkboxes, dropdowns, date range |
| `packages/client/src/pages/dashboard/DashboardCharts.tsx` | create | BarChart and PieChart components using Recharts |
| `packages/client/src/pages/dashboard/DashboardTable.tsx` | create | Data table showing per-establishment metrics |
| `packages/client/src/pages/dashboard/KpiCards.tsx` | create | KPI card row component for primary metrics |
| `packages/client/src/pages/dashboard/useDashboard.ts` | create | React hooks for dashboard RPC calls and state management |
| `packages/client/src/pages/dashboard/dashboardExport.ts` | create | Client-side XLSX export using SheetJS |
| `packages/client/src/pages/dashboard/index.ts` | create | Barrel file for dashboard page components |
| `packages/client/src/router.tsx` | modify | Add dashboard route (admin gets full view, restaurant gets scoped view) |

## Discarded Alternatives

**Real-time WebSocket push for dashboard updates**
Pushing dashboard updates via WebSocket whenever order data changes was considered. This was rejected because dashboard data is inherently a snapshot aggregation over a date range, not a real-time feed. The added complexity of maintaining WebSocket subscriptions per filter combination, managing connection state, and handling reconnections outweighs the benefit. The 60-second Redis cache with manual refresh provides a simpler and sufficient UX.

**Server-side chart rendering (e.g., Chart.js on Canvas in Node)**
Generating chart images server-side for PDF export or email embedding was considered. This was rejected because Recharts handles all chart rendering client-side, the dashboard is interactive (field selection, hover tooltips), and server-side rendering would require a Canvas dependency in Node.js. If chart images are needed for reports, the reports module handles PDF generation independently.

**Single unified dashboard endpoint with role-based response shaping**
A single `dashboard.get` method that returns different fields based on the caller's role was considered. This was rejected because it conflates two distinct use cases (admin analytics vs restaurant self-service), makes the API contract ambiguous (callers cannot know what fields to expect), and complicates authorization logic within a single handler.

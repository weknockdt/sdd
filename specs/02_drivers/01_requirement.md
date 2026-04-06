# Drivers — GPS Tracking & Route Management

## Status
- [ ] Requirement (this document)
- [ ] Design
- [ ] Implementation
- [ ] Tests

## Description

Drivers are system users whose group has `role = 'driver'`. This module extends the user system with GPS position tracking and route management capabilities. Driver positions are recorded as timestamped latitude/longitude entries, enabling real-time location display and historical position queries. Routes represent named delivery assignments with status tracking. The UI provides a driver list with an integrated Google Maps view showing live driver positions as map markers, plus route management and position history views.

## Acceptance Criteria

- [ ] `drivers.search` returns all active driver users, optionally filtered by `search` string (name) and/or `zoneId` (delivery zone)
- [ ] `drivers.getById` returns a single driver with their person details, group, and latest position
- [ ] `drivers.updatePosition` records a new GPS position for a driver user (creates a `biz_driver_position` record)
- [ ] `drivers.getPositions` returns position history for a driver within a date range (`from` and `to` timestamps)
- [ ] `drivers.assignRoute` creates a new route assignment for a driver with a name and default status `active`
- [ ] `drivers.getRoutes` returns all routes for a driver ordered by creation date descending
- [ ] The position record includes `userId`, `latitude`, `longitude`, and `createdAt` timestamp
- [ ] The route record includes `userId`, `name`, `status`, `extraData`, and audit fields
- [ ] The UI displays a list of drivers with columns: name, group, zone, last known position time
- [ ] The UI includes a Google Maps view showing driver positions as markers with driver name labels
- [ ] The UI supports clicking a driver marker to view driver details and position history
- [ ] Drivers are filtered from `sys_user` records where the associated group has `role = 'driver'`
- [ ] Position updates can come from driver mobile clients via authenticated RPC calls
- [ ] All management operations (assignRoute) require admin role; updatePosition requires driver or admin role
- [ ] getPositions and getRoutes require admin role or the requesting user's own data

## Constraints

- The `biz_driver_position` table is append-only; positions are never updated or deleted
- Position records can grow large over time; `getPositions` must require `from` and `to` date range filters to prevent unbounded queries
- The `from` and `to` range must not exceed 7 days to prevent excessive data retrieval
- Latitude must be between -90 and 90; longitude must be between -180 and 180
- The `biz_driver_route` table uses standard audit fields and soft-disable pattern
- Route `status` field accepts values: `active`, `completed`, `cancelled`
- Google Maps JavaScript API key must be configured as `VITE_GOOGLE_MAPS_API_KEY`
- Driver search by `zoneId` filters users whose linked establishments belong to the specified delivery zone

## Dependencies

- `specs/02_users/` — Provides the `sys_user` and `sys_person` models; drivers are users with driver group role
- `specs/02_delivery_zones/` — Provides delivery zone reference for filtering drivers by zone
- `specs/01_auth_middleware/` — Enforces role-based access on driver RPC methods
- `specs/00_database/` — Provides `DriverPosition` and `DriverRoute` Prisma models
- `specs/00_rpc_engine/` — Provides RPC method registration and handler types

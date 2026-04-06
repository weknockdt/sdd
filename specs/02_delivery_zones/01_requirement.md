# Delivery Zones — CRUD

## Status
- [ ] Requirement (this document)
- [ ] Design
- [ ] Implementation
- [ ] Tests

## Description

Delivery zones define the geographic areas where the company operates. Each zone has a name, an address, and an optional GeoJSON polygon that describes its boundary. Administrators manage zones through a dedicated page that includes a Google Maps polygon editor for visually drawing and editing zone boundaries. Zones are referenced by establishments, orders, and driver assignments to determine coverage area, fee calculations, and route planning.

## Acceptance Criteria

- [ ] `deliveryZones.search` returns all active delivery zones, optionally filtered by a `search` string matching name or address
- [ ] `deliveryZones.create` creates a new zone with `name`, `address`, and optional `polygon` (GeoJSON format)
- [ ] `deliveryZones.update` updates an existing zone's `name`, `address`, or `polygon` by `id`
- [ ] `deliveryZones.disable` soft-disables a zone by setting `disabledAt` and `disabledBy`
- [ ] The polygon field accepts valid GeoJSON Polygon geometry (`{ type: "Polygon", coordinates: [...] }`)
- [ ] Invalid GeoJSON in the polygon field is rejected with a validation error
- [ ] The UI displays a list of delivery zones with columns: name, address, polygon status (has/none)
- [ ] The UI provides a Google Maps integration where users can draw or edit a polygon for each zone
- [ ] The UI provides Add, Edit, and Disable actions following the standard catalog page pattern
- [ ] Search input filters zones by name or address as the user types
- [ ] Disabled zones are excluded from search results by default
- [ ] All create/update/disable operations require admin role

## Constraints

- The `polygon` field is stored as a JSON column in MySQL (`Json?` in Prisma); it is not a MySQL spatial type
- GeoJSON polygons must follow the RFC 7946 spec: coordinates are `[longitude, latitude]` pairs, the first and last coordinate must be identical (closed ring)
- Google Maps JavaScript API key must be configured as an environment variable (`VITE_GOOGLE_MAPS_API_KEY`)
- The `DeliveryZone` model currently has no `disabledAt`/`disabledBy` fields; these must be added via schema migration
- Zone names do not need to be unique (multiple zones can share a name, e.g., "Miami-Dade North" and "Miami-Dade South")

## Dependencies

- `specs/01_auth_middleware/` — Enforces admin-only access on all deliveryZones RPC methods
- `specs/00_database/` — Provides the `DeliveryZone` Prisma model (`biz_delivery_zone` table)
- `specs/00_rpc_engine/` — Provides RPC method registration and handler types

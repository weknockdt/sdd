# Audit Log

## Status
- [ ] Requirement (this document)
- [ ] Design
- [ ] Implementation
- [ ] Tests

## Description

The audit module provides administrators with a searchable history of entity changes and system events. Every modification to key entities (orders, invoices, payments, adjustments) is recorded in `sys_audit_log` with before/after JSON snapshots, enabling full traceability. System events are recorded in `sys_event_log`. The UI presents audit data as a timeline dialog accessible from order detail, management panel, and entity views, with JSON diff visualization showing exactly what changed.

## Acceptance Criteria

- [ ] RPC method `audit.search` accepts optional `entityType`, `entityId`, `userId`, `fromDate`, `toDate`, `page`, `pageSize`
- [ ] `audit.search` returns paginated results: `{ items: AuditEntry[], total: number, page: number, pageSize: number }`
- [ ] `audit.search` filters by `entityType` (e.g., "order", "invoice", "payment", "adjustment")
- [ ] `audit.search` filters by `entityId` to show all changes for a specific record
- [ ] `audit.search` filters by `userId` to show all changes made by a specific user
- [ ] `audit.search` filters by date range (`fromDate`, `toDate`) on the audit entry timestamp
- [ ] `audit.search` returns entries ordered by `createdAt` DESC (newest first)
- [ ] Each audit entry contains: `id`, `entityType`, `entityId`, `action`, `userId`, `userName`, `beforeData` (JSON), `afterData` (JSON), `createdAt`
- [ ] RPC method `audit.getByEntity` accepts `entityType` and `entityId` and returns all audit entries for that specific entity ordered by `createdAt` DESC
- [ ] Audit entries are automatically created when orders are canceled (legacy event: `#SUCCESS_ORDER_CANCELED#`)
- [ ] Audit entries are automatically created when order driver is changed (legacy event: `#SUCCESS_ORDER_CHANGED_DRIVER#`)
- [ ] Audit entries are automatically created when order compensation is changed (legacy event: `#SUCCESS_ORDER_COMPENSATION_CHANGED#`)
- [ ] Audit entries are automatically created when order person quantity is changed (legacy event: `#SUCCESS_ORDER_CHANGED_PERSON_QUANTITY#`)
- [ ] Audit entries capture the full before-state and after-state of the modified entity as JSON
- [ ] System events are logged in `sys_event_log` with: `eventType`, `entityType`, `entityId`, `userId`, `metadata` (JSON), `createdAt`
- [ ] UI provides an AuditDialog (modal) showing a vertical timeline of changes for an entity
- [ ] AuditDialog displays before/after data as a JSON diff with additions highlighted in green and removals highlighted in red
- [ ] AuditDialog shows the user who made each change and the timestamp
- [ ] AuditDialog is accessible from order detail view via an "Audit History" button
- [ ] AuditDialog is accessible from management panel entity views
- [ ] All audit RPC methods are restricted to admin-role users only
- [ ] Non-admin users receive `RpcError.forbidden` when calling audit methods

## Constraints

- Audit log writes must not block the primary operation; use asynchronous insertion (fire-and-forget with error logging) or post-transaction hooks
- `sys_audit_log` table must be indexed on `(entityType, entityId)` and `(userId)` and `(createdAt)` for efficient querying
- `beforeData` and `afterData` stored as JSON columns; maximum size 64KB per field
- Pagination defaults: `page=1`, `pageSize=50`, maximum `pageSize=200`
- JSON diff rendering is client-side only; the server returns raw before/after JSON objects
- Audit entries are immutable: no update or delete operations are exposed via RPC
- Audit search must return results in under 1 second for up to 500,000 audit entries with proper indexing

## Dependencies

- `specs/03_orders_crud/` — Order mutations trigger audit entry creation
- `specs/03_order_workflow/` — Order status transitions (cancel, driver change) are audited events
- `specs/04_invoices/` — Invoice mutations may trigger audit entries
- `specs/04_payments/` — Payment mutations may trigger audit entries
- `specs/04_adjustments/` — Adjustment mutations may trigger audit entries
- `specs/01_auth_middleware/` — JWT context provides userId for audit entry attribution
- `specs/00_rpc_engine/` — RPC method registration, RpcContext, and RpcError
- `specs/00_database/` — Prisma schema for sys_audit_log and sys_event_log tables

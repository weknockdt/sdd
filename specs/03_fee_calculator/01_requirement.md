# Fee Calculator Engine

## Status
- [ ] Requirement (this document)
- [ ] Design
- [ ] Implementation
- [ ] Tests

## Description

The fee calculator is the most critical business logic module in WeKnock Finances v2, porting the fee calculation engine from the legacy CNOrdersAdminDesktopController.java (4800 lines) into a clean, testable TypeScript service. Given an order and its establishment's billing configuration, the calculator computes all fee components: the establishment fee (feeOrder), the driver fee (feeOrderDriver), extra miles charges, out-of-town surcharges, catering person/brake-based fees, driver compensation with minimum earning guarantee, and the platform commission (feeKK). The calculator handles four distinct business kind algorithms (On-Demand 100, Exclusive 200, Catering 300, On-Route 400) and produces an OrderFinances JSON object that is stored on the order record.

## Acceptance Criteria

- [ ] Function `calculateFees(order, billingConfig)` accepts an order with its establishment billing config and returns a complete `OrderFinances` object
- [ ] **Business Kind 100/200 (On-Demand/Exclusive):** `feeOrder` equals `config.fee` by default, `config.feeOnline` if payment is online, or `config.feeReposition` if order is a reposition
- [ ] **Business Kind 100/200:** `feeOrderDriver` equals `config.feeDriver`
- [ ] **Business Kind 100/200:** Extra miles establishment = `extraMilesEstablishment * config.extraMilesEstablishmentPrice`; extra miles driver = `extraMilesDriver * config.extraMilesDriverPrice`
- [ ] **Business Kind 100/200:** `feeOrder` includes the extra miles establishment amount added to the base fee
- [ ] **Business Kind 100/200:** `feeOrderDriver` includes the extra miles driver amount added to the base fee
- [ ] **Business Kind 300 (Catering) — Person-based:** When person-based pricing is active, `feeOrder = config.feeCateringPerson + (qtyOrdered - config.configuredQty) * config.personAdditional`
- [ ] **Business Kind 300 (Catering) — Brake-based:** When brake-based pricing is active, the system finds the matching amount range in the brake table and uses `feeBrake` for the establishment fee and `feeDriverBrake` for the driver fee
- [ ] **Business Kind 300 (Catering) — Brake-based out of range:** When the order amount falls outside all configured brake ranges, percentage-based fees are applied instead
- [ ] **Business Kind 300 (Catering):** `feeDriverBase = config.feeDriverMinimum` when the order is marked as `orderFixed`
- [ ] **Business Kind 400 (On-Route):** `feeOrder = config.fee + extraMilesAmount`
- [ ] **Business Kind 400 (On-Route) — Out-of-town surcharge:** When `orderMiles > config.distanceOutTown`, `factor = ceil((orderMiles - distanceOutTown) / distanceOutTown)` and `feeOutTown = factor * config.feeOutTown`
- [ ] **Compensation (Business Kind 300/400 with orderFixed):** `feeTemp = feeDriverBase + totalTips`; if `feeTemp < config.minimumEarning` then `compensation = config.minimumEarning - feeTemp`
- [ ] **Compensation:** `feeOrderDriver = feeDriverBase + compensation + extraMilesDriverAmount`
- [ ] **Platform commission:** `feeKK = feeOrder - feeOrderDriver` is always computed as the final step
- [ ] The calculator is a pure function with no database access — all required data is passed as parameters
- [ ] All monetary calculations use 2-decimal precision with `Math.round(value * 100) / 100` to avoid floating-point drift
- [ ] The calculator returns sensible defaults (zero fees) when billing config fields are missing or null

## Constraints

- The calculator must be a pure function: no database calls, no side effects, no external dependencies beyond the input parameters
- All monetary values must be rounded to 2 decimal places at each intermediate calculation step to match legacy Java behavior (which used `BigDecimal.setScale(2, RoundingMode.HALF_UP)`)
- The brake table for Catering must be sorted by amount range; the first matching range is used (legacy behavior)
- The calculator must handle null/undefined billing config values gracefully, defaulting to 0 for missing numeric fields
- Performance: calculation must complete in under 10ms for any input (it is called during order review)
- The OrderFinances output shape must match the legacy `finances` JSON column structure exactly for backward compatibility with existing orders

## Dependencies

- `specs/03_orders_crud/` — Provides the order data model and the OrderFinances interface stored on `biz_delivery_order.finances`
- `specs/02_establishments/` — Provides the establishment billing config JSON structure that contains fee rates, brake tables, and extra miles pricing per business kind

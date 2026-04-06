# WeKnock Finances v2

## Description

WeKnock Finances v2 is a modern web-based financial management platform for delivery logistics operations. It replaces a legacy Java/ZK Framework system with a TypeScript-based architecture using JSON-RPC 2.0, real-time capabilities, and advanced AI integration. The platform manages the complete financial lifecycle of delivery orders — from creation through fee calculation, invoicing, payment processing, and payroll — serving administrators, restaurant establishments, and delivery drivers across the Miami-Dade operational area.

## Core Problem

The current system is built on ZK Framework 7 (2013-era Java web framework) with direct JDBC SQL queries, no connection pooling, SQL injection vulnerabilities, hardcoded credentials, no test coverage, and a monolithic architecture that makes changes risky and slow. The fee calculation engine — the most critical piece of business logic — is embedded in 4,800-line controller files mixing UI, business logic, and data access. The system cannot scale, cannot be maintained safely, and cannot integrate modern capabilities like AI-powered financial analysis or real-time operations tracking.

## Target Users

- **Admin (Administrators, Dispatchers, HR, Business Managers)** — Full access to all modules. They manage the entire operation: review orders, generate invoices, process payments, configure establishments, assign drivers to zones, run financial reports, and use AI tools for anomaly detection and optimization. Super-admins additionally access the dashboard and management panels.

- **Restaurant (Establishment users)** — Limited access to view and manage orders for their specific establishment(s). They see their order queue, can track delivery status, and access reports scoped to their business.

- **Driver (Delivery personnel)** — Access to their assigned orders. In the future, real-time GPS tracking of their position feeds into the system for route optimization and live delivery maps.

## Key User Flows

1. **Order Lifecycle Management** — An admin creates a delivery order specifying the establishment, destination, customer, and business kind (On-Demand, Exclusive, Catering, or On-Route). The system calculates fees based on the establishment's billing configuration, business kind rules, extra miles, and out-of-town surcharges. A driver is assigned. Payments and tips are recorded. The order is reviewed (status 400→500), which locks the fee calculation, and eventually invoiced (500→600), which creates the payroll record and prevents further modification.

2. **Fee Calculation Engine** — When an order is reviewed, the system calculates establishment fees, driver fees, KK platform commission, and driver compensation based on complex rules that vary by business kind. Catering orders use either person-based pricing or brake-based (amount range) pricing. On-Route orders add out-of-town surcharges based on distance thresholds. The driver compensation system ensures minimum earning guarantees by calculating the gap between base fee + tips and the minimum earning threshold.

3. **Invoice & Payment Processing** — An admin generates invoices for an establishment covering a date range. The invoice aggregates all reviewed orders, summing amounts, fees, platform fees (FeeOdin), tips, and SquareUp charges. The balance tracks what's owed. Payments are applied to invoices with split payment method support (cash, card, check, Zelle, etc.), and each payment cascades to update the invoice balance. When balance reaches zero, the invoice is marked as paid.

4. **Financial Adjustments** — Admins create adjustments (additional charges or discounts) for drivers or establishments. Adjustments link to an adjustment concept (predefined template with default amount), can be business-kind-specific, and support hourly driver adjustments. Once an adjustment is invoiced or included in payroll, it becomes immutable.

5. **AI-Powered Financial Intelligence** — Admins use AI tools to detect anomalies in order data (unusual fees, suspicious amounts), generate financial summaries, analyze trends over time, optimize fee structures across establishments, evaluate driver performance, and process ticket/receipt images via OCR. A conversational assistant answers questions about the financial data in natural language.

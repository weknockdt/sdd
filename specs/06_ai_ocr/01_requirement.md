# AI OCR Receipt Scanning

## Status
- [ ] Requirement (this document)
- [ ] Design
- [ ] Implementation
- [ ] Tests

## Description

The AI OCR module enables users to extract structured data from receipt and ticket images using Claude's vision capabilities. Users upload or drag-and-drop an image of a receipt, the system sends it to Claude for extraction, and receives back structured JSON with line items, totals, date, ticket number, and payment method. When an order ID is provided, the system automatically compares the extracted total against the order's recorded amount and flags discrepancies exceeding 5%. This eliminates manual data entry from physical receipts and provides a verification tool for order amounts.

## Acceptance Criteria

- [ ] RPC method `ai.ocr` accepts `imageBase64` (required string), `mimeType` (required string), and `orderId` (optional number)
- [ ] `ai.ocr` sends the image to Claude's vision API and returns structured extracted data: `{ items: [{ name, quantity, price }], subtotal, tax, total, date, ticketNumber, paymentMethod }`
- [ ] Supported mime types: `image/png`, `image/jpeg`, `image/webp`
- [ ] Unsupported mime types are rejected with a validation error
- [ ] Maximum image size is 10MB; larger images are rejected with a clear error message
- [ ] When `orderId` is provided, the system fetches the order from the database and compares `extractedTotal` against `order.finances.business.amount`
- [ ] Discrepancies exceeding 5% between extracted total and order amount are flagged as warnings in the response
- [ ] The response includes a `warnings[]` array listing any discrepancies or extraction confidence issues
- [ ] The response includes an `extractionConfidence` score between 0 and 1
- [ ] UI provides an `OCRUpload` component with drag-and-drop area and file picker button
- [ ] UI shows an image preview after file selection
- [ ] UI provides a "Scan" button to trigger OCR processing
- [ ] UI displays extracted fields in an editable form after successful extraction
- [ ] UI provides an "Apply to Order" button (visible only when orderId context exists) to auto-fill order fields with extracted data
- [ ] Only users with `admin` role can call `ai.ocr`

## Constraints

- Claude API model: `claude-sonnet-4-20250514` with vision support, `max_tokens: 1000`
- Accepted image formats: PNG, JPEG, WebP only (matching Claude's vision support)
- Maximum image payload: 10MB base64-encoded (aligned with Express body-parser limit)
- The base64 string must not include the `data:` URI prefix — the client strips it before sending
- Discrepancy threshold: 5% (configurable constant, not hardcoded in business logic)
- API key sourced from `ANTHROPIC_API_KEY` environment variable via the shared lazy client from `06_ai_analysis`

## Dependencies

- `specs/06_ai_analysis/` — Shared Claude client singleton (`getClaudeClient`) and AI module registration
- `specs/03_orders_crud/` — Order lookup for orderId-based validation
- `specs/00_rpc_engine/` — RPC method registration, RpcContext, and RpcError
- `specs/00_database/` — Prisma client for order queries
- `specs/01_auth_middleware/` — Role-based access control (admin only)

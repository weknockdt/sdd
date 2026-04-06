# Communications

## Status
- [ ] Requirement (this document)
- [ ] Design
- [ ] Implementation
- [ ] Tests

## Description

The communications module provides external messaging integrations for email, SMS, and push notifications, replacing the legacy system's communication capabilities. Administrators send transactional emails via SendGrid (order confirmations, invoice delivery, payment confirmations, password resets), SMS messages via a custom gateway with session-based authentication, and push notifications to users. An admin-only configuration page allows managing email sender settings (from name, from email, reply-to address), testing email delivery, and monitoring SMS gateway connectivity status.

## Acceptance Criteria

- [ ] RPC method `communications.sendEmail({ to, subject, body, templateId? })` sends an email via SendGrid and returns `{ messageId, status }`
- [ ] `communications.sendEmail` uses `@sendgrid/mail` package with API key from `SENDGRID_API_KEY` environment variable
- [ ] When `templateId` is provided, `sendEmail` uses a SendGrid dynamic template with template data passed in `body` as a JSON object
- [ ] When `templateId` is omitted, `sendEmail` sends a plain HTML email with `body` as the HTML content
- [ ] `communications.sendEmail` uses the configured sender settings (fromName, fromEmail, replyTo) stored in the database
- [ ] RPC method `communications.sendSms({ phone, message })` sends an SMS via the external gateway and returns `{ success, gatewayResponse }`
- [ ] SMS gateway integration authenticates via session: the service first calls the gateway's auth endpoint with `SMS_GATEWAY_API_KEY` credentials, obtains a session token, then sends the SMS using that token
- [ ] SMS gateway session tokens are cached in Redis with a TTL matching the gateway's session expiry (default 30 minutes)
- [ ] If the SMS send fails due to an expired session, the service re-authenticates and retries once
- [ ] RPC method `communications.sendPush({ userId, title, body })` stores the notification in a `notifications` table and returns `{ notificationId }` (web push delivery is a future extension)
- [ ] RPC method `communications.getEmailConfig()` returns the current email configuration: `{ fromName, fromEmail, replyTo }`
- [ ] RPC method `communications.updateEmailConfig({ fromName, fromEmail, replyTo })` updates the email sender settings in the database
- [ ] All `communications.*` methods require admin role except `sendPush` which also allows system-level calls (no user context)
- [ ] Email templates supported: `order_confirmation`, `invoice_delivery`, `payment_confirmation`, `password_reset`
- [ ] The CommunicationsPage (admin only) displays an email configuration form with fields: From Name, From Email, Reply-To
- [ ] The CommunicationsPage provides a "Send Test Email" button that sends a test email to the admin's own address
- [ ] The CommunicationsPage displays an SMS gateway status indicator: green if the gateway is reachable and authenticated, red if unreachable
- [ ] The CommunicationsPage displays a log of recent communications (last 50 emails and SMS) with timestamp, recipient, type, and status

## Constraints

- SendGrid API key must never be logged or returned in RPC responses
- Email sending must be non-blocking: the RPC method returns after SendGrid accepts the request, not after delivery confirmation
- SMS gateway URL and API key are configured via `SMS_GATEWAY_URL` and `SMS_GATEWAY_API_KEY` environment variables
- SMS gateway authentication follows a session-based pattern: POST to `{SMS_GATEWAY_URL}/auth` with `{ operator, password }` returns a session token
- SMS send calls POST to `{SMS_GATEWAY_URL}/send` with `{ session, phone, message }`
- Push notification delivery via web push service workers is out of scope for this phase; notifications are stored in the database only
- All communication attempts (success or failure) must be logged in a `communication_log` table for audit purposes
- Email validation: `to` must be a valid email format; `phone` must match E.164 format (e.g., +1234567890)
- The email configuration is stored as key-value pairs in a `sys_config` table (keys: `email_from_name`, `email_from_email`, `email_reply_to`)

## Dependencies

- `specs/01_auth_middleware/` -- JWT role extraction for admin-only access control
- `specs/00_rpc_engine/` -- RPC method registration, RpcContext, and RpcError
- `specs/00_redis/` -- Redis client for caching SMS gateway session tokens
- `specs/00_database/` -- Prisma schema for communication_log, sys_config, and notifications tables

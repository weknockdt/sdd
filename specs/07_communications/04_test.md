# Communications -- Tests

## Test Cases

### Case 1: Send plain HTML email via SendGrid
- **Input:** `communications.sendEmail({ to: "user@example.com", subject: "Test", body: "<p>Hello</p>" })`
- **Expected:** SendGrid `sgMail.send()` is called with `{ to: "user@example.com", from: { name: <configured>, email: <configured> }, replyTo: <configured>, subject: "Test", html: "<p>Hello</p>" }`. Returns `{ messageId: <string>, status: "accepted" }`. A communication_log entry is created with type "email", status "sent".
- **Type:** integration

### Case 2: Send template email via SendGrid
- **Input:** `communications.sendEmail({ to: "user@example.com", subject: "Order Confirmation", body: { orderNumber: 1234, total: 50.00 }, templateId: "d-abc123" })`
- **Expected:** SendGrid is called with `templateId: "d-abc123"` and `dynamicTemplateData: { orderNumber: 1234, total: 50.00 }`. No `html` field is set. Returns `{ messageId, status: "accepted" }`.
- **Type:** integration

### Case 3: Send email with invalid recipient
- **Input:** `communications.sendEmail({ to: "not-an-email", subject: "Test", body: "Hello" })`
- **Expected:** Returns `RpcError` with code -32602 (invalidParams), message indicates invalid email format.
- **Type:** unit

### Case 4: Send email when SendGrid fails
- **Input:** `communications.sendEmail(...)` but SendGrid API returns HTTP 500.
- **Expected:** A communication_log entry is created with status "failed" and the error message. Returns or throws an error indicating the send failed.
- **Type:** integration

### Case 5: Send email requires admin role
- **Input:** Restaurant-role user calls `communications.sendEmail(...)`
- **Expected:** Returns `RpcError.forbidden`.
- **Type:** unit

### Case 6: Send SMS with valid phone
- **Input:** `communications.sendSms({ phone: "+12125551234", message: "Your order is ready" })`
- **Expected:** Service authenticates with SMS gateway (or uses cached session), sends SMS, returns `{ success: true, gatewayResponse: <string> }`. Communication log entry created with type "sms", status "sent".
- **Type:** integration

### Case 7: Send SMS with invalid phone format
- **Input:** `communications.sendSms({ phone: "212-555-1234", message: "Hello" })`
- **Expected:** Returns `RpcError` with code -32602 (invalidParams), message indicates phone must be in E.164 format.
- **Type:** unit

### Case 8: SMS gateway session authentication
- **Input:** No cached session in Redis. `communications.sendSms(...)` is called.
- **Expected:** Service POSTs to `{SMS_GATEWAY_URL}/auth` with operator/password credentials. Session token is cached in Redis with 25-minute TTL. SMS is sent using the new token.
- **Type:** integration

### Case 9: SMS gateway session cached
- **Input:** Session token exists in Redis. `communications.sendSms(...)` is called.
- **Expected:** Service does NOT call the auth endpoint. Uses the cached session token directly for the send request.
- **Type:** integration

### Case 10: SMS gateway session expired mid-request (retry)
- **Input:** Cached session exists but gateway returns auth error on send attempt.
- **Expected:** Service invalidates the cached session, re-authenticates to get a new token, retries the send once. If the retry succeeds, returns success. If it fails again, returns failure.
- **Type:** integration

### Case 11: SMS gateway unreachable
- **Input:** `SMS_GATEWAY_URL` points to an unreachable host. `communications.sendSms(...)` is called.
- **Expected:** Communication log entry with status "failed" and error message about connection failure. Returns `{ success: false, gatewayResponse: "Gateway unreachable" }`.
- **Type:** integration

### Case 12: Send push notification
- **Input:** `communications.sendPush({ userId: 10, title: "New Order", body: "You have a new order assignment" })`
- **Expected:** A notifications table record is created with userId=10, title, body, readAt=null. Communication log entry with type "push", status "sent". Returns `{ notificationId: <number> }`.
- **Type:** integration

### Case 13: Send push with non-existent userId
- **Input:** `communications.sendPush({ userId: 99999, title: "Test", body: "Test" })`
- **Expected:** Returns `RpcError` with code -32004 (notFound), message "User 99999 not found" (due to foreign key constraint).
- **Type:** integration

### Case 14: Get email config
- **Input:** Admin calls `communications.getEmailConfig()`. sys_config has email_from_name="WeKnock", email_from_email="noreply@weknock.com", email_reply_to="support@weknock.com".
- **Expected:** Returns `{ fromName: "WeKnock", fromEmail: "noreply@weknock.com", replyTo: "support@weknock.com" }`.
- **Type:** integration

### Case 15: Get email config uses Redis cache
- **Input:** Admin calls `communications.getEmailConfig()` twice within 5 minutes.
- **Expected:** First call reads from database and caches in Redis. Second call returns from Redis cache without database query.
- **Type:** integration

### Case 16: Update email config
- **Input:** Admin calls `communications.updateEmailConfig({ fromName: "WeKnock Delivery", fromEmail: "delivery@weknock.com", replyTo: "help@weknock.com" })`
- **Expected:** sys_config rows are upserted with new values. Redis cache key `email_config` is invalidated. Returns `{ updated: true }`. Subsequent `getEmailConfig` returns the new values.
- **Type:** integration

### Case 17: Update email config with invalid email
- **Input:** `communications.updateEmailConfig({ fromName: "Test", fromEmail: "not-email", replyTo: "test@test.com" })`
- **Expected:** Returns `RpcError` with code -32602 (invalidParams), message indicates invalid email format.
- **Type:** unit

### Case 18: Update email config requires admin role
- **Input:** Restaurant-role user calls `communications.updateEmailConfig(...)`
- **Expected:** Returns `RpcError.forbidden`.
- **Type:** unit

### Case 19: Communication log records all attempts
- **Input:** Send 1 email (success), 1 SMS (failure), 1 push (success).
- **Expected:** communication_log table has 3 entries in chronological order. Email entry has type "email", status "sent". SMS entry has type "sms", status "failed" with errorMessage. Push entry has type "push", status "sent".
- **Type:** integration

### Case 20: CommunicationsPage displays email config form
- **Input:** Admin navigates to /communications.
- **Expected:** Form loads with current email config values. Fields: From Name, From Email, Reply-To. Save button and "Send Test Email" button are visible.
- **Type:** e2e

### Case 21: CommunicationsPage test email button
- **Input:** Admin clicks "Send Test Email" on the CommunicationsPage.
- **Expected:** A test email is sent to the admin's own email address. Success toast notification appears.
- **Type:** e2e

### Case 22: CommunicationsPage SMS status indicator
- **Input:** Admin views CommunicationsPage. SMS gateway is reachable.
- **Expected:** Green status badge showing "Online & Authenticated".
- **Type:** e2e

### Case 23: CommunicationsPage SMS status indicator offline
- **Input:** Admin views CommunicationsPage. SMS gateway is unreachable.
- **Expected:** Red status badge showing "Offline".
- **Type:** e2e

### Case 24: CommunicationsPage communication log
- **Input:** Admin views CommunicationsPage. 5 communications have been sent today.
- **Expected:** Table shows 5 entries with columns: Timestamp, Type, Recipient, Subject, Status. Sorted by most recent first.
- **Type:** e2e

### Case 25: CommunicationsPage restricted to admin
- **Input:** Restaurant-role user navigates to /communications.
- **Expected:** Redirected to dashboard or shown "Access Denied" message.
- **Type:** e2e

## Edge Cases

- SendGrid API key is not configured (empty SENDGRID_API_KEY): service should fail gracefully on initialization and return a clear error on send attempts
- SMS gateway returns unexpected response format: service should log the raw response and return a generic failure
- Email config not yet initialized (no sys_config rows): getEmailConfig should return sensible defaults or a clear error prompting the admin to configure
- SMS message exceeds gateway limit (>160 chars for single SMS): the gateway may split it; service should pass through and not truncate
- Concurrent updateEmailConfig calls: last write wins at the database level; Redis cache invalidation ensures the next read picks up the latest
- Push notification to a user with thousands of existing notifications: query for recent notifications must be paginated
- SendGrid rate limit (HTTP 429): log the error and advise the admin; do not retry automatically to avoid cascading failures
- SMS gateway session token contains special characters: must be stored and transmitted without URL encoding issues

## Results

| Case | Status | Date |
|------|--------|------|
| 1 | pending | |
| 2 | pending | |
| 3 | pending | |
| 4 | pending | |
| 5 | pending | |
| 6 | pending | |
| 7 | pending | |
| 8 | pending | |
| 9 | pending | |
| 10 | pending | |
| 11 | pending | |
| 12 | pending | |
| 13 | pending | |
| 14 | pending | |
| 15 | pending | |
| 16 | pending | |
| 17 | pending | |
| 18 | pending | |
| 19 | pending | |
| 20 | pending | |
| 21 | pending | |
| 22 | pending | |
| 23 | pending | |
| 24 | pending | |
| 25 | pending | |

# Communications -- Design

## Technical Decisions

**SendGrid @sendgrid/mail for email delivery**
The `@sendgrid/mail` package is used as the email transport because it provides a well-documented, type-safe interface for both plain HTML emails and dynamic templates. The API key is set once during initialization via `sgMail.setApiKey(process.env.SENDGRID_API_KEY)`. Each `sendEmail` call builds a message object with the configured sender settings loaded from the database, then calls `sgMail.send()`. The method resolves when SendGrid accepts the request (HTTP 202), not when the email is delivered, keeping the RPC response fast. The alternative of using SMTP directly via Nodemailer was rejected because SendGrid's HTTP API is more reliable than SMTP for transactional email, provides better deliverability tracking, and supports dynamic templates natively.

**Session-based SMS gateway with Redis token caching**
The SMS gateway requires session-based authentication: the service authenticates with operator/password credentials, receives a session token, and uses that token for subsequent send requests. Session tokens are cached in Redis under key `sms_gateway_session` with a 25-minute TTL (5-minute safety margin below the gateway's 30-minute expiry). On each `sendSms` call, the service checks Redis for a cached session; if present, it sends directly; if absent, it authenticates first. If a send fails with an authentication error, the service invalidates the cached session, re-authenticates, and retries once. This retry-on-401 pattern handles edge cases where the gateway expires the session slightly before the Redis TTL.

**Communication audit log table**
Every communication attempt (email, SMS, push) is logged in a `communication_log` table with fields: type (email/sms/push), recipient, subject/message summary, status (sent/failed), error message if failed, and timestamp. This provides a persistent audit trail required for compliance and debugging. The log is written after the send attempt completes (or fails), not before, so the status reflects the actual outcome. The CommunicationsPage queries this table to display the recent activity log.

**sys_config table for email sender settings**
Email configuration (fromName, fromEmail, replyTo) is stored in the existing `sys_config` key-value table rather than a dedicated configuration table. This reuses the pattern established for other system settings and avoids schema proliferation. The keys are `email_from_name`, `email_from_email`, and `email_reply_to`. Values are cached in Redis with a 5-minute TTL so that every email send does not require a database query. The `updateEmailConfig` method writes to the database and invalidates the Redis cache.

**Push notifications as database records only**
Push notifications in this phase are stored in a `notifications` table (userId, title, body, readAt, createdAt) but are not delivered via web push. This design separates the notification data model from the delivery mechanism, allowing the web push service worker integration to be added in a future phase without changing the data layer. The stored notifications can be displayed in an in-app notification bell/dropdown immediately.

## Interfaces

```typescript
// packages/server/src/communications/email.service.ts

export interface EmailConfig {
  fromName: string;
  fromEmail: string;
  replyTo: string;
}

export interface SendEmailParams {
  to: string;
  subject: string;
  body: string | Record<string, unknown>;  // HTML string or template data object
  templateId?: string;
}

export interface SendEmailResult {
  messageId: string;
  status: 'accepted' | 'failed';
}

export interface EmailService {
  send(params: SendEmailParams): Promise<SendEmailResult>;
  getConfig(): Promise<EmailConfig>;
  updateConfig(config: EmailConfig): Promise<void>;
}

export function createEmailService(): EmailService;
```

```typescript
// packages/server/src/communications/sms.service.ts

export interface SendSmsParams {
  phone: string;
  message: string;
}

export interface SendSmsResult {
  success: boolean;
  gatewayResponse: string;
}

export interface SmsService {
  /**
   * Send an SMS via the external gateway.
   * Handles session authentication and retry on expiry.
   */
  send(params: SendSmsParams): Promise<SendSmsResult>;

  /**
   * Check if the SMS gateway is reachable and the session is valid.
   */
  checkStatus(): Promise<{ online: boolean; authenticated: boolean }>;
}

export function createSmsService(): SmsService;
```

```typescript
// packages/server/src/communications/push.service.ts

export interface SendPushParams {
  userId: number;
  title: string;
  body: string;
}

export interface SendPushResult {
  notificationId: number;
}

export interface PushService {
  send(params: SendPushParams): Promise<SendPushResult>;
}

export function createPushService(): PushService;
```

```typescript
// packages/server/src/communications/communications.handlers.ts

import { RpcHandler } from '../rpc/engine';

export const sendEmailHandler: RpcHandler;
export const sendSmsHandler: RpcHandler;
export const sendPushHandler: RpcHandler;
export const getEmailConfigHandler: RpcHandler;
export const updateEmailConfigHandler: RpcHandler;

// Registration: engine.registerModule('communications', {
//   sendEmail, sendSms, sendPush, getEmailConfig, updateEmailConfig
// })
```

```typescript
// packages/server/src/communications/audit-logger.ts

export type CommunicationType = 'email' | 'sms' | 'push';
export type CommunicationStatus = 'sent' | 'failed';

export interface AuditLogEntry {
  type: CommunicationType;
  recipient: string;
  subject: string;
  status: CommunicationStatus;
  errorMessage?: string;
  createdBy?: number;
}

/**
 * Logs a communication attempt to the communication_log table.
 */
export function logCommunication(entry: AuditLogEntry): Promise<void>;

/**
 * Retrieves recent communication log entries.
 */
export function getRecentLogs(limit?: number): Promise<AuditLogEntry[]>;
```

```typescript
// packages/shared/src/validation/communications.ts

import { z } from 'zod';

export const sendEmailSchema = z.object({
  to: z.string().email(),
  subject: z.string().min(1).max(500),
  body: z.union([z.string().min(1), z.record(z.unknown())]),
  templateId: z.string().optional(),
});

export const sendSmsSchema = z.object({
  phone: z.string().regex(/^\+[1-9]\d{1,14}$/, 'Phone must be in E.164 format'),
  message: z.string().min(1).max(1600),
});

export const sendPushSchema = z.object({
  userId: z.number().int().positive(),
  title: z.string().min(1).max(200),
  body: z.string().min(1).max(1000),
});

export const updateEmailConfigSchema = z.object({
  fromName: z.string().min(1).max(100),
  fromEmail: z.string().email(),
  replyTo: z.string().email(),
});
```

## File Structure

| File | Action | Description |
|------|--------|-------------|
| `packages/server/src/communications/email.service.ts` | create | SendGrid email service with config loading and template support |
| `packages/server/src/communications/sms.service.ts` | create | SMS gateway service with session auth and retry logic |
| `packages/server/src/communications/push.service.ts` | create | Push notification service (database storage only) |
| `packages/server/src/communications/audit-logger.ts` | create | Communication audit logging to communication_log table |
| `packages/server/src/communications/communications.handlers.ts` | create | RPC handlers for all communications.* methods |
| `packages/server/src/communications/index.ts` | create | Barrel file re-exporting services and handlers |
| `packages/server/src/index.ts` | modify | Register communications module with RPC engine |
| `packages/server/prisma/schema.prisma` | modify | Add communication_log and notifications models; ensure sys_config model exists |
| `packages/server/package.json` | modify | Add @sendgrid/mail dependency |
| `packages/server/.env.example` | modify | Add SENDGRID_API_KEY, SMS_GATEWAY_URL, SMS_GATEWAY_API_KEY variables |
| `packages/shared/src/validation/communications.ts` | create | Zod schemas for all communications params |
| `packages/client/src/pages/communications/CommunicationsPage.tsx` | create | Admin config page: email settings form, test email, SMS status, recent log |
| `packages/client/src/pages/communications/EmailConfigForm.tsx` | create | Email configuration form component |
| `packages/client/src/pages/communications/SmsStatusIndicator.tsx` | create | SMS gateway status indicator component |
| `packages/client/src/pages/communications/CommunicationLog.tsx` | create | Recent communications log table |
| `packages/client/src/pages/communications/index.ts` | create | Barrel file for communications page |
| `packages/client/src/components/layout/Sidebar.tsx` | modify | Add "Communications" navigation entry (admin only) |

## Discarded Alternatives

**Nodemailer with SMTP for email delivery**
Nodemailer could connect directly to SendGrid's SMTP relay or any other SMTP server. This was rejected because: (1) SMTP connections are stateful and can fail mid-delivery, requiring complex retry logic, (2) SendGrid's HTTP API provides delivery tracking and webhook support that SMTP does not, (3) the `@sendgrid/mail` package handles authentication, rate limiting, and error classification out of the box.

**AWS SNS for SMS delivery**
Amazon SNS provides a managed SMS service with good deliverability. This was rejected because the legacy system uses a specific custom SMS gateway with session-based authentication, and the business has an existing relationship and pricing agreement with that gateway provider. Migrating to SNS would require renegotiating contracts and potentially changing phone numbers.

**Real-time push via Firebase Cloud Messaging (FCM)**
FCM would provide reliable push notification delivery to mobile and web clients. This was rejected for this phase because the current application is a web-only SPA and does not have a service worker infrastructure yet. Storing notifications in the database allows the in-app notification display to work immediately, and FCM/web push can be layered on top in a future phase without changing the data model.

**Separate microservice for communications**
Extracting communications into a standalone microservice was considered for isolation and independent scaling. This was rejected because the current architecture is a monorepo monolith, the communication volume is low (tens to hundreds of messages per day, not millions), and the added complexity of service-to-service communication is not justified at this scale.

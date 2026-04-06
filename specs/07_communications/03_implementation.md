# Communications -- Implementation

## Status
`pending`

## Modified Files

| File | Status | Notes |
|------|--------|-------|
| `packages/server/src/communications/email.service.ts` | pending | SendGrid email service with config and templates |
| `packages/server/src/communications/sms.service.ts` | pending | SMS gateway with session auth and retry |
| `packages/server/src/communications/push.service.ts` | pending | Push notification DB storage |
| `packages/server/src/communications/audit-logger.ts` | pending | Communication audit logging |
| `packages/server/src/communications/communications.handlers.ts` | pending | RPC handlers for all methods |
| `packages/server/src/communications/index.ts` | pending | Barrel re-exports |
| `packages/server/src/index.ts` | pending | Register communications module |
| `packages/server/prisma/schema.prisma` | pending | Add communication_log, notifications models |
| `packages/server/package.json` | pending | Add @sendgrid/mail dependency |
| `packages/server/.env.example` | pending | Add env vars for SendGrid and SMS gateway |
| `packages/shared/src/validation/communications.ts` | pending | Zod schemas for communications params |
| `packages/client/src/pages/communications/CommunicationsPage.tsx` | pending | Admin communications config and log page |
| `packages/client/src/pages/communications/EmailConfigForm.tsx` | pending | Email config form |
| `packages/client/src/pages/communications/SmsStatusIndicator.tsx` | pending | SMS gateway status indicator |
| `packages/client/src/pages/communications/CommunicationLog.tsx` | pending | Recent log table |
| `packages/client/src/pages/communications/index.ts` | pending | Barrel file |
| `packages/client/src/components/layout/Sidebar.tsx` | pending | Add Communications nav entry |

## Implementation Notes

### Step 1: Database schema
Add to `packages/server/prisma/schema.prisma`:
```prisma
model CommunicationLog {
  id           Int       @id @default(autoincrement())
  type         String    // 'email', 'sms', 'push'
  recipient    String
  subject      String
  status       String    // 'sent', 'failed'
  errorMessage String?
  createdBy    Int?
  createdAt    DateTime  @default(now())

  @@map("communication_log")
  @@index([createdAt])
  @@index([type])
}

model Notification {
  id        Int       @id @default(autoincrement())
  userId    Int
  title     String
  body      String
  readAt    DateTime?
  createdAt DateTime  @default(now())

  user      SysUser   @relation(fields: [userId], references: [id])

  @@map("notifications")
  @@index([userId, readAt])
}
```
Ensure `sys_config` model exists (should already be present from previous phases):
```prisma
model SysConfig {
  id    Int    @id @default(autoincrement())
  key   String @unique
  value String

  @@map("sys_config")
}
```
Run `npx prisma migrate dev --name add_communications_tables`.

### Step 2: Install dependencies
```bash
cd packages/server && npm install @sendgrid/mail
```

### Step 3: Validation schemas
Create `packages/shared/src/validation/communications.ts` with `sendEmailSchema`, `sendSmsSchema`, `sendPushSchema`, `updateEmailConfigSchema` as defined in the design interfaces.

### Step 4: Audit logger
Create `packages/server/src/communications/audit-logger.ts`:
- `logCommunication(entry)`: `prisma.communicationLog.create({ data: entry })`
- `getRecentLogs(limit = 50)`: `prisma.communicationLog.findMany({ orderBy: { createdAt: 'desc' }, take: limit })`

### Step 5: Email service
Create `packages/server/src/communications/email.service.ts`:
- On initialization: `sgMail.setApiKey(process.env.SENDGRID_API_KEY!)`
- `getConfig()`:
  1. Check Redis cache: `cacheGet('email_config')`
  2. If cached, return parsed config
  3. If not cached: query `sys_config` for keys `email_from_name`, `email_from_email`, `email_reply_to`
  4. Build EmailConfig object, store in Redis with 300s TTL, return
- `updateConfig(config)`:
  1. Upsert `sys_config` rows for each key in a transaction
  2. Invalidate Redis cache: `cacheDel('email_config')`
- `send(params)`:
  1. Load email config via `getConfig()`
  2. Build SendGrid message:
     ```typescript
     const msg = {
       to: params.to,
       from: { name: config.fromName, email: config.fromEmail },
       replyTo: config.replyTo,
       subject: params.subject,
       ...(params.templateId
         ? { templateId: params.templateId, dynamicTemplateData: params.body as Record<string, unknown> }
         : { html: params.body as string }),
     };
     ```
  3. Call `sgMail.send(msg)`
  4. Log success via `logCommunication({ type: 'email', recipient: params.to, subject: params.subject, status: 'sent' })`
  5. Return `{ messageId: response[0].headers['x-message-id'], status: 'accepted' }`
  6. On error: log failure, return `{ messageId: '', status: 'failed' }` or throw RpcError

### Step 6: SMS service
Create `packages/server/src/communications/sms.service.ts`:
- Environment: `SMS_GATEWAY_URL`, `SMS_GATEWAY_API_KEY`
- `authenticate()`:
  1. POST to `${SMS_GATEWAY_URL}/auth` with `{ operator: 'api', password: SMS_GATEWAY_API_KEY }`
  2. Extract session token from response
  3. Cache in Redis: `cacheSet('sms_gateway_session', token, 1500)` (25 minutes)
  4. Return token
- `getSession()`:
  1. Check Redis: `cacheGet('sms_gateway_session')`
  2. If cached, return token
  3. If not, call `authenticate()` and return fresh token
- `send(params)`:
  1. Get session token via `getSession()`
  2. POST to `${SMS_GATEWAY_URL}/send` with `{ session, phone: params.phone, message: params.message }`
  3. If response indicates auth failure (401 or specific error code): invalidate cached session, re-authenticate, retry send once
  4. Log result via `logCommunication({ type: 'sms', recipient: params.phone, subject: params.message.substring(0, 100), status })`
  5. Return `{ success, gatewayResponse }`
- `checkStatus()`:
  1. Try to get/refresh session
  2. If successful: return `{ online: true, authenticated: true }`
  3. If gateway unreachable: return `{ online: false, authenticated: false }`
  4. If auth fails: return `{ online: true, authenticated: false }`

### Step 7: Push service
Create `packages/server/src/communications/push.service.ts`:
- `send(params)`:
  1. Create notification record: `prisma.notification.create({ data: { userId: params.userId, title: params.title, body: params.body } })`
  2. Log via `logCommunication({ type: 'push', recipient: params.userId.toString(), subject: params.title, status: 'sent' })`
  3. Return `{ notificationId: record.id }`

### Step 8: RPC handlers
Create `packages/server/src/communications/communications.handlers.ts`:
- `sendEmailHandler`: validate with `sendEmailSchema`, require admin role, call `emailService.send()`, return result
- `sendSmsHandler`: validate with `sendSmsSchema`, require admin role, call `smsService.send()`, return result
- `sendPushHandler`: validate with `sendPushSchema`, require admin role (or system context), call `pushService.send()`, return result
- `getEmailConfigHandler`: require admin role, call `emailService.getConfig()`, return config
- `updateEmailConfigHandler`: validate with `updateEmailConfigSchema`, require admin role, call `emailService.updateConfig()`, return `{ updated: true }`

### Step 9: Register module
In `packages/server/src/index.ts`:
```typescript
import { sendEmailHandler, sendSmsHandler, sendPushHandler, getEmailConfigHandler, updateEmailConfigHandler } from './communications/communications.handlers';

engine.registerModule('communications', {
  sendEmail: sendEmailHandler,
  sendSms: sendSmsHandler,
  sendPush: sendPushHandler,
  getEmailConfig: getEmailConfigHandler,
  updateEmailConfig: updateEmailConfigHandler,
});
```

### Step 10: CommunicationsPage
Create `packages/client/src/pages/communications/CommunicationsPage.tsx`:
- Layout: two columns. Left: EmailConfigForm + SmsStatusIndicator. Right: CommunicationLog.
- Load current config on mount via `communications.getEmailConfig`

### Step 11: EmailConfigForm
Create `packages/client/src/pages/communications/EmailConfigForm.tsx`:
- Form fields: From Name (text), From Email (email), Reply-To (email)
- Pre-populated with current config
- Save button calls `communications.updateEmailConfig`
- "Send Test Email" button calls `communications.sendEmail({ to: currentUser.email, subject: "Test Email", body: "<p>This is a test email from WeKnock.</p>" })`
- Success/error toast on save and test send

### Step 12: SmsStatusIndicator
Create `packages/client/src/pages/communications/SmsStatusIndicator.tsx`:
- On mount: call a status check (could be a lightweight RPC or inferred from the SMS service)
- Display: green badge "Online & Authenticated", yellow badge "Online - Auth Failed", red badge "Offline"
- Auto-refresh every 60 seconds

### Step 13: CommunicationLog
Create `packages/client/src/pages/communications/CommunicationLog.tsx`:
- Table columns: Timestamp, Type (email/sms/push), Recipient, Subject, Status
- Status column: green "Sent" or red "Failed" badge
- Load via a new RPC method or inline query (could add `communications.getRecentLogs`)
- Auto-refresh every 30 seconds

### Step 14: Navigation
Modify `packages/client/src/components/layout/Sidebar.tsx`:
- Add "Communications" link under admin section
- Icon: envelope or mail icon
- Route: `/communications`

### Step 15: Validate
- Configure SENDGRID_API_KEY with a test key
- Send a test email via the CommunicationsPage and verify delivery
- Mock the SMS gateway endpoint and verify session auth + send flow
- Create a push notification and verify it appears in the notifications table
- Check communication_log table for all three operations
- Run `npx tsc --noEmit` to confirm types compile

## Changelog

# AI Chat Assistant — Implementation

## Status
`pending`

## Modified Files

| File | Status | Notes |
|------|--------|-------|
| `packages/shared/src/validation/ai.ts` | pending | Add chatMessageSchema and aiChatSchema |
| `packages/shared/src/types/ai.ts` | pending | Add ChatMessage and ChatResponse interfaces |
| `packages/server/src/modules/ai/chat.service.ts` | pending | ChatService implementation |
| `packages/server/src/modules/ai/chat.handlers.ts` | pending | RPC handler with validation and auth |
| `packages/server/src/modules/ai/index.ts` | pending | Add chat exports |
| `packages/server/src/index.ts` | pending | Register chat handler in ai module |
| `packages/client/src/pages/ai/ChatPanel.tsx` | pending | Chat UI component |
| `packages/client/src/pages/ai/AIAssistantPage.tsx` | pending | Page integrating chat and analysis panels |

## Implementation Notes

### Step 1: Shared types and validation
Append to `packages/shared/src/types/ai.ts`:
- `ChatMessage` interface with `role: 'user' | 'assistant'` and `content: string`
- `ChatResponse` interface with `response: string` and `conversationHistory: ChatMessage[]`

Append to `packages/shared/src/validation/ai.ts`:
- `chatMessageSchema`: object with `role` (enum 'user'|'assistant') and `content` (string, min 1)
- `aiChatSchema`: object with `message` (string, min 1, max 5000), optional `conversationHistory` (array of chatMessageSchema, max 50), optional `context` (object with establishmentId, establishmentName, dateRange, currentPage, visibleData)

### Step 2: Chat service
Create `packages/server/src/modules/ai/chat.service.ts`:
```typescript
// chat(params):
// 1. Build base system prompt:
//    "You are a WeKnock Finances assistant. You help users understand their financial data
//     including orders, invoices, payments, adjustments, fees, drivers, and establishments.
//     Be concise and specific. Use numbers and data when available. If you don't have
//     enough information to answer, say so clearly."
// 2. If params.context provided, append to system prompt:
//    "\n\nCurrent context:\n" + JSON.stringify(params.context, null, 2)
// 3. Build messages array from conversationHistory (or empty array)
// 4. Append { role: 'user', content: params.message } to messages
// 5. Call getClaudeClient().messages.create({
//      model: 'claude-sonnet-4-20250514',
//      max_tokens: 1500,
//      system: systemPrompt,
//      messages: messages
//    })
// 6. Extract response text from response.content[0].text
// 7. Append { role: 'assistant', content: responseText } to messages
// 8. Return { response: responseText, conversationHistory: messages }
```

### Step 3: RPC handler
Create `packages/server/src/modules/ai/chat.handlers.ts`:
- `chatHandler`: Validate params with `aiChatSchema`, check `ctx.user.role === 'admin'`, call `chatService.chat(params)`, return result.

### Step 4: Register handler
Update `packages/server/src/modules/ai/index.ts` to export `chatHandler`.
Update `packages/server/src/index.ts` to add `chat: chatHandler` to the ai module registration:
```typescript
engine.registerModule('ai', { analyze: analyzeHandler, chat: chatHandler });
```

### Step 5: ChatPanel component
Create `packages/client/src/pages/ai/ChatPanel.tsx`:
- State: `messages: ChatMessage[]` (useState), `input: string` (useState), `loading: boolean` (useState)
- `handleSend()`:
  1. Guard: return if input is empty or loading
  2. Set loading true, append user message to local state
  3. Call `rpc('ai.chat', { message: input, conversationHistory: messages, context: props.context })`
  4. On success: set messages to response.conversationHistory, clear input
  5. On error: append error message as assistant bubble
  6. Set loading false
- Render:
  - Scrollable div with `flex-col` layout, `overflow-y-auto`, `flex-1`
  - Each message: user messages right-aligned with `bg-blue-500 text-white` rounded bubble, assistant messages left-aligned with `bg-gray-100 text-gray-900` rounded bubble
  - Loading indicator: pulsing dots in an assistant-style bubble
  - Bottom bar: `<textarea>` with `onKeyDown` handler (Enter sends, Shift+Enter newline), send button (disabled when input empty or loading)
  - Auto-scroll to bottom on new messages via `useEffect` with ref

### Step 6: AIAssistantPage
Create `packages/client/src/pages/ai/AIAssistantPage.tsx`:
- Two-column layout (or tabbed on mobile): left side = AnalysisPanel, right side = ChatPanel
- Pass current page context to ChatPanel if available

### Step 7: Validate
- Run `npx tsc --noEmit` to confirm types compile
- Verify chat flow with mock conversation

## Changelog

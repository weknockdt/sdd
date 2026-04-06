# AI Chat Assistant — Design

## Technical Decisions

**Client-side conversation state with no server persistence**
Conversation history lives in React component state (`useState`) rather than being persisted to the database. This eliminates the need for a conversations table, reduces server complexity, and avoids storing potentially sensitive financial discussion data. The trade-off is that conversations are lost on page refresh or navigation away, which is acceptable for an exploratory assistant tool. If persistence is needed later, the interface already returns the full conversation history, so adding a save/load feature would only require a new storage layer.

**Context injection via system prompt augmentation**
When the optional `context` parameter is provided (containing current page data like selected establishment, date range, or visible orders), it is appended to the base system prompt rather than sent as a separate user message. This approach keeps the conversation history clean (only actual user messages) and ensures Claude treats the context as background knowledge rather than a conversational turn. The system prompt is rebuilt on each request with the latest context, allowing it to reflect the user's current view.

**Conversation history trimming at 50 messages**
To prevent exceeding Claude's context window and to control API costs, the conversation history is capped at 50 messages. When the limit is reached, the oldest messages (after the first message, which often sets the topic) are removed. This sliding-window approach preserves recent context while keeping token usage predictable. The client handles this trimming before sending the RPC call.

**Reuse of shared Claude client and AI module namespace**
The chat handler is registered under the same `ai` module as the analysis handler (`ai.chat` alongside `ai.analyze`). Both share the lazy singleton Claude client from `claude-client.ts`. This avoids duplicate client initialization and keeps all AI-related RPC methods grouped logically.

## Interfaces

```typescript
// packages/shared/src/validation/ai.ts (append to existing)

export const chatMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().min(1),
});

export const aiChatSchema = z.object({
  message: z.string().min(1).max(5000),
  conversationHistory: z.array(chatMessageSchema).max(50).optional(),
  context: z.object({
    establishmentId: z.number().optional(),
    establishmentName: z.string().optional(),
    dateRange: z.object({
      from: z.string().optional(),
      to: z.string().optional(),
    }).optional(),
    currentPage: z.string().optional(),
    visibleData: z.any().optional(),
  }).optional(),
});

export type AiChatParams = z.infer<typeof aiChatSchema>;
```

```typescript
// packages/shared/src/types/ai.ts (append to existing)

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatResponse {
  response: string;
  conversationHistory: ChatMessage[];
}
```

```typescript
// packages/server/src/modules/ai/chat.service.ts

import { AiChatParams, ChatResponse } from '@finanzas/shared';

export interface ChatService {
  chat(params: AiChatParams): Promise<ChatResponse>;
}
```

```typescript
// packages/server/src/modules/ai/chat.handlers.ts

import { RpcHandler } from '../../rpc/engine';

export const chatHandler: RpcHandler;

// Registration: engine.registerModule('ai', { analyze: analyzeHandler, chat: chatHandler })
```

```typescript
// packages/client/src/pages/ai/ChatPanel.tsx

export interface ChatPanelProps {
  context?: {
    establishmentId?: number;
    establishmentName?: string;
    dateRange?: { from?: string; to?: string };
    currentPage?: string;
    visibleData?: unknown;
  };
}

// ChatPanel component:
// - State: messages (ChatMessage[]), input (string), loading (boolean)
// - On send: append user message to state, call ai.chat RPC, append assistant response
// - Renders: scrollable message list (user bubbles right-aligned blue, assistant bubbles left-aligned gray),
//   text input with send button at bottom
```

## File Structure

| File | Action | Description |
|------|--------|-------------|
| `packages/shared/src/validation/ai.ts` | modify | Add chatMessageSchema and aiChatSchema |
| `packages/shared/src/types/ai.ts` | modify | Add ChatMessage and ChatResponse interfaces |
| `packages/server/src/modules/ai/chat.service.ts` | create | ChatService: builds system prompt with context, calls Claude with conversation history |
| `packages/server/src/modules/ai/chat.handlers.ts` | create | RPC handler wrapping ChatService with validation and auth |
| `packages/server/src/modules/ai/index.ts` | modify | Add chat handler to barrel exports |
| `packages/server/src/index.ts` | modify | Register chat handler in ai module |
| `packages/client/src/pages/ai/ChatPanel.tsx` | create | Chat UI with message list, input, send button |
| `packages/client/src/pages/ai/AIAssistantPage.tsx` | create | Page integrating ChatPanel and AnalysisPanel |

## Discarded Alternatives

**Server-side conversation persistence in database**
Storing conversations in a `chat_conversations` table with message rows was considered for cross-session continuity and audit trails. This was rejected because it introduces schema complexity, storage growth concerns (frequent chat usage could generate thousands of rows), and privacy implications of storing financial discussion content. The exploratory nature of the chat feature doesn't require persistence — users are asking ad-hoc questions, not building long-running analyses.

**Streaming responses via Server-Sent Events**
Streaming Claude's response word-by-word to the client was considered for improved perceived latency. This was rejected because the JSON-RPC 2.0 protocol over HTTP is request-response based and doesn't natively support streaming. Implementing streaming would require a separate SSE endpoint outside the RPC framework, creating an inconsistency in the API architecture. The expected response time of 3-10 seconds with `max_tokens: 1500` is acceptable, and the loading indicator provides adequate feedback.

**Autonomous data fetching by the assistant**
Allowing Claude to call back into the server to fetch data (tool use / function calling) was considered for richer answers. This was rejected for the initial implementation because it requires a tool-use loop, increases API costs, and introduces security concerns around what data the AI can access. The context injection approach provides sufficient data for most questions, and the analysis module covers structured data queries.

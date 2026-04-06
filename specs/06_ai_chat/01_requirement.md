# AI Chat Assistant

## Status
- [ ] Requirement (this document)
- [ ] Design
- [ ] Implementation
- [ ] Tests

## Description

The AI chat assistant provides a conversational interface for users to ask natural-language questions about their financial data. Users interact through a chat panel with message bubbles, typing questions like "What were our top 5 establishments by revenue last month?" or "Why did fees increase for driver #42?" The system sends the conversation history along with optional page context (current establishment, date range, visible orders) to Claude, which responds as a knowledgeable WeKnock Finances assistant. Message history is maintained in client-side component state for the session duration and is not persisted to the database.

## Acceptance Criteria

- [ ] RPC method `ai.chat` accepts `message` (required string), `conversationHistory` (optional array of `{ role, content }`), and `context` (optional object)
- [ ] `ai.chat` returns `{ response, conversationHistory }` where `response` is Claude's text reply and `conversationHistory` is the updated messages array including the new user message and assistant response
- [ ] The system prompt establishes Claude as a WeKnock Finances assistant with knowledge of orders, invoices, payments, adjustments, fees, drivers, and establishments
- [ ] When `context` is provided (e.g., `{ establishmentId, dateRange, currentPage, visibleData }`), it is injected into the system prompt so Claude can reference it
- [ ] Conversation history is passed as the `messages` array to the Claude API, maintaining multi-turn context
- [ ] UI displays a `ChatPanel` component with a scrollable message list showing user and assistant messages in distinct bubble styles
- [ ] UI provides a text input field and send button at the bottom of the chat panel
- [ ] Pressing Enter in the input field sends the message (Shift+Enter for newline)
- [ ] While waiting for Claude's response, a loading indicator appears in the chat area
- [ ] Message history is stored in React component state and resets when the component unmounts
- [ ] The ChatPanel is integrated into the `AIAssistantPage` alongside the analysis features
- [ ] Only users with `admin` role can access `ai.chat`
- [ ] Empty messages are rejected client-side (send button disabled when input is empty)

## Constraints

- Claude API model: `claude-sonnet-4-20250514` with `max_tokens: 1500`
- Conversation history is not persisted to the database — purely client-side state
- Maximum conversation history length: 50 messages (oldest messages are trimmed when exceeded to stay within token limits)
- The context object must be serialized to JSON and included in the system prompt, not as a separate message
- API key sourced from `ANTHROPIC_API_KEY` environment variable via the shared lazy client from `06_ai_analysis`

## Dependencies

- `specs/06_ai_analysis/` — Shared Claude client singleton (`getClaudeClient`) and AI module registration
- `specs/00_rpc_engine/` — RPC method registration, RpcContext, and RpcError
- `specs/01_auth_middleware/` — Role-based access control (admin only)

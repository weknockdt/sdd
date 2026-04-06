# AI Chat Assistant — Tests

## Test Cases

### Case 1: Simple chat message — successful
- **Input:** `ai.chat({ message: "What is the total revenue this month?" })`
- **Expected:** Returns `{ response: <non-empty string>, conversationHistory: [{ role: "user", content: "What is the total revenue this month?" }, { role: "assistant", content: <response> }] }`
- **Type:** integration

### Case 2: Chat with conversation history — multi-turn
- **Input:** `ai.chat({ message: "And last month?", conversationHistory: [{ role: "user", content: "What is the total revenue this month?" }, { role: "assistant", content: "The total revenue this month is $50,000." }] })`
- **Expected:** Returns response referencing the previous context (revenue), conversationHistory contains all 4 messages (2 previous + new user + new assistant)
- **Type:** integration

### Case 3: Chat with context injection
- **Input:** `ai.chat({ message: "Why are fees high here?", context: { establishmentId: 5, establishmentName: "Pizza Palace", currentPage: "orders" } })`
- **Expected:** Returns response that references Pizza Palace or establishment 5, demonstrating awareness of the injected context
- **Type:** integration

### Case 4: Empty message rejected
- **Input:** `ai.chat({ message: "" })`
- **Expected:** Throws `RpcError` with code -32602 (invalidParams), message indicating message must not be empty
- **Type:** unit

### Case 5: Message exceeds max length
- **Input:** `ai.chat({ message: "a".repeat(5001) })`
- **Expected:** Throws `RpcError` with code -32602 (invalidParams)
- **Type:** unit

### Case 6: Non-admin user denied
- **Input:** `ai.chat({ message: "Hello" })` called by user with role `restaurant`
- **Expected:** Throws `RpcError` with code -32603 (forbidden)
- **Type:** unit

### Case 7: Missing ANTHROPIC_API_KEY
- **Input:** `ai.chat({ message: "Hello" })` with `ANTHROPIC_API_KEY` env var unset
- **Expected:** Throws `RpcError` with code -32603, message about missing API key
- **Type:** unit

### Case 8: Conversation history trimming at limit
- **Input:** `ai.chat({ message: "New question", conversationHistory: <array of 50 messages> })`
- **Expected:** Oldest messages (after the first) are trimmed, response includes updated history within 50-message limit
- **Type:** unit

### Case 9: Invalid conversation history format
- **Input:** `ai.chat({ message: "Hello", conversationHistory: [{ role: "invalid", content: "test" }] })`
- **Expected:** Throws `RpcError` with code -32602 (invalidParams), message indicating invalid role
- **Type:** unit

### Case 10: Chat without optional params
- **Input:** `ai.chat({ message: "Hello" })` — no conversationHistory, no context
- **Expected:** Returns valid response with conversationHistory containing exactly 2 messages (user + assistant)
- **Type:** integration

### Case 11: Context with all fields populated
- **Input:** `ai.chat({ message: "Summarize what I see", context: { establishmentId: 1, establishmentName: "Test Est", dateRange: { from: "2026-01-01", to: "2026-01-31" }, currentPage: "invoices", visibleData: { count: 15, totalAmount: 5000 } } })`
- **Expected:** Returns response that acknowledges the context (invoices page, date range, visible data summary)
- **Type:** integration

### Case 12: Claude API error handling
- **Input:** Mock Claude API to throw a 500 error
- **Expected:** Throws `RpcError` with code -32603, message indicating AI service unavailable
- **Type:** unit

### Case 13: Conversation history with only assistant messages (invalid)
- **Input:** `ai.chat({ message: "Hello", conversationHistory: [{ role: "assistant", content: "Hi there" }] })`
- **Expected:** Accepted (no validation that history must start with user message — Claude handles this gracefully)
- **Type:** unit

## Edge Cases

- Very long conversation history (50 messages) with a long new message: total token count may approach limits; trimming must prevent API errors
- Context object with very large `visibleData`: should be truncated or summarized before injecting into system prompt to avoid excessive token usage
- Rapid consecutive messages: client should prevent sending while a request is in-flight (loading state)
- Special characters in message (HTML, markdown, code blocks): should be passed through without escaping to Claude, and rendered appropriately in the UI
- Conversation where user asks about data the assistant cannot access: assistant should acknowledge the limitation rather than hallucinating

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

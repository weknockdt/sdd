# Phase C: Spec Creation

## Purpose

Every feature in Spec-Driven Development is defined by a specification before any code is written. The specification format drives all development activity: what gets built, how it gets built, how progress is tracked, and how correctness is verified.

Each feature gets its own folder containing exactly 4 documents:

| File | Role | Answers |
|------|------|---------|
| `01_requirement.md` | WHAT | What does the user experience? |
| `02_design.md` | HOW | What technical approach delivers it? |
| `03_implementation.md` | TRACKING | What actually happened during build? |
| `04_test.md` | VERIFICATION | How do we prove it works? |

These four documents form a complete lifecycle record. The requirement defines scope, the design defines approach, the implementation doc tracks reality, and the test doc proves correctness. Nothing is implemented without all four documents in place.

---

## Folder Naming Convention

### Pattern

```
specs/[NN]_[feature_name]/
```

- **`NN`** = Phase number, zero-padded. Phases run `00`, `01`, `02` ... `09`, `10`, etc.
- **`feature_name`** = snake_case. Descriptive but concise. Use the shortest name that is unambiguous within the project.
- Files inside are always numbered `01` through `04` for consistent ordering.

### Examples

```
specs/01_user_authentication/
  01_requirement.md
  02_design.md
  03_implementation.md
  04_test.md

specs/01_database_schema/
  01_requirement.md
  02_design.md
  03_implementation.md
  04_test.md

specs/03_payment_processing/
  01_requirement.md
  02_design.md
  03_implementation.md
  04_test.md
```

### Special Folders

| Folder | Purpose |
|--------|---------|
| `specs/_template/` | Blank templates for all 4 documents. Copy this folder when starting a new feature. |
| `specs/_methodology/` | SDD process notes, conventions, and project-specific amendments to the methodology. |
| `specs/completed/` | Finished features are moved here after passing all verification. Keeps the active `specs/` folder clean. |
| `specs/00_project_overview/` | Project-level documentation: architecture decisions, technology stack, environment setup, and any information that applies across all features. |

---

## File 1: 01_requirement.md --- WHAT (User Perspective)

The requirement document defines what the feature delivers from the end user's point of view. It contains no implementation details. A non-technical stakeholder should be able to read this document and understand exactly what the feature does.

### Status Section

Every requirement document begins with a status tracker showing the feature's progression through the SDD lifecycle:

```markdown
## Status
- [ ] Requirement (this document)
- [ ] Design
- [ ] Implementation
- [ ] Tests
```

All four checkboxes start unchecked. Each box is checked when the corresponding phase is complete:
- **Requirement** is checked when the spec has been reviewed and approved.
- **Design** is checked when `02_design.md` is finalized.
- **Implementation** is checked when all code is written and `03_implementation.md` status is `done`.
- **Tests** is checked when all test cases pass and results are recorded in `04_test.md`.

### Description

Write 2-4 sentences describing the feature from the user's perspective. Answer the question: "What does the user experience when this feature is working?"

Rules:
- Use the user as the subject ("The user can...", "When a user...", "Users see...").
- Do not mention technologies, libraries, databases, or internal architecture.
- Do not describe how it works, only what it does.
- Be specific enough that someone could verify the feature by reading only this section.

**Good example:**
> Users can reset their password by entering their email address on the login page. They receive an email with a one-time link that expires after 24 hours. Clicking the link opens a form where they set a new password. After resetting, they are redirected to the login page with a confirmation message.

**Bad example:**
> This feature implements password reset functionality using JWT tokens sent via SendGrid. The token is stored in Redis with a TTL of 86400 seconds.

### Acceptance Criteria

A checkbox list of specific, testable conditions that must all be true for the feature to be considered complete. These criteria are the contract between what was promised and what gets built.

```markdown
## Acceptance Criteria
- [ ] User can click "Forgot Password" on the login page
- [ ] Entering a valid email sends a reset email within 30 seconds
- [ ] Reset link expires after 24 hours
- [ ] Reset link can only be used once
- [ ] POST /api/auth/reset-password accepts { token, newPassword } and returns 200
- [ ] POST /api/auth/reset-password returns 400 for expired tokens
- [ ] POST /api/auth/reset-password returns 400 for already-used tokens
- [ ] New password must meet existing password policy (8+ chars, 1 uppercase, 1 number)
- [ ] After successful reset, user is redirected to /login with success message
- [ ] Invalid email addresses show inline validation error
- [ ] Rate limited to 3 reset requests per email per hour
```

Rules for writing acceptance criteria:

1. **Each criterion must be testable.** If you cannot write a test case for it, it is too vague. "Should be fast" is not testable. "Response time under 200ms for 95th percentile" is testable.

2. **Include API contracts where relevant.** Specify the HTTP method, path, request shape, and expected response status or body. This removes ambiguity during implementation.

3. **Include UI behaviors.** What renders on screen, what happens on click, what validation messages appear, what state changes occur.

4. **A typical feature has 8-20 criteria.** Fewer than 8 usually means the feature is under-specified. More than 20 may mean the feature should be split into multiple specs.

5. **Each criterion maps to at least one test case in `04_test.md`.** If you write a criterion that has no corresponding test, either add the test or remove the criterion.

6. **Use precise language.** Avoid "should," "might," "could," or "ideally." Use "must," "does," "returns," or "displays."

### Constraints

Technical limitations and hard requirements that bound the implementation. Only include real constraints, not aspirations or preferences.

```markdown
## Constraints
- Must work in Chrome 90+, Firefox 88+, Safari 14+, Edge 90+
- Email delivery must use the existing SendGrid integration (no new email providers)
- Reset tokens must not be stored in plaintext
- Page load time must remain under 2 seconds on 3G connection
- Must not require changes to the existing user table schema
```

Rules:
- Every constraint should be verifiable. "Must be secure" is not a constraint. "Reset tokens must be hashed with SHA-256 before storage" is a constraint.
- Include performance targets with specific numbers.
- Include compatibility requirements with specific versions.
- Include library or framework mandates if the team has standardized on specific tools.
- If there are no meaningful constraints, write "None beyond standard project conventions." Do not leave the section empty.

### Dependencies

Links to other spec folders that must be complete before this feature can be built.

```markdown
## Dependencies
- `specs/01_user_authentication/` - Requires the auth system and user model to exist
- `specs/01_email_service/` - Requires the email sending infrastructure
```

Rules:
- Use the full spec folder path.
- Follow each path with a dash and a brief explanation of why the dependency exists.
- If there are no dependencies, write "None." Do not leave the section empty.
- Dependencies must reference actual existing spec folders. Do not reference specs that have not been created yet.

---

## File 2: 02_design.md --- HOW (Technical Perspective)

The design document translates the requirement into a technical plan. It defines the approach, the interfaces, and the file-level changes needed. This is the blueprint that implementation follows.

### Technical Decisions

Each decision has a bold title followed by a paragraph explaining the choice and its rationale. Do not simply name a technology --- explain why it was chosen and what consequences the choice has.

```markdown
## Technical Decisions

**Token format: JWT with SHA-256 HMAC signing**
Reset tokens are JWTs rather than random strings because they can encode the user ID and expiration without a database lookup for validation. SHA-256 HMAC is used because the tokens only need to be verified by our own server (asymmetric signing is unnecessary overhead). The tradeoff is that tokens cannot be revoked without a database check, so we store a used-token blacklist in Redis.

**Storage: Redis with TTL for token blacklist**
Used tokens are stored in Redis with a 24-hour TTL matching the token expiration window. Redis was chosen over PostgreSQL because the blacklist is ephemeral data that naturally expires, and Redis TTL handles cleanup automatically. After 24 hours, the token is expired anyway, so the blacklist entry can be safely evicted.

**Rate limiting: express-rate-limit middleware**
Rate limiting is applied at the route level using express-rate-limit rather than building custom middleware. The 3-requests-per-hour limit is enforced per email address using a Redis store to persist across server restarts. This library is already used elsewhere in the project, so it adds no new dependencies.
```

Rules:
- A typical feature has 3-8 decisions.
- Each decision must include rationale ("because...").
- Explain consequences and tradeoffs, not just the choice.
- If a decision is constrained (e.g., "must use SendGrid"), still document why it is the right choice within that constraint.

### Interfaces

Type definitions, function signatures, and API schemas that the implementation must satisfy. These are contracts. Use code blocks with the appropriate language annotation.

```markdown
## Interfaces

### API Endpoint

```typescript
// POST /api/auth/request-reset
interface RequestResetBody {
  email: string;
}
// Returns: 200 { message: "If the email exists, a reset link has been sent." }
// Always returns 200 to prevent email enumeration

// POST /api/auth/reset-password
interface ResetPasswordBody {
  token: string;
  newPassword: string;
}
// Returns: 200 { message: "Password has been reset." }
// Returns: 400 { error: "Token is invalid or expired." }
```

### Service Layer

```typescript
interface PasswordResetService {
  requestReset(email: string): Promise<void>;
  resetPassword(token: string, newPassword: string): Promise<void>;
  validateToken(token: string): Promise<{ userId: string; exp: number }>;
}
```

### Zod Schemas (if applicable)

```typescript
const RequestResetSchema = z.object({
  email: z.string().email(),
});

const ResetPasswordSchema = z.object({
  token: z.string().min(1),
  newPassword: z.string().min(8).regex(/[A-Z]/).regex(/[0-9]/),
});
```
```

Rules:
- Interfaces must be concrete. No placeholder comments like "// TODO: define this later."
- Include input types, output types, and error types.
- If the project uses a validation library (Zod, Joi, etc.), include the validation schemas.
- API endpoints must include method, path, request body, and all possible response shapes.

### File Structure

A table listing every file the implementation will create or modify.

```markdown
## File Structure

| File | Action | Description |
|------|--------|-------------|
| `src/routes/auth.ts` | modify | Add reset-password routes |
| `src/services/password-reset.ts` | create | Password reset service with token generation and validation |
| `src/middleware/rate-limit.ts` | modify | Add per-email rate limit configuration |
| `src/utils/token.ts` | create | JWT token generation and verification helpers |
| `tests/services/password-reset.test.ts` | create | Unit tests for password reset service |
| `tests/routes/auth.test.ts` | modify | Add integration tests for reset endpoints |
```

Rules:
- Action is either `create` (new file) or `modify` (existing file).
- Include test files.
- Include configuration file changes if any.
- Every file listed here should appear in `03_implementation.md` during the build phase.

### Discarded Alternatives

Approaches that were considered and rejected. This section prevents future developers from re-proposing ideas that have already been evaluated and found wanting.

```markdown
## Discarded Alternatives

**Random string tokens stored in PostgreSQL**
Considered using random 64-character strings stored in a `password_reset_tokens` table. Rejected because it requires an additional database table, manual cleanup of expired tokens, and a database query on every validation. JWTs with a Redis blacklist are simpler and self-expiring.

**Magic link login instead of password reset**
Considered replacing password reset with a magic link (passwordless) flow. Rejected because the existing system is password-based and the scope of this feature is password reset, not authentication overhaul. Magic links could be a future feature but are out of scope here.
```

Rules:
- Minimum 1 entry per feature. If you did not consider alternatives, you did not design thoroughly enough.
- Each entry needs a title and an explanation of why it was rejected.
- Be specific about the drawbacks that led to rejection.

---

## File 3: 03_implementation.md --- TRACKING (Living Document)

The implementation document is a living record of what happens during the build phase. It starts nearly empty and fills up as implementation proceeds. It is the only spec document that is expected to change frequently.

### Status

A single-line status field at the top of the document:

```markdown
## Status
`pending`
```

Status values:
- **`pending`** --- Implementation has not started. This is the initial value.
- **`in-progress`** --- Implementation is actively underway.
- **`done`** --- All code is written, all tests pass, feature is complete.

### Modified Files

A table tracking the actual files touched during implementation. This may differ from the file structure table in the design doc, and that is acceptable. Deviations should be noted.

```markdown
## Modified Files

| File | Status | Notes |
|------|--------|-------|
| `src/routes/auth.ts` | done | Added 2 new routes as designed |
| `src/services/password-reset.ts` | done | |
| `src/middleware/rate-limit.ts` | done | Also refactored existing rate limit config to use shared constants |
| `src/utils/token.ts` | done | |
| `src/utils/hash.ts` | done | *Not in original design* - extracted hashing logic for reuse |
| `tests/services/password-reset.test.ts` | done | |
| `tests/routes/auth.test.ts` | done | |
```

Rules:
- Status per file: `pending`, `in-progress`, or `done`.
- If a file was not in the original design, mark it with a note.
- If a planned file was not needed, keep it in the table with a note explaining why.

### Implementation Notes

A freeform section for recording anything surprising, non-obvious, or important that happened during implementation.

```markdown
## Implementation Notes
- Redis connection pooling was already configured in the project; no additional setup needed.
- The existing `hashPassword` utility did not support SHA-256 for token hashing, so a new `hashToken` function was added to `src/utils/hash.ts`. This file was not in the original design.
- Rate limiting by email required a custom key generator. The default express-rate-limit key generator uses IP, not request body fields.
```

Rules:
- This section is empty until implementation starts.
- Record workarounds, surprises, technical debt created, and last-minute decisions.
- This is not a commit log. Only record information that would be useful to someone maintaining this code later.

### Changelog

A dated log of significant changes during development.

```markdown
## Changelog
- **2025-01-15** - Implementation started
- **2025-01-15** - Added `src/utils/hash.ts` (not in original design) for token hashing
- **2025-01-16** - Updated rate limit approach: custom key generator needed for per-email limiting
- **2025-01-17** - All tests passing, implementation complete
```

Rules:
- Use `YYYY-MM-DD` date format.
- Not every commit gets an entry. Log meaningful decisions, pivots, and milestones.
- First entry is always "Implementation started."
- Last entry should indicate completion.

---

## File 4: 04_test.md --- VERIFICATION

The test document defines how the feature is verified. Test cases are derived directly from acceptance criteria in the requirement document. Every acceptance criterion must have at least one corresponding test case.

### Test Cases

Each test case follows a consistent format:

```markdown
## Test Cases

### Case 1: Successful password reset request
- **Input:** POST /api/auth/request-reset with { email: "user@example.com" } (existing user)
- **Expected:** Returns 200 with message. Email is sent within 30 seconds.
- **Type:** integration

### Case 2: Reset request for non-existent email
- **Input:** POST /api/auth/request-reset with { email: "nobody@example.com" }
- **Expected:** Returns 200 with same message (no email enumeration). No email sent.
- **Type:** integration

### Case 3: Successful password reset
- **Input:** POST /api/auth/reset-password with valid token and compliant password
- **Expected:** Returns 200. Password is updated. Token is blacklisted.
- **Type:** integration

### Case 4: Reset with expired token
- **Input:** POST /api/auth/reset-password with expired JWT
- **Expected:** Returns 400 with error message.
- **Type:** unit

### Case 5: Reset with already-used token
- **Input:** POST /api/auth/reset-password with token that exists in Redis blacklist
- **Expected:** Returns 400 with error message.
- **Type:** integration

### Case 6: Password policy enforcement
- **Input:** POST /api/auth/reset-password with valid token and "weak" password
- **Expected:** Returns 400 with validation error.
- **Type:** unit

### Case 7: Rate limiting
- **Input:** 4 consecutive POST /api/auth/request-reset with same email
- **Expected:** First 3 return 200. Fourth returns 429.
- **Type:** integration
```

Rules:
- Each case has a number and descriptive title.
- **Input** describes the exact action or data.
- **Expected** describes the exact outcome.
- **Type** is one of: `unit` (isolated function, mocked dependencies), `integration` (multiple components working together, may hit database/cache), `e2e` (full browser/client flow).
- Number test cases sequentially. Do not skip numbers.

### Edge Cases

A bullet list of scenarios that could break the feature. These inform additional test cases and defensive coding.

```markdown
## Edge Cases
- Token with tampered payload (modified user ID)
- Token signed with wrong secret
- Concurrent reset requests for the same email
- Email with uppercase characters (case sensitivity)
- Password that is exactly 8 characters with exactly 1 uppercase and 1 number (boundary)
- Reset attempt while the user account is deactivated
- Extremely long email address (255 characters)
- Network timeout during email delivery
```

Rules:
- Think about boundaries, invalid input, concurrency, and failure modes.
- Not every edge case needs a full test case, but each should be considered.
- If an edge case reveals a gap in the acceptance criteria, go back and update `01_requirement.md`.

### Results

A table tracking test execution results:

```markdown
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
```

Rules:
- All cases start as `pending`.
- Status values: `pending`, `pass`, `fail`.
- Date is filled when the test is run (`YYYY-MM-DD` format).
- If a test fails, fix the implementation and re-run. Update the date to the latest run.

---

## Quality Checklist

Before implementation begins, verify the spec is complete by checking every item:

- [ ] Every acceptance criterion is specific and testable
- [ ] Every acceptance criterion maps to at least one test case
- [ ] Design doc has concrete interfaces (not placeholder comments)
- [ ] File structure table accounts for all new and modified files
- [ ] Discarded alternatives has at least 1 entry
- [ ] Dependencies reference actual existing spec folder names
- [ ] Constraints include measurable targets where applicable
- [ ] Status section has all 4 checkboxes (unchecked)
- [ ] Test cases cover all acceptance criteria
- [ ] Edge cases section is populated

If any item fails, the spec is not ready for implementation. Fix it first.

---

## Batch Creation

When creating specs for an entire phase (multiple features at once), follow this order:

1. **Create all folders at once.** Establish the full set of feature folders for the phase so that dependency references are valid from the start.

2. **Fill requirements first (all features).** This establishes the scope of the entire phase. You may discover that features overlap or conflict --- resolve this before moving to design.

3. **Fill designs (all features).** With all requirements visible, design decisions can account for shared infrastructure, common patterns, and cross-feature concerns.

4. **Fill tests (all features).** Derive test cases from the now-finalized acceptance criteria. This is mechanical: each criterion maps to at least one test case.

5. **Implementation docs start as pending.** These are filled during Phase D (implementation). At creation time, they contain only the status field set to `pending` and empty sections.

6. **Use parallel agents when working with Claude Code.** If using Claude Code, multiple features can be spec'd simultaneously. Assign one agent per feature for requirements, then one per feature for designs. This is safe because specs are independent documents --- agents do not need to coordinate on file writes within a single spec folder.

---

## Anti-patterns

These are common mistakes that undermine SDD. If you catch yourself doing any of these, stop and correct course.

**Writing code before the spec is complete.**
The entire point of SDD is that specs come first. Code written without a spec cannot be verified against acceptance criteria, has no design rationale, and cannot be tracked. If you feel the urge to "just start coding," write the spec first --- it takes less time than you think.

**Acceptance criteria that are vague.**
"Should work well," "should be fast," "should handle errors gracefully" are not acceptance criteria. They are wishes. Every criterion must be testable by a machine or a human following a script. If you cannot write the test, rewrite the criterion.

**Design docs that say "TBD" for interfaces.**
A design doc with "TBD" interfaces is not a design doc. It is a placeholder. The interfaces are the most important part of the design because they are the contract that implementation must satisfy. If you cannot define the interfaces, you do not understand the feature well enough to design it.

**Test cases that do not map to acceptance criteria.**
Every test case should trace back to at least one acceptance criterion. Orphan tests (tests that verify behavior not described in the requirement) suggest either the requirement is incomplete or the test is unnecessary. Fix the gap.

**Empty discarded alternatives section.**
If you did not consider any alternatives, you picked the first approach that came to mind. That is not design --- that is impulse. Every decision has alternatives. Document at least one, even if the alternative is obviously worse. The act of writing it down forces you to confirm that your chosen approach is better.

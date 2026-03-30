# Phase D: Implementation Workflow

## Purpose

This document guides the implementation of each feature using its spec as the single source of truth. The spec drives what you build, the tracking document records what actually happened, and the test document verifies it all works.

Implementation in SDD is not freeform coding. It is a structured loop: read the spec, follow the design, track your work, prove it works, and mark it done. Every deviation from the design is documented. Every test result is recorded. When the loop completes, the feature is verifiably finished.

---

## The Per-Feature Loop

Every feature follows this exact sequence:

```
1. READ    --> Read 01_requirement.md + 02_design.md completely
2. START   --> Set 03_implementation.md status to `in-progress`
3. BUILD   --> Create/modify files from design's file structure
4. TRACK   --> Update 03_implementation.md as you go (files, notes)
5. TEST    --> Write tests matching 04_test.md cases
6. VERIFY  --> Run tests, record results in 04_test.md
7. DONE    --> Check all boxes in 01_requirement.md, set status to `done`
8. MOVE    --> Move folder to specs/completed/
```

Do not skip steps. Do not reorder steps. The loop is designed so that each step feeds the next.

---

## Step-by-Step Detail

### 1. READ

Read `01_requirement.md` and `02_design.md` in their entirety. Do not skim. Do not jump to the file structure table and start coding. You need a complete mental model of the feature before writing a single line.

Understand these four things before proceeding:

- **What the user expects** (requirement's description and acceptance criteria). This is what "done" looks like from the outside.
- **What technical approach was chosen** (design's technical decisions). This is the "why" behind the implementation.
- **What files need to be created or modified** (design's file structure table). This is the concrete work list.
- **What was explicitly rejected** (design's discarded alternatives). This prevents you from accidentally implementing an approach that was considered and ruled out. If you find yourself building something that resembles a discarded alternative, stop and re-read the rationale for why it was rejected.

If anything in the spec is unclear, ambiguous, or contradictory, resolve it now. Update the spec documents with the clarification before starting implementation. Do not carry ambiguity into the code.

### 2. START

Open `03_implementation.md` and make these changes:

1. Set the status to `in-progress`:
   ```markdown
   ## Status
   `in-progress`
   ```

2. Copy the file structure table from `02_design.md` into the Modified Files section (if not already there). Set all file statuses to `pending`.

3. Add the first changelog entry:
   ```markdown
   ## Changelog
   - **YYYY-MM-DD** - Implementation started
   ```

This step is not bureaucracy. It signals to other developers (and to your future self) that this feature is actively being worked on. It also establishes the tracking structure you will use throughout the build.

### 3. BUILD

Implement the feature according to the design document.

**Follow the file structure table.** Create files in the order listed. The design doc's file order is intentional --- it typically flows from foundational utilities to higher-level components to routes/handlers.

**Implement the interfaces defined in the design doc.** The type definitions, function signatures, and API schemas in `02_design.md` are contracts. Your implementation must satisfy them exactly. If a function is defined as returning `Promise<void>`, it returns `Promise<void>`.

**If you discover the design is wrong or incomplete:**

This happens. It is normal. The design was written before implementation, and some details only become clear when writing code. The rule is:

1. **STOP implementation.** Do not power through with a workaround.
2. **Update `02_design.md`** with the correction. Change the interface, add the missing file, revise the technical decision --- whatever is needed.
3. **Note the change in `03_implementation.md` changelog** with the date and a description of what changed and why.
4. **THEN continue implementation** using the updated design.

Never silently diverge from the design. The design doc must always reflect what was actually built, even if it was updated mid-implementation.

### 4. TRACK

Keep `03_implementation.md` current as you work. This is not a task to do at the end --- it is continuous.

- **Mark files as done** when their implementation is complete. Update the status in the Modified Files table from `pending` to `in-progress` to `done`.
- **Add implementation notes** for anything surprising or non-obvious. If you had to work around a library bug, note it. If you discovered a performance issue, note it. If you incurred technical debt intentionally, note it and explain why.
- **Add changelog entries** for significant decisions or pivots. Not every line of code warrants an entry. Log things that would matter to someone reviewing this feature later: design changes, unexpected dependencies, scope adjustments.
- **If new files are needed** that were not in the original design, add them to both `02_design.md` (file structure table) and `03_implementation.md` (modified files table). The design doc is updated retroactively to remain an accurate record.

### 5. TEST

Write tests that correspond to the test cases defined in `04_test.md`.

- **Each test case in `04_test.md` should have a corresponding actual test** in the test files listed in the design doc's file structure. The test case number and description in `04_test.md` should be identifiable in the test code (via test name or comment).
- **Respect the test type designation:**
  - **Unit tests** isolate a single function or module. Dependencies are mocked. These run fast and test logic.
  - **Integration tests** exercise multiple components together. They may hit a real database, cache, or file system. These test that components work together correctly.
  - **End-to-end (e2e) tests** simulate the full user flow. They exercise the entire stack from client to server to database and back. These test that the feature works as the user experiences it.
- **Cover the edge cases** listed in `04_test.md`. Not every edge case needs a dedicated test case, but the important ones should be tested. Use your judgment on which edge cases represent real risk.

### 6. VERIFY

Run all tests and record the results.

1. Execute the full test suite for this feature.
2. For each test case in `04_test.md`, update the Results table:
   - Set status to `pass` or `fail`.
   - Set the date to today's date.
3. **If a test fails, fix the implementation.** The default assumption is that the implementation is wrong, not the test. Only change the test if you can confirm the test itself was incorrectly specified (wrong expected value, wrong input, etc.). If the test was wrong, also update the corresponding acceptance criterion in `01_requirement.md` if it was based on an incorrect assumption.
4. Re-run until all tests pass.

```markdown
## Results

| Case | Status | Date |
|------|--------|------|
| 1 | pass | 2025-01-17 |
| 2 | pass | 2025-01-17 |
| 3 | pass | 2025-01-17 |
| 4 | pass | 2025-01-17 |
| 5 | pass | 2025-01-17 |
| 6 | pass | 2025-01-17 |
| 7 | pass | 2025-01-17 |
```

### 7. DONE

Mark the feature as complete.

1. **Check all 4 status checkboxes** in `01_requirement.md`:
   ```markdown
   ## Status
   - [x] Requirement
   - [x] Design
   - [x] Implementation
   - [x] Tests
   ```

2. **Set `03_implementation.md` status to `done`:**
   ```markdown
   ## Status
   `done`
   ```

3. **Final review.** Before declaring the feature done, verify:
   - Every acceptance criterion in `01_requirement.md` is met. Walk through each one and confirm.
   - Every test case in `04_test.md` shows `pass` in the results table.
   - The modified files table in `03_implementation.md` has all files marked as `done`.
   - The design doc (`02_design.md`) accurately reflects what was built (including any mid-implementation changes).

### 8. MOVE

Move the completed spec folder to `specs/completed/`:

```
# Before
specs/01_password_reset/

# After
specs/completed/01_password_reset/
```

This keeps the active `specs/` folder clean. Only features that are in-progress or pending remain in the top level. Completed specs in `specs/completed/` serve as documentation and reference for the project. They are not deleted.

---

## Dependency Ordering

Features within a phase may depend on each other. The dependency chain determines the implementation order.

**Before starting any feature**, check the Dependencies section of its `01_requirement.md`. Every listed dependency must already be in `specs/completed/`. If a dependency is not complete:

1. Do NOT start the current feature.
2. Identify the incomplete dependency.
3. Implement the dependency first (following this same per-feature loop).
4. Once the dependency is in `specs/completed/`, return to the current feature.

**Within a phase**, sort features by dependency depth:
- Features with no dependencies are implemented first.
- Features that depend only on completed features are implemented next.
- Continue until all features are complete.

If you discover a circular dependency (A depends on B, B depends on A), the specs are incorrect. Go back to Phase C and resolve the cycle by refactoring the features.

---

## Handling Design Changes During Implementation

Design changes during implementation are normal and expected. What is not acceptable is making changes silently. The rule is simple:

1. **Never silently deviate from the design.** If the code does not match `02_design.md`, either the code is wrong or the design needs updating.

2. **Update `02_design.md` FIRST.** Before implementing the change in code, update the design doc. Change the interface, add the new file to the file structure table, revise the technical decision, or add a new discarded alternative explaining why the original approach did not work.

3. **Log the change in `03_implementation.md` changelog.** Include the date and a clear description of what changed and why.
   ```markdown
   - **2025-01-16** - Changed token storage from Redis SET to Redis HSET to store additional metadata (user agent, IP). Updated 02_design.md interfaces accordingly.
   ```

4. **Then implement the updated design.** Now that the documents reflect reality, proceed with the implementation.

This process seems slow, but it takes seconds to update a markdown file. The payoff is significant: anyone reviewing the spec later can see exactly what was planned, what changed, and why. There is no mystery about why the code differs from the original design.

---

## Definition of Done

A feature is "done" when ALL of the following are true:

- [ ] All acceptance criteria in `01_requirement.md` are met and checked
- [ ] All 4 status checkboxes in `01_requirement.md` are checked (Requirement, Design, Implementation, Tests)
- [ ] `03_implementation.md` status is `done`
- [ ] All modified files in `03_implementation.md` are marked as `done`
- [ ] All test cases in `04_test.md` show `pass` in the results table
- [ ] `02_design.md` accurately reflects the final implementation (including any mid-build changes)
- [ ] The spec folder has been moved to `specs/completed/`

If any item is not true, the feature is not done. Do not move on to the next feature. Finish this one first.

---

## Anti-patterns

These are common mistakes that undermine the implementation workflow. Recognizing them is the first step to avoiding them.

**Implementing without reading the full spec first.**
Jumping to the file structure table and starting to code is tempting. But without reading the full requirement, you may miss acceptance criteria. Without reading the full design, you may miss the rationale behind a decision. Without reading the discarded alternatives, you may accidentally implement a rejected approach. The 5-10 minutes spent reading saves hours of rework.

**Silently deviating from the design doc.**
This is the most common and most damaging anti-pattern. The developer encounters a problem, makes a different choice, and does not update the design doc. Now the spec says one thing and the code does another. Future developers will be misled by the spec. The fix is simple: update the design doc before (or immediately after) changing the code. It takes 30 seconds.

**Marking tests as passing without actually running them.**
A results table full of "pass" entries is meaningless if the tests were not actually executed. Run the tests. Watch them pass. Then update the table. If a test fails, that is valuable information --- it means the implementation has a bug or the test was incorrectly specified.

**Leaving `03_implementation.md` as "pending" while coding.**
If you are writing code, the status is "in-progress." Updating the status is the act of committing to the implementation. It signals to the rest of the team that this feature is actively being worked on. Leaving it as "pending" while coding creates confusion.

**Not moving completed specs to `completed/`.**
After a few features, the `specs/` folder becomes cluttered with completed work alongside pending and in-progress features. Moving completed specs to `specs/completed/` keeps the workspace clean. At a glance, you can see exactly which features still need work.

**Starting a feature before its dependencies are complete.**
Building on top of incomplete dependencies leads to integration failures, rework, and frustration. If feature B depends on feature A, finish feature A first. If you are blocked on a dependency owned by someone else, communicate that --- do not start building on assumptions about how the dependency will work.

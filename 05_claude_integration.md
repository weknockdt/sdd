# Claude Code Integration Guide

## Purpose

Claude Code is not merely a code generator within the SDD workflow. It functions as a co-pilot across every phase of development: conducting discovery interviews, designing architecture, writing specs, implementing features, and managing project lifecycle. This document defines how Claude Code participates in each SDD phase, what tools it uses, and how to get the most out of the collaboration.

The key insight is that Claude operates differently in each phase. During discovery it asks questions. During architecture it plans. During spec creation it writes structured documents. During implementation it codes. During lifecycle management it tracks and advises. Understanding these modes lets you work with Claude effectively rather than fighting against its natural workflow.

---

## Phase A: Discovery — Claude as Interviewer

### How Claude Behaves

In the discovery phase, Claude's job is to extract a complete picture of what you want to build. It does this through structured questioning, not by waiting for you to write a perfect brief.

Claude follows these principles during discovery:

- **Uses AskUserQuestion with multiple-choice options.** Each question presents 3-4 concrete options plus "Other" so you can respond quickly. This is faster than open-ended questions and surfaces options you might not have considered.
- **Batches 3-4 questions per round.** Each round covers different dimensions of the project (target users, tech stack, core workflows, deployment). This keeps the conversation efficient — typically 3-4 rounds total.
- **Infers defaults from context.** If you mention "React app," Claude won't ask whether you want a web or mobile app. It fills in the obvious and focuses questions on the genuinely ambiguous parts.
- **Adapts to your language.** If you describe things in business terms, Claude asks business questions. If you speak in technical terms, Claude goes deeper on architecture. It matches your level.
- **Summarizes all decisions before transitioning.** Before moving to Phase B, Claude presents a complete summary of everything decided during discovery and asks for explicit confirmation. Nothing is assumed.

### Tools Used

`AskUserQuestion`

### How to Start

Use this prompt to begin a new SDD project:

```
I want to start a new project using SDD. Here's what I'm building:
[description]
```

Claude will read your description, identify what it already knows, and begin asking about everything it doesn't. You don't need to provide a complete specification upfront — that's the whole point of this phase.

### What Discovery Produces

By the end of Phase A, Claude has collected:

- Project name and one-line description
- Target users and their primary workflows
- Technology stack decisions (language, framework, database, hosting)
- Core features list with rough priority
- Non-functional requirements (performance, scale, security)
- Integration points with external systems
- Constraints (timeline, budget, team size, existing code)

This information feeds directly into the architecture phase.

---

## Phase B: Architecture — Claude as Architect

### How Claude Behaves

Once discovery is complete, Claude shifts into planning mode. It takes everything learned in Phase A and designs the system architecture, project structure, and implementation phases.

- **Enters plan mode.** Claude uses the EnterPlanMode tool to signal that it is designing, not implementing. This is a deliberate shift in focus.
- **Analyzes existing code when applicable.** For mid-project adoption, Claude uses Explore agents to understand the current codebase — its structure, patterns, dependencies, and conventions. It builds architecture on top of what exists rather than ignoring it.
- **Uses Plan agents to design the architecture.** Claude considers multiple approaches, evaluates tradeoffs, and selects the design that best fits the project's constraints and goals.
- **Generates three overview documents:**
  - `specs/00_project_overview/01_vision.md` — The what and why. Project purpose, target users, success criteria.
  - `specs/00_project_overview/02_architecture.md` — The how. Tech stack, system architecture, data models, API design, directory structure.
  - `specs/00_project_overview/03_phases.md` — The when. Features grouped into implementation phases with dependency graphs.
- **Presents the plan for explicit approval.** Claude exits plan mode and presents the full architecture for your review. It does NOT proceed to spec creation until you approve.

### Tools Used

`EnterPlanMode`, `Agent (Explore)`, `Agent (Plan)`, `Write`, `ExitPlanMode`

### Why Approval Matters

The architecture phase is the highest-leverage review point in the entire process. A wrong decision here ripples through every spec and every line of implementation code. Take the time to read the three overview documents carefully. Push back on anything that doesn't feel right. It is vastly cheaper to change architecture on paper than in code.

---

## Phase C: Spec Creation — Claude as Spec Writer

### How Claude Behaves

With architecture approved, Claude creates detailed spec folders for each feature. This is where SDD's structure pays off — every feature gets the same four documents, every time.

- **Creates spec folders in batches, one phase at a time.** Claude works through the phases defined in `03_phases.md`, completing all specs for Phase 1 before moving to Phase 2, and so on.
- **Uses `mkdir` to create all folders for a phase at once.** Folder creation is batched for efficiency.
- **Uses parallel agents to write specs simultaneously.** Multiple features within the same phase are written in parallel. Each agent receives full context: the project stack, the feature description, its dependencies, and the template format.
- **Writes all 4 files per feature, following the template exactly:**
  - `01_requirement.md` — What to build. Acceptance criteria.
  - `02_design.md` — How to build it. Technical decisions and interfaces.
  - `03_implementation.md` — Tracking. Status, files created, progress notes.
  - `04_test.md` — Verification. Test cases mapped to acceptance criteria.
- **Verifies completeness.** Every acceptance criterion in `01_requirement.md` has a matching test case in `04_test.md`. No criterion is left untested. No test exists without a corresponding criterion.

### Tools Used

`Bash (mkdir)`, `Agent (general)`, `Write`, `TodoWrite` for progress tracking

### Optimization

Claude creates 3-5 features in parallel via agents. Each agent writes all 4 files for its assigned features. This makes spec creation 3-5x faster than writing them sequentially. The agents share the same project context, so cross-feature consistency is maintained.

---

## Phase D: Implementation — Claude as Developer

### How Claude Behaves

Implementation is where specs become working code. Claude follows each spec precisely, treating it as the source of truth for what to build and how to build it.

- **Reads the full spec before writing any code.** All 4 files — requirement, design, implementation tracking, and tests — are read and understood before the first line of code is written. This prevents drift between spec and implementation.
- **Follows the design doc's file structure and interfaces.** The files to create, the function signatures, the data models — all of these come from `02_design.md`. Claude does not invent new architecture during implementation.
- **Updates `03_implementation.md` as it works.** Status changes from "pending" to "in_progress." Files created are logged. Notes about decisions or deviations are recorded. This document becomes the real-time progress tracker.
- **Writes tests matching `04_test.md` cases.** Test implementations correspond directly to the test cases defined in the spec. No ad-hoc tests, no missing coverage.
- **Runs tests and records results.** After implementation, tests are executed. Results (pass/fail) are recorded in the tracking document.
- **Proposes completion.** When all acceptance criteria are met and all tests pass, Claude checks all boxes in the tracking doc and proposes moving the spec folder to `specs/completed/`.

### Tools Used

`Read`, `Write`, `Edit`, `Bash`, `Agent (general)` for parallel test runs

### Implementation Prompt

Use this prompt to begin implementing a feature:

```
Implement the feature specified in specs/[NN_feature_name]/.
Read all 4 spec files first, then implement following the design doc.
Update tracking docs as you go.
```

Claude will read the spec, implement the feature, write and run tests, update tracking, and report when finished.

---

## Phase E: Lifecycle — Claude as Project Manager

### How Claude Behaves

Beyond implementation, Claude can manage the ongoing state of the project. It reads the spec directory structure and tracking documents to understand where things stand and what should happen next.

- **Assesses project status** by reading all spec folders and their `03_implementation.md` files. It knows what's complete, what's in progress, and what hasn't started.
- **Identifies blocked features** by cross-referencing dependency graphs in `03_phases.md` with completion status. If Feature X depends on Feature Y and Y isn't done, X is blocked.
- **Suggests what to work on next** based on the dependency graph. It prioritizes unblocked features with the most dependents (to unblock the most downstream work).
- **Generates new specs** for features added mid-project, following the same templates and conventions as the original specs.
- **Reviews specs for completeness** using the quality checklist: Are all acceptance criteria testable? Does the design doc specify interfaces? Are dependencies listed? Are test cases mapped to criteria?

### Status Check Prompt

Use this prompt to get a project status overview:

```
Review the current state of specs/ and tell me:
- Which features are complete
- Which are in progress
- Which are blocked by dependencies
- What I should work on next
```

Claude will scan the spec directory, read tracking documents, and produce a structured status report.

---

## CLAUDE.md Integration

Projects using SDD should include the following block in their `CLAUDE.md` file. This ensures that Claude Code follows SDD conventions every time it works on the project, even in new conversations.

```markdown
## Development Methodology
This project uses SDD (Spec-Driven Development).
Full methodology: ~/.claude/methodology/README.md

### Rules
- Before implementing any feature, read its spec in specs/[NN_feature_name]/
- Before creating a new feature, create a spec folder first with all 4 docs
- Never deviate from 02_design.md without updating it first
- Update 03_implementation.md tracking as you implement
- Move completed specs to specs/completed/

### Spec Structure
Each feature folder contains:
- 01_requirement.md — WHAT to build (acceptance criteria)
- 02_design.md — HOW to build it (technical decisions, interfaces)
- 03_implementation.md — TRACKING progress
- 04_test.md — VERIFICATION (test cases)
```

This block is concise by design. It gives Claude the rules and points it to the full methodology for deeper reference. The rules are ordered by frequency of use: reading specs before implementing is the most common action, followed by creating new specs, then handling deviations, tracking, and completion.

---

## Tips for Effective Claude Co-Piloting

### 1. Be Specific in Descriptions

The quality of discovery depends on the quality of your initial description. More specificity gives Claude better starting context and lets it skip basic questions.

- Weak: "food inventory app"
- Strong: "SaaS app for tracking kitchen food inventory with AI photo recognition and meal planning"

The strong version tells Claude the domain (food/kitchen), the delivery model (SaaS), two key features (photo recognition, meal planning), and implies technical requirements (AI/ML, image processing). Claude can skip an entire round of basic questions.

### 2. Let Claude Ask Questions

Resist the urge to write a 2000-word brief before starting. The discovery process is designed to extract details you'd miss in a monologue. Claude asks about edge cases, user roles, error handling, and integration points that you wouldn't think to specify upfront. Let the interview process work.

### 3. Review Specs Before Implementation

The cheapest time to fix a design mistake is during spec review. A wrong interface definition caught in `02_design.md` costs minutes to fix. The same mistake caught during implementation costs hours. The same mistake caught in production costs days. Read the specs. Push back on anything unclear.

### 4. Use Parallel Agents

When Claude creates specs for 3-5 features simultaneously via parallel agents, it completes in roughly the same wall-clock time as creating a single spec. This is the single largest time savings in the SDD workflow. Don't create specs one at a time unless they have complex interdependencies that require sequential design.

### 5. Trust the Process

If the spec says to build it one way, build it that way. If the spec is wrong, fix the spec first, then implement the corrected version. Deviating from specs during implementation defeats the entire purpose of SDD — you lose traceability, your tests won't match your implementation, and your tracking documents become fiction. Fix the source of truth, then follow it.

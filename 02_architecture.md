# Phase B: Architecture & Phase Planning

## Purpose

Translate the consolidated discovery decisions from Phase A into a concrete technical architecture, project structure, and phased development plan. This phase produces the project's foundational documentation: three documents that guide every subsequent spec and implementation decision.

No code is written during Architecture. The output is documentation that, once approved, becomes the blueprint for all spec creation and development work.

## Input

The consolidated decision record from Discovery (Phase A), covering all 12 dimensions: platform, stack philosophy, backend model, database, AI integration, authentication, offline requirements, target audience, feature depth, user profiles, integrations, and deployment.

---

## Output: Three Documents

Architecture produces exactly three documents. Each serves a distinct purpose and lives in the `specs/00_project_overview/` directory.

---

### 1. Vision Document

**Path:** `specs/00_project_overview/01_vision.md`

The Vision document provides the high-level context that every other document references. It answers "what are we building and for whom?" in plain language.

#### Required Contents

- **Project name** and a **one-paragraph description** that captures the core value proposition in accessible language. No jargon.
- **Core problem being solved.** One to three sentences explaining the pain point or opportunity this project addresses.
- **Target users.** A bullet list identifying each distinct user type and what they need from the system.
- **Key user flows.** Three to five flows, each described in two to three sentences. These are not exhaustive — they represent the primary paths through the application that define its character.

#### Example Structure

```markdown
# [Project Name]

## Description
[One paragraph. What it is, who it's for, what makes it useful.]

## Core Problem
[The pain point. Why this project should exist.]

## Target Users
- **[User type 1]** — [What they need]
- **[User type 2]** — [What they need]
- **[User type 3]** — [What they need]

## Key User Flows
1. **[Flow name]** — [2-3 sentences describing the flow from trigger to outcome.]
2. **[Flow name]** — [2-3 sentences.]
3. **[Flow name]** — [2-3 sentences.]
4. **[Flow name]** — [2-3 sentences.]
```

---

### 2. Architecture Document

**Path:** `specs/00_project_overview/02_architecture.md`

The Architecture document defines the technical foundation. It is the most referenced document during development.

#### Required Contents

**Tech Stack Table**

A table with three columns: Layer, Technology, and Why. One row per architectural layer. The "Why" column must reference a discovery decision — it must explain the rationale, not just name the tool.

Layers to cover (include all that apply to the project):

| Layer | Example |
|---|---|
| Frontend framework | Next.js, React, Vue, SvelteKit |
| UI library | shadcn/ui, Material UI, Tailwind |
| State management | Zustand, Redux, Jotai, built-in |
| Data fetching | TanStack Query, SWR, tRPC |
| Backend | Supabase, Express, Fastify, Hono |
| ORM / query builder | Drizzle, Prisma, Kysely |
| Database | PostgreSQL, SQLite, MongoDB |
| Authentication | Supabase Auth, NextAuth, Clerk |
| AI provider | OpenAI, Anthropic, Google AI |
| File storage | Supabase Storage, S3, Cloudflare R2 |
| Build / tooling | Turborepo, Vite, tsup |
| Offline strategy | Service workers, IndexedDB, none |
| Validation | Zod, Valibot, ArkType |

Example row:

```
| Database | PostgreSQL (via Supabase) | Relational model fits the structured inventory + meal planning domain. Supabase provides managed Postgres with RLS, matching the BaaS decision from Discovery. |
```

**Project Structure**

An ASCII tree diagram of the monorepo or project layout. Every directory includes a brief comment explaining its purpose. The structure must account for all packages, apps, and workspaces implied by the tech stack.

```
project-root/
├── apps/
│   └── web/                  # Next.js frontend application
│       ├── app/              # App router pages and layouts
│       ├── components/       # React components (organized by domain)
│       ├── hooks/            # Custom React hooks
│       ├── lib/              # Client utilities and helpers
│       └── public/           # Static assets
├── packages/
│   ├── database/             # Drizzle schema, migrations, seed data
│   ├── shared/               # Shared types, constants, validation schemas
│   └── ai/                   # AI provider abstraction and prompts
├── supabase/
│   ├── migrations/           # SQL migration files
│   └── functions/            # Supabase Edge Functions (if any)
├── specs/                    # SDD specification documents
│   └── 00_project_overview/  # Vision, architecture, phases
├── turbo.json                # Turborepo pipeline configuration
├── package.json              # Root workspace configuration
└── .env.example              # Environment variable template
```

**Database Entities**

An ASCII diagram showing entity groups and their relationships at a high level. This is not a full schema — it is a domain-level grouping that shows how the major data areas connect.

```
┌─────────────────┐     ┌──────────────────────┐
│   AUTH TABLES    │     │   INVENTORY TABLES    │
│                  │     │                       │
│  users           │────▶│  pantry_items         │
│  profiles        │     │  categories           │
│  family_groups   │     │  locations             │
└─────────────────┘     └──────────┬────────────┘
                                   │
                                   ▼
                        ┌──────────────────────┐
                        │  MEAL PLANNING TABLES │
                        │                       │
                        │  recipes              │
                        │  meal_plans           │
                        │  shopping_lists       │
                        └──────────┬────────────┘
                                   │
                                   ▼
                        ┌──────────────────────┐
                        │     AI TABLES         │
                        │                       │
                        │  ai_suggestions       │
                        │  prompt_history       │
                        └──────────────────────┘
```

**Key Architectural Decisions**

Three to five paragraphs, each explaining a non-obvious technical choice. Each paragraph must include:

- What was chosen and why
- What alternatives were considered
- Why the alternatives were rejected

These cover decisions where reasonable people might disagree: why PWA instead of native, why this ORM over that one, why this auth library, why this AI approach. The goal is to prevent future second-guessing by documenting the reasoning now.

---

### 3. Phases Document

**Path:** `specs/00_project_overview/03_phases.md`

The Phases document defines the order of development. It breaks the project into sequential phases, each containing a set of features that can be specified and built as a unit.

#### Required Contents

**Overview Paragraph**

A brief summary stating the total number of phases, total features, and the general progression from foundation to complete product.

**Phase Tables**

One table per phase. Each table lists the features (spec folders) in that phase.

```markdown
## Phase 0: Foundation

| Spec Folder | Description | Dependencies |
|---|---|---|
| `01_scaffold` | Monorepo setup, tooling config, CI pipeline | None |
| `02_database` | Schema definition, migrations, seed data | 01_scaffold |
| `03_api_foundation` | Supabase client, RLS policies, base API helpers | 01_scaffold, 02_database |
| `04_ui_shell` | Layout, navigation, theme, responsive shell | 01_scaffold |
| `05_shared_schemas` | Zod schemas, shared types, validation utilities | 01_scaffold |
```

#### Phase Numbering Rules

- **Phase 0** is always **Foundation**. It includes scaffold, database setup, API foundation, UI shell, and shared types/schemas. No user-facing features. Everything else depends on Phase 0.
- **Phase 1** is always **Authentication** (if the project requires it). Authentication must come before any feature that depends on user identity.
- **Phase 2 and beyond** contain features grouped by domain, ordered by dependency. Features that depend on other features come in later phases.
- **Number format:** two-digit, zero-padded. Phases are `00_`, `01_`, `02_`, through `09_`, `10_`, and so on. Spec folders within phases follow the same convention.

#### Dependency Graph

An ASCII diagram showing phase-to-phase dependencies. Dependencies flow from top to bottom. Phases that can be developed in parallel are explicitly marked.

```
Phase 0: Foundation
       │
       ▼
Phase 1: Authentication
       │
       ├───────────────┐
       ▼               ▼
Phase 2: Inventory   Phase 3: User Profiles
       │               │        (parallel)
       ├───────────────┘
       ▼
Phase 4: Meal Planning
       │
       ▼
Phase 5: AI Integration
       │
       ▼
Phase 6: Polish & Analytics
```

Phases marked as parallel can be developed in any order or simultaneously, as long as their shared dependencies (above them in the graph) are complete.

#### Summary Stats

A brief summary at the end of the document:

```
Total phases:      7
Total features:    28
Total spec files:  112 (28 features x 4 specs each)
Estimated tests:   ~340
```

The "4 specs each" refers to the standard SDD spec set per feature (detail defined in later methodology phases). The test estimate is a rough projection based on feature complexity.

---

## Rules for Architecture

These rules ensure consistency and completeness across the three documents.

1. **Every technology in the stack table must have a "Why" that references a discovery decision.** If a technology cannot be traced back to a discovery decision, it either should not be in the stack or a discovery decision was missed.

2. **The project structure must account for all packages, apps, and workspaces mentioned in the stack.** If the stack table mentions Turborepo, the structure must show a monorepo layout. If it mentions Edge Functions, the structure must show where they live.

3. **Database entities must cover all features listed in the phases.** Every feature in the phase plan should map to at least one entity group. If a feature has no data, question whether it is a real feature or a UI-only concern that belongs inside another feature.

4. **The dependency graph must have no circular dependencies.** If Phase 3 depends on Phase 4 and Phase 4 depends on Phase 3, the phase boundaries are wrong. Restructure until the graph is a DAG (directed acyclic graph).

5. **Phase 0 Foundation specs are always:** scaffold, database, API foundation, UI shell, and shared schemas/types. These five form the minimum viable foundation. Additional foundation specs (e.g., CI/CD, monitoring) can be added but these five are mandatory.

6. **No phase should contain more than 8 features.** If a phase exceeds 8 features, split it into sub-phases or regroup by subdomain. Large phases create coordination problems and make progress hard to track.

---

## Approval Gate

Architecture is the last checkpoint before spec creation begins. Before proceeding to Phase C (Spec Authoring), Claude must:

1. **Present all three documents** (Vision, Architecture, Phases) in full.
2. **Explicitly ask for user approval.** Not a rhetorical "shall we proceed?" but a genuine gate: "Do you approve this architecture and phase plan? I will not begin writing specs until you confirm. If anything needs to change, now is the time."
3. **Incorporate requested changes.** If the user asks for modifications, make them and present the updated documents for re-approval.
4. **Confirm the final version.** Once approved, the architecture is locked. Changes after this point are possible but should be treated as scope changes, not casual edits.

No specs are created until the plan is approved. This gate exists because reworking specs after an architectural change is significantly more expensive than getting the architecture right before spec work begins.

---

## Anti-patterns

These are common mistakes that undermine Architecture. Avoid all of them.

| Anti-pattern | Why It Fails |
|---|---|
| **Listing technologies without explaining why** | A stack table without rationale is a shopping list, not architecture. Without "why", future decisions cannot reference the reasoning, and the stack becomes arbitrary. |
| **Creating phases that are too large (>8 features)** | Large phases are hard to estimate, hard to review, and hard to feel progress on. They also tend to hide internal dependencies that should be made explicit. |
| **Missing the dependency graph** | Without a visual dependency graph, teams make incorrect assumptions about what can be parallelized and what must be sequential. The graph prevents wasted work. |
| **Not showing the project file structure** | Developers need to know where things go before they start building. A missing structure leads to inconsistent organization that compounds over time. |
| **Skipping the vision document** | The vision document seems like fluff until someone joins the project mid-stream and has no idea what the project is for. It provides the context that makes all other documents meaningful. |
| **Approving architecture implicitly** | If Claude moves to spec creation without an explicit approval, the user may not realize they agreed to something. The gate must be obvious and require an active response. |
| **Copying a generic project structure** | The structure must reflect the actual stack and decisions. A React project structure pasted into a SvelteKit project creates confusion. Every directory must earn its place. |

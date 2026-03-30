# SDD: Spec-Driven Development

A methodology for building software projects where specification documents drive every phase — from initial idea to deployment. You write what you're building before you build it, and the specs themselves track progress.

## Quick Install

```bash
# Clone to your Claude Code methodology folder
git clone https://github.com/weknockdt/sdd.git ~/.claude/methodology

# Initialize SDD in a new project
cd your-project
bash ~/.claude/methodology/init.sh
```

Then tell Claude Code:
```
I want to plan this project using SDD. Here's what I'm building: [description]
```

## The 5 Phases

```
A. Discovery ──→ B. Architecture ──→ C. Spec Creation ──→ D. Implementation ──→ E. Lifecycle
   (questions)     (stack, phases)     (4 docs/feature)    (code + tracking)     (maintain)
```

**A. Discovery** — Transform a vague idea into concrete decisions through 3-4 rounds of structured questions. Covers platform, stack, AI, auth, offline, audience, feature depth.

**B. Architecture & Planning** — Design the tech stack, project structure, database entities, and development phases. Produce 3 overview documents. Get user approval.

**C. Spec Creation** — For each feature, create a folder with 4 documents:
- `01_requirement.md` — WHAT: user perspective, acceptance criteria, constraints, dependencies
- `02_design.md` — HOW: technical decisions, interfaces, file structure, discarded alternatives
- `03_implementation.md` — TRACKING: status, modified files, notes, changelog
- `04_test.md` — VERIFICATION: test cases from acceptance criteria, edge cases, results

**D. Implementation** — Read the spec → implement → update tracking docs → write tests → mark done → move to `completed/`.

**E. Lifecycle** — Add, split, deprecate, or reorder specs as the project evolves.

## When to Use SDD

- Greenfield projects of any size
- Projects where you want Claude Code as a co-pilot from day one
- Projects that need a paper trail of every architectural decision
- Teams that want to parallelize work via clear dependency graphs

## How to Start

Tell Claude Code:

```
I want to start a new project using SDD. Here's what I'm building:
[your 1-2 paragraph description]
```

Or for an existing project:

```
I want to adopt SDD for this project. Analyze the codebase and
generate a spec structure for the remaining work.
```

## File Reference

| File | What it covers |
|------|---------------|
| [01_discovery.md](01_discovery.md) | Discovery protocol: which questions to ask, how many rounds, when to stop |
| [02_architecture.md](02_architecture.md) | Architecture planning: stack table, project structure, phases, dependency graph |
| [03_spec_creation.md](03_spec_creation.md) | How to write specs: file-by-file guide, naming conventions, quality checklist |
| [04_implementation.md](04_implementation.md) | Implementation workflow: the per-feature loop, definition of done |
| [05_claude_integration.md](05_claude_integration.md) | How Claude Code participates at each phase |
| [06_lifecycle.md](06_lifecycle.md) | Ongoing management: adding, splitting, deprecating, reordering specs |
| [templates/](templates/) | Blank templates for specs and project overview documents |
| [prompts/](prompts/) | Copy-paste prompts for invoking each SDD phase with Claude Code |

## Project Structure Convention

```
my-project/
  specs/
    _template/              # Blank spec templates (4 files)
    _methodology/           # Project-specific SDD notes
    00_project_overview/    # Vision, architecture, phases
    completed/              # Finished specs move here
    [NN_feature_name]/      # Active specs (NN = phase number)
  src/                      # Source code
  ...
```

## Core Principles

1. **Specs before code** — Write what you're building before you build it
2. **4 documents per feature** — Requirement, design, implementation tracking, tests
3. **Decisions are documented** — Every "why" lives in design docs and discarded alternatives
4. **Progress is visible** — Status checkboxes and tracking tables show where everything stands
5. **Dependencies are explicit** — The dependency graph prevents blocked work
6. **Tests come from requirements** — Every acceptance criterion maps to at least one test case
7. **Completed means moved** — Done features go to `completed/`, keeping the active folder clean

## License

MIT — use it however you want.

# Lifecycle Management

## Purpose

Projects evolve. Features get added, removed, split, or reordered. Requirements change as users provide feedback. Technical constraints emerge during implementation that force design changes. None of this is a failure of planning — it is the normal trajectory of software development.

This document covers how to manage SDD specs over the lifetime of a project. The goal is to keep your spec directory accurate and useful as the project changes, so that at any point in time, the specs reflect the true state of the project: what's done, what's in progress, what's planned, and what was abandoned.

---

## Adding Features Mid-Project

When a new feature is needed after initial planning, follow these steps to integrate it cleanly into the existing spec structure.

### Steps

1. **Determine which phase it belongs to.** Place the feature based on its dependencies, not its topic. If the new feature depends on Phase 2 features, it belongs in Phase 2 or later — even if it's thematically related to Phase 1 features. The dependency graph dictates ordering.

2. **Create the spec folder** with the appropriate phase prefix:
   ```
   specs/[NN]_[new_feature]/
   ```
   Use the phase number prefix that matches where the feature fits in the dependency chain. If Phase 2 features are numbered 20-29, use the next available number in that range.

3. **Fill all 4 documents** following the templates:
   - `01_requirement.md` — Acceptance criteria for the new feature
   - `02_design.md` — Technical design, interfaces, file structure
   - `03_implementation.md` — Tracking document initialized to pending status
   - `04_test.md` — Test cases mapped to acceptance criteria

4. **Update `specs/00_project_overview/03_phases.md`** to include the new feature in the correct phase table. Add it to the feature list and update the dependency graph to show what it depends on and what depends on it.

5. **Update the dependency graph** if the new feature introduces dependencies that didn't exist before. Check whether any existing features should now depend on this new feature.

### If the Feature Creates a New Phase

Sometimes a new feature doesn't fit into any existing phase — its dependencies require a new grouping.

- Use the next available phase number.
- Add a new section to `03_phases.md` with the phase name, feature table, and updated dependency graph.
- Ensure the new phase's position in the dependency graph is consistent: all its dependencies come from earlier phases, and all features that depend on it are in later phases.

---

## Splitting a Large Spec

During design or implementation, you may discover that a feature is too large for a single spec. Signs that a spec needs splitting: the design doc exceeds 300 lines, the acceptance criteria cover multiple distinct workflows, or implementation is estimated at more than a few days of work.

### Steps

1. **Identify the natural split point.** Common split boundaries:
   - UI vs API (frontend and backend become separate specs)
   - By sub-workflow (e.g., "user management" splits into "registration," "authentication," and "profile management")
   - By data domain (e.g., "reporting" splits into "data aggregation" and "report rendering")

2. **Create new spec folders** for each sub-feature. Each gets its own folder and its own set of 4 documents.

3. **Each sub-feature gets its own complete 4 documents.** Don't leave partial specs — every sub-feature must have full requirement, design, implementation, and test documents. The design docs for sub-features can reference each other for shared interfaces.

4. **Handle the original spec** in one of two ways:
   - **Delete it** if the sub-features fully replace it. This is the cleaner approach.
   - **Keep it as a parent reference** that describes the overall feature and links to the sub-feature specs. This is useful when the sub-features need to be understood as parts of a larger whole.

5. **Update dependencies.** Any spec that previously depended on the original feature now depends on the relevant sub-feature(s). Some may depend on all sub-features; others may only need one. Review each dependency and update it precisely.

---

## Deprecating a Spec

When a feature is no longer needed — whether due to changing requirements, a pivot in product direction, or discovery that it's technically infeasible — deprecate it cleanly rather than just deleting the folder.

### Steps

1. **Add a deprecation notice** at the top of `01_requirement.md`:
   ```
   > **DEPRECATED** (YYYY-MM-DD): This feature was removed because [reason].
   ```
   The reason is important. Future contributors (including future you) will want to know why this feature was cut. Was it descoped? Replaced by something else? Technically infeasible? The reason prevents the feature from being accidentally re-proposed.

2. **Move the folder to `specs/deprecated/`.** Create this directory if it doesn't already exist. The deprecated folder preserves the history and design thinking without cluttering the active spec directory.

3. **Update `03_phases.md`** to remove or strike through the feature in the phase table. If removing, make sure the feature count and dependency graph are updated. If striking through, add a note explaining the deprecation.

4. **Update dependent specs.** Any spec that listed the deprecated feature as a dependency needs to be reviewed. Either the dependency is no longer needed (remove it) or it needs to be redirected to a replacement feature (update it).

---

## Reordering Phases

Phase numbers in folder names are informational, not authoritative. The dependency graph in `specs/00_project_overview/03_phases.md` is the single source of truth for execution order.

### When Phases Need Reordering

This typically happens when:
- A dependency is discovered that changes the critical path
- A high-priority feature needs to move earlier
- A phase turns out to be independent and can be parallelized with another phase

### Steps

1. **Update `03_phases.md`** with the new order and revised dependency graph. This is the only required step. The phase document must accurately reflect the new execution sequence.

2. **Folder names do NOT need to be renamed.** The numeric prefix in folder names is a hint for human readability, not a constraint the system enforces. A folder named `30_payment_processing` can be executed in Phase 2 if the dependency graph says so.

3. **If you want clean naming**, rename the folders and update all references:
   - Grep all spec files for references to the old folder names
   - Update dependency lists in every affected `01_requirement.md` and `02_design.md`
   - Update `03_phases.md` with the new folder names
   - This is cosmetic but can help with clarity on large projects

---

## Mid-Project Adoption

SDD can be adopted for existing projects that already have code. The process retroactively creates specs for completed work and forward-creates specs for remaining work, giving you a unified view of the entire project.

### Steps

1. **Claude analyzes the existing code** using Explore agents. It reads the directory structure, examines key files, identifies patterns, and maps out what has been built so far.

2. **Generate `00_project_overview/` documents** describing the current state of the project:
   - `01_vision.md` — The project's purpose and goals as understood from the code and any existing documentation
   - `02_architecture.md` — The actual architecture: tech stack, patterns in use, data models, API structure
   - `03_phases.md` — All features (done and remaining) organized into phases

3. **For already-built features:** Create spec folders with all 4 documents. Mark them as complete in `03_implementation.md` with references to the existing code files. Move them to `specs/completed/`. This documents what exists and how it was built.

4. **For remaining work:** Create spec folders as normal with pending status. These follow the standard SDD process from here — design review, then implementation.

5. **Result:** A complete spec map covering both completed and remaining work. Any contributor can look at the specs directory and understand the full project — what's done, what's planned, and how everything fits together.

---

## Phase Status Dashboard

Maintain a living dashboard at `specs/_methodology/phase_status.md` for at-a-glance project status. This file is updated after completing or starting any feature.

### Format

```markdown
# Phase Status

| Phase | Name | Specs | Complete | In Progress | Pending |
|-------|------|-------|----------|-------------|---------|
| 0 | Foundation | 5 | 5 | 0 | 0 |
| 1 | Auth | 5 | 3 | 1 | 1 |
| 2 | Drive | 4 | 0 | 2 | 2 |
| 3 | Sharing | 3 | 0 | 0 | 3 |
| 4 | Polish | 4 | 0 | 0 | 4 |

Last updated: YYYY-MM-DD
```

### Maintenance Rules

- Update the dashboard whenever a feature changes status (pending to in-progress, in-progress to complete).
- The numbers should match reality. If the dashboard says Phase 1 has 3 complete specs, there should be 3 specs with complete status in the Phase 1 range.
- Include the "Last updated" date so stale dashboards are identifiable.
- Claude can generate this dashboard automatically by scanning all `03_implementation.md` files for their status fields.

---

## Scaling to Large Projects

For projects with 50+ features, the flat `specs/` directory becomes unwieldy. Use sub-directories to organize by phase.

### Directory Structure for Large Projects

```
specs/
  00_project_overview/
  phase_01_foundation/
    01_database_setup/
    02_auth_system/
    03_api_framework/
  phase_02_core/
    04_user_management/
    05_data_models/
    06_business_logic/
  phase_03_features/
    07_dashboard/
    08_reporting/
    09_notifications/
  completed/
    phase_00/
    phase_01/
  deprecated/
  _methodology/
    phase_status.md
    project_decisions.md
```

### Guidelines

- Each phase gets its own directory under `specs/`.
- Feature folders within a phase directory retain their numeric prefix for global ordering.
- The `completed/` folder mirrors the phase structure: `completed/phase_01/`, `completed/phase_02/`, etc.
- The `_methodology/` directory holds project-level tracking documents that aren't feature specs.
- This structure works well up to roughly 200 features. Beyond that, consider breaking the project into separate repositories or services, each with their own SDD specs.

---

## Project Retrospective

After completing a major phase or the entire project, conduct a retrospective to improve both the project and the methodology.

### Steps

1. **Review which specs needed significant design changes during implementation.** If a spec's `02_design.md` was heavily modified during implementation, that indicates the design phase missed something. Look for patterns: were the missed items related to a specific technology? A specific type of feature? A specific kind of integration?

2. **Document lessons learned** in `specs/_methodology/project_decisions.md`. This file captures:
   - Key technical decisions and why they were made
   - Design patterns that worked well and should be reused
   - Approaches that failed and should be avoided
   - Assumptions that turned out to be wrong
   - External dependencies that caused problems

3. **Update the methodology itself** if you discovered improvements to the process. SDD is designed to be adapted. If you found that a fifth document type would be useful, or that the template needs an additional section, or that a particular workflow order works better — feed that back into the methodology docs.

---

## Anti-patterns

These are common mistakes that undermine the value of SDD. Watch for them and correct them early.

- **Not updating `03_phases.md` when adding features.** The phase overview document is the project's map. When it doesn't reflect reality, everyone navigating by it gets lost. Every time you add, remove, or move a feature, update the phases document.

- **Leaving deprecated specs in the active folder.** A deprecated spec sitting alongside active specs creates confusion. Someone will read it, think it's planned work, and either implement it unnecessarily or design around a feature that won't exist. Move deprecated specs to `specs/deprecated/` immediately.

- **Renaming phase folders without updating dependency references.** If you rename `20_user_auth` to `15_user_auth`, every spec that references `20_user_auth` in its dependency list is now pointing at nothing. Either update all references or don't rename.

- **Having circular dependencies between specs.** If Feature A depends on Feature B and Feature B depends on Feature A, neither can be implemented first. This is a design problem, not a scheduling problem. Resolve it by splitting one of the features, extracting the shared dependency into its own spec, or re-examining whether the dependency is real.

- **Starting implementation on a feature that has no spec.** This is the most fundamental violation of SDD. Without a spec, there are no acceptance criteria to meet, no design to follow, no tests to verify against, and no tracking to update. The implementation might work, but it can't be verified, maintained, or understood by the next person who touches it. Write the spec first, even if it takes an extra 15 minutes.

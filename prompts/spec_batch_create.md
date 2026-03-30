# Prompt: Create Specs for a Phase

Use this to generate all spec folders for a specific phase.

---

```
Create SDD spec folders for Phase [N] as defined in specs/00_project_overview/03_phases.md.

For each feature in that phase:
1. Create the folder specs/[NN_feature_name]/
2. Write all 4 files following the templates in specs/_template/
3. Requirements: specific, testable acceptance criteria (8-20 per feature)
4. Design: concrete TypeScript interfaces, file structure table, at least 1 discarded alternative
5. Implementation: status pending, file tracking table from design
6. Tests: one test case per acceptance criterion minimum, edge cases listed
7. Ensure dependencies reference correct spec folder names

Use parallel agents for speed — create 3-5 features simultaneously.
After creation, verify each folder has exactly 4 files.
```

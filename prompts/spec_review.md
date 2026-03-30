# Prompt: Review a Spec for Completeness

Use this to check if a spec is ready for implementation.

---

```
Review the spec in specs/[NN_feature_name]/ for completeness.

Quality checklist:
- [ ] Every acceptance criterion in 01_requirement.md is specific and testable
- [ ] Every acceptance criterion maps to at least one test case in 04_test.md
- [ ] 02_design.md has concrete TypeScript interfaces (not placeholders)
- [ ] 02_design.md file structure table lists all files to create/modify
- [ ] 02_design.md discarded alternatives has at least 1 entry
- [ ] Dependencies in 01_requirement.md reference existing spec folder names
- [ ] Constraints include measurable targets where applicable
- [ ] 04_test.md edge cases section is filled
- [ ] 03_implementation.md has the file tracking table populated from design

Report issues as a numbered list with specific suggestions to fix each one.
```

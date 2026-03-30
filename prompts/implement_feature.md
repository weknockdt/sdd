# Prompt: Implement a Feature

Use this to implement a single feature from its spec.

---

```
Implement the feature specified in specs/[NN_feature_name]/.

Steps:
1. Read all 4 spec files in that folder completely
2. Verify all dependencies listed in 01_requirement.md are in specs/completed/
3. Set 03_implementation.md status to `in-progress`
4. Implement according to 02_design.md file structure and interfaces
5. If the design needs adjustment, update 02_design.md FIRST, log in changelog
6. Update 03_implementation.md as you go (mark files done, add notes)
7. Write tests matching each case in 04_test.md
8. Run tests, record pass/fail results in 04_test.md
9. When all criteria are met: check all boxes in 01_requirement.md, set status to `done`
10. Move the folder to specs/completed/
```

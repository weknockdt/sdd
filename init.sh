#!/bin/bash
# SDD — Initialize a new project with spec structure
# Usage: cd your-project && bash ~/.claude/methodology/init.sh
# Or:   curl -fsSL https://raw.githubusercontent.com/weknockdt/sdd/main/init.sh | bash

set -e

SDD_HOME="${SDD_HOME:-$HOME/.claude/methodology}"

echo "Initializing SDD in $(pwd)..."

# Create spec directories
mkdir -p specs/_template
mkdir -p specs/_methodology
mkdir -p specs/00_project_overview
mkdir -p specs/completed

# Copy templates
if [ -d "$SDD_HOME/templates/_template" ]; then
  cp "$SDD_HOME/templates/_template/"*.md specs/_template/
  echo "  ✓ Templates copied to specs/_template/"
else
  echo "  ⚠ SDD not installed at $SDD_HOME — creating minimal templates"
  for f in 01_requirement.md 02_design.md 03_implementation.md 04_test.md; do
    touch "specs/_template/$f"
  done
fi

# Create project methodology reference
cat > specs/_methodology/README.md << 'EOF'
# SDD Methodology

This project uses SDD (Spec-Driven Development).
Full docs: ~/.claude/methodology/README.md

## Quick Reference
Each feature lives in `specs/[NN_feature_name]/` with 4 files:
- `01_requirement.md` — WHAT (user perspective, acceptance criteria)
- `02_design.md` — HOW (technical decisions, interfaces)
- `03_implementation.md` — TRACKING (status, files, changelog)
- `04_test.md` — VERIFICATION (test cases, results)
EOF

cat > specs/_methodology/project_decisions.md << 'EOF'
# Project Decisions

Project-specific conventions and deviations from standard SDD.

## Language
- Spec content in: English

## Testing Framework
- Unit/Integration: [TBD]
- E2E: [TBD]

## Deviations from Standard SDD
- None
EOF

cat > specs/_methodology/phase_status.md << 'EOF'
# Phase Status

| Phase | Name | Specs | Complete | In Progress | Pending |
|-------|------|-------|----------|-------------|---------|
| 0 | Foundation | 0 | 0 | 0 | 0 |

Last updated: $(date +%Y-%m-%d)

## Next Action
Run SDD Discovery to define the project.
EOF

echo "  ✓ Methodology reference created in specs/_methodology/"
echo ""
echo "✓ SDD initialized!"
echo ""
echo "Next: Tell Claude Code:"
echo '  "I want to plan this project using SDD. Here'\''s what I'\''m building: [description]"'

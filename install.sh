#!/bin/bash
# SDD (Spec-Driven Development) — Install Script
# Copies the methodology to ~/.claude/methodology/
# Usage: curl -fsSL https://raw.githubusercontent.com/weknockdt/sdd/main/install.sh | bash

set -e

TARGET="$HOME/.claude/methodology"
REPO_URL="https://github.com/weknockdt/sdd.git"

echo "Installing SDD methodology to $TARGET..."

if [ -d "$TARGET/.git" ]; then
  echo "Updating existing installation..."
  cd "$TARGET" && git pull origin main
else
  if [ -d "$TARGET" ]; then
    echo "Backing up existing files to $TARGET.bak..."
    mv "$TARGET" "$TARGET.bak"
  fi
  git clone "$REPO_URL" "$TARGET"
fi

echo ""
echo "✓ SDD installed at $TARGET"
echo ""
echo "To start a new project with SDD, tell Claude Code:"
echo '  "I want to start a new project using SDD. Here'\''s what I'\''m building: [description]"'
echo ""
echo "Docs: $TARGET/README.md"

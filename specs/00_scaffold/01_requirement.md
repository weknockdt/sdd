# Monorepo Scaffold

## Status
- [ ] Requirement (this document)
- [ ] Design
- [ ] Implementation
- [ ] Tests

## Description

The monorepo scaffold establishes the foundational project structure for WeKnock Finances v2. When this feature is complete, a developer can clone the repository, run `npm install` at the root, and immediately begin working in any of the three packages (server, client, shared) with full TypeScript type-checking, linting, testing, and hot-reload development scripts. The CLAUDE.md file at the root provides Claude Code with the SDD methodology rules so that every AI-assisted coding session follows the spec-driven workflow.

## Acceptance Criteria

- [ ] Root `package.json` declares npm workspaces for `packages/server`, `packages/client`, and `packages/shared`
- [ ] `npm install` at root resolves all dependencies and hoists correctly; no phantom dependency issues
- [ ] `packages/shared` builds and is importable from both `packages/server` and `packages/client` as `@finanzas/shared`
- [ ] TypeScript compiles without errors in all three packages (`npm run typecheck` at root)
- [ ] TypeScript project references are configured so changes in `shared` propagate to `server` and `client`
- [ ] ESLint runs across all packages with a shared base config (`npm run lint` at root)
- [ ] Vitest is configured and can execute a placeholder test in each package (`npm run test` at root)
- [ ] `npm run dev:server` starts the server with hot-reload (ts-node-dev or tsx)
- [ ] `npm run dev:client` starts the Vite dev server with HMR
- [ ] `.env.example` documents all required environment variables with placeholder values
- [ ] `.gitignore` excludes `node_modules/`, `dist/`, `.env`, IDE files, and OS artifacts
- [ ] `CLAUDE.md` exists at root and contains SDD methodology rules, project conventions, and coding standards

## Constraints

- Node.js >= 20 LTS
- npm >= 10 (npm workspaces; no Yarn, no pnpm)
- TypeScript 5.x strict mode in all packages
- ESLint 9.x flat config format
- Vitest 3.x (Vite-native, fast execution)
- No Turborepo or Nx — npm workspaces are sufficient for 3 packages
- All package names scoped under `@finanzas/` (e.g., `@finanzas/server`, `@finanzas/client`, `@finanzas/shared`)
- Target: ES2022 for server, ESNext for client (Vite handles downleveling)

## Dependencies

None. This is the first feature in Phase 0 and has no spec dependencies. All other Phase 0 features depend on this scaffold.

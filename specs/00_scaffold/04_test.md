# Monorepo Scaffold — Tests

## Test Cases

### Case 1: npm install succeeds from clean state
- **Input:** Delete `node_modules/` at root and all packages, run `npm install` from root
- **Expected:** Exit code 0, `node_modules/` created at root, symlinks exist for `@finanzas/shared` in server and client `node_modules`
- **Type:** integration

### Case 2: Shared package builds successfully
- **Input:** Run `npm run build -w packages/shared`
- **Expected:** Exit code 0, `packages/shared/dist/index.js` and `packages/shared/dist/index.d.ts` are generated
- **Type:** integration

### Case 3: Server resolves @finanzas/shared import
- **Input:** In `packages/server/src/index.ts`, add `import '@finanzas/shared'` and run TypeScript compile
- **Expected:** TypeScript resolves the import without errors, no "module not found" diagnostics
- **Type:** integration

### Case 4: Client resolves @finanzas/shared import
- **Input:** In `packages/client/src/main.tsx`, add `import '@finanzas/shared'` and run TypeScript compile
- **Expected:** TypeScript resolves the import without errors, no "module not found" diagnostics
- **Type:** integration

### Case 5: TypeScript compiles all packages
- **Input:** Run `npm run typecheck` at root (invokes `tsc --build`)
- **Expected:** Exit code 0, no type errors across any package
- **Type:** integration

### Case 6: ESLint passes on scaffold code
- **Input:** Run `npm run lint` at root
- **Expected:** Exit code 0, no lint errors or warnings on the scaffold files
- **Type:** integration

### Case 7: Vitest runs placeholder tests
- **Input:** Run `npm run test` at root
- **Expected:** Vitest discovers and passes at least one placeholder test in each package (shared, server, client); exit code 0
- **Type:** integration

### Case 8: Dev server starts (server)
- **Input:** Run `npm run dev:server`, wait for ready message
- **Expected:** Process starts without errors, outputs a "listening on port" message, responds to SIGTERM gracefully
- **Type:** integration

### Case 9: Dev server starts (client)
- **Input:** Run `npm run dev:client`, wait for Vite ready message
- **Expected:** Vite dev server starts, outputs local URL (e.g., `http://localhost:5173`), HMR WebSocket is available
- **Type:** integration

### Case 10: .env.example contains all required variables
- **Input:** Read `.env.example` and verify documented variables
- **Expected:** File contains at minimum: `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET`, `PORT`, `VITE_API_URL`, `ANTHROPIC_API_KEY`, `GOOGLE_MAPS_API_KEY` with placeholder values and comments
- **Type:** unit

### Case 11: .gitignore excludes expected patterns
- **Input:** Create files matching ignored patterns (e.g., `.env`, `dist/`, `node_modules/`) and run `git status`
- **Expected:** None of the ignored files appear in `git status` output
- **Type:** integration

### Case 12: CLAUDE.md exists with SDD rules
- **Input:** Read `CLAUDE.md` at project root
- **Expected:** File contains SDD workflow instructions (check specs before coding, update implementation tracking), project coding conventions, and references to the `specs/` directory structure
- **Type:** unit

## Edge Cases

- Running `npm install` from inside a package directory instead of root should still work via workspace hoisting
- TypeScript strict mode flags catch implicit `any` types — placeholder files must not have type errors
- ESLint must not conflict with TypeScript's own checks (e.g., no-unused-vars vs @typescript-eslint/no-unused-vars)
- Vite dev server and tsx watch must not conflict when both are running simultaneously (different ports)
- Windows path separators in tsconfig references must resolve correctly (forward slashes in JSON)

## Results

| Case | Status | Date |
|------|--------|------|
| 1 | pending | |
| 2 | pending | |
| 3 | pending | |
| 4 | pending | |
| 5 | pending | |
| 6 | pending | |
| 7 | pending | |
| 8 | pending | |
| 9 | pending | |
| 10 | pending | |
| 11 | pending | |
| 12 | pending | |

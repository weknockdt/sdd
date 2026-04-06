# Monorepo Scaffold — Design

## Technical Decisions

**npm workspaces over Turborepo/Nx**
The project has exactly 3 packages: server, client, and shared. npm workspaces provide dependency hoisting, cross-package linking, and root-level script orchestration out of the box. Turborepo adds caching and task graph optimization, but those benefits are negligible with 3 packages and add configuration complexity. The `--workspace` and `--workspaces` flags in npm 10 cover all our orchestration needs (run scripts across packages, install to specific workspaces).

**TypeScript project references for incremental builds**
Each package has its own `tsconfig.json` that extends a root `tsconfig.base.json`. The server and client tsconfigs declare a project reference to shared. This enables `tsc --build` for incremental compilation — when only shared types change, TypeScript recompiles only the affected dependency chain. The root `tsconfig.json` acts as the solution file that references all three packages for the `typecheck` script.

**ESLint 9 flat config with shared rules**
A single `eslint.config.js` at the root uses the flat config format introduced in ESLint 9. It defines base TypeScript rules applied to all packages, with per-package overrides (e.g., React plugin and JSX rules for client only). This avoids duplicating ESLint configs in each package and keeps lint rules consistent.

**Vitest with workspace configuration**
A root `vitest.workspace.ts` file defines the three test projects (server, client, shared). Each package can have its own `vitest.config.ts` for environment-specific settings (e.g., `jsdom` environment for client, `node` for server). The root `npm run test` invokes Vitest in workspace mode, running all tests across packages in a single process with shared module caching.

**tsx for server development**
`tsx` (TypeScript Execute) replaces `ts-node-dev` for the server dev script. It uses esbuild under the hood for near-instant TypeScript transpilation and supports watch mode natively via `tsx watch`. It requires zero configuration — no special tsconfig settings, no loader flags — and handles ESM/CJS interop transparently.

**CLAUDE.md as SDD enforcement**
The CLAUDE.md file at the project root is read by Claude Code at the start of every session. It contains: (1) the SDD workflow rules (always check specs before coding, update implementation tracking after changes), (2) project coding conventions (naming, file organization, import patterns), and (3) critical constraints (JSON-RPC 2.0 protocol, no REST endpoints, Zod for all validation). This file is the single source of truth for AI-assisted development behavior.

## Interfaces

```typescript
// Root package.json workspaces configuration
{
  "name": "finanzas-v2",
  "private": true,
  "workspaces": [
    "packages/shared",
    "packages/server",
    "packages/client"
  ]
}

// packages/shared/package.json
{
  "name": "@finanzas/shared",
  "main": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "exports": {
    ".": {
      "import": "./dist/index.js",
      "types": "./dist/index.d.ts"
    }
  }
}

// packages/server/package.json
{
  "name": "@finanzas/server",
  "dependencies": {
    "@finanzas/shared": "*"
  }
}

// packages/client/package.json
{
  "name": "@finanzas/client",
  "dependencies": {
    "@finanzas/shared": "*"
  }
}
```

```typescript
// tsconfig.base.json — shared compiler options
{
  "compilerOptions": {
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true,
    "moduleResolution": "bundler"
  }
}

// packages/shared/tsconfig.json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "target": "ES2022",
    "module": "ES2022",
    "outDir": "./dist",
    "rootDir": "./src"
  },
  "include": ["src"]
}

// packages/server/tsconfig.json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "target": "ES2022",
    "module": "ES2022",
    "outDir": "./dist",
    "rootDir": "./src"
  },
  "include": ["src"],
  "references": [
    { "path": "../shared" }
  ]
}

// packages/client/tsconfig.json (extends Vite defaults)
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "target": "ESNext",
    "module": "ESNext",
    "jsx": "react-jsx",
    "outDir": "./dist",
    "rootDir": "./src"
  },
  "include": ["src"],
  "references": [
    { "path": "../shared" }
  ]
}
```

## File Structure

| File | Action | Description |
|------|--------|-------------|
| `package.json` | create | Root workspace config with workspaces array and root-level scripts |
| `tsconfig.base.json` | create | Shared TypeScript compiler options inherited by all packages |
| `tsconfig.json` | create | Root solution tsconfig referencing all 3 packages for `tsc --build` |
| `eslint.config.js` | create | ESLint 9 flat config with TypeScript rules and React overrides |
| `vitest.workspace.ts` | create | Vitest workspace definition for multi-package test execution |
| `.env.example` | create | Environment variable template (DATABASE_URL, REDIS_URL, JWT_SECRET, etc.) |
| `.gitignore` | create | Ignore patterns for node_modules, dist, .env, IDE, OS files |
| `CLAUDE.md` | create | SDD rules, coding conventions, project constraints for Claude Code |
| `packages/shared/package.json` | create | Shared package config with exports and build script |
| `packages/shared/tsconfig.json` | create | TypeScript config for shared package |
| `packages/shared/src/index.ts` | create | Barrel export (placeholder) |
| `packages/server/package.json` | create | Server package config with dev/build/test scripts, depends on @finanzas/shared |
| `packages/server/tsconfig.json` | create | TypeScript config with project reference to shared |
| `packages/server/src/index.ts` | create | Server entry point placeholder |
| `packages/server/.env.example` | create | Server-specific env vars (PORT, DATABASE_URL, REDIS_URL) |
| `packages/client/package.json` | create | Client package config with dev/build/test scripts, depends on @finanzas/shared |
| `packages/client/tsconfig.json` | create | TypeScript config with JSX and project reference to shared |
| `packages/client/vite.config.ts` | create | Vite config with React plugin and path aliases |
| `packages/client/tailwind.config.js` | create | TailwindCSS configuration with content paths |
| `packages/client/postcss.config.js` | create | PostCSS config for TailwindCSS and autoprefixer |
| `packages/client/index.html` | create | Vite HTML entry point |
| `packages/client/src/main.tsx` | create | React app entry point placeholder |
| `packages/client/src/index.css` | create | Tailwind base/components/utilities directives |
| `packages/shared/vitest.config.ts` | create | Vitest config for shared (node environment) |
| `packages/server/vitest.config.ts` | create | Vitest config for server (node environment) |
| `packages/client/vitest.config.ts` | create | Vitest config for client (jsdom environment) |

## Discarded Alternatives

**Turborepo**
Considered for build caching and task graph orchestration. Rejected because 3 packages do not generate enough build overhead to justify the additional dependency and configuration. Turborepo's value scales with the number of packages — at 3 packages, npm workspaces scripts with `--workspaces` flag provide equivalent functionality. Can be introduced later if the package count grows.

**Yarn workspaces / pnpm**
Both offer workspace features comparable to npm. Rejected because the team uses npm, the architecture document specifies npm workspaces, and switching package managers introduces friction (different lockfile formats, CI config changes, Plug'n'Play complications with Yarn). npm 10 workspaces are stable and sufficient.

**Individual ESLint configs per package**
Considered placing separate `eslint.config.js` in each package for isolation. Rejected because it leads to rule drift between packages and triples the maintenance burden. A single root config with per-package overrides (using glob patterns like `packages/client/**/*.tsx`) keeps rules consistent while allowing package-specific plugins.

**ts-node-dev instead of tsx**
The traditional choice for TypeScript server development. Rejected because ts-node requires explicit loader configuration for ESM, has slower startup due to TypeScript's full type-checker, and needs careful tsconfig alignment. tsx uses esbuild for near-instant transpilation, handles ESM natively, and requires zero configuration.

**Monorepo with separate repositories (polyrepo)**
Considered using separate git repositories for server, client, and shared with npm link or git submodules. Rejected because cross-package type changes require coordinated PRs across repos, versioning shared types becomes a release management burden, and atomic commits spanning server+shared+client are impossible. A monorepo keeps everything in sync by design.

# Finanzas v2 - WeKnock Financial Management Platform

## Project Overview
Modern replacement for the legacy Java/ZK Framework financial management system for delivery logistics. Manages orders, fees, invoices, payments, adjustments, drivers, and establishments.

## Architecture
- **Monorepo** with npm workspaces: `packages/server`, `packages/client`, `packages/shared`
- **API Protocol**: JSON-RPC 2.0 over HTTP (`POST /rpc`) and WebSocket (`/ws`)
- **Server**: Node.js + TypeScript + Express + Prisma ORM
- **Client**: React 19 + Vite + TailwindCSS + Recharts
- **Database**: PostgreSQL
- **AI**: Claude API (Anthropic SDK) for financial analysis

## Commands
- `npm run dev` - Start both server and client in dev mode
- `npm run dev:server` - Start only the server (port 3001)
- `npm run dev:client` - Start only the client (port 5173)
- `npm run build` - Build all packages
- `npm run db:generate` - Generate Prisma client
- `npm run db:migrate` - Run database migrations

## Key Patterns

### JSON-RPC 2.0 Methods
All API methods follow the `namespace.action` pattern:
- `auth.login`, `auth.me`, `auth.changePassword`
- `orders.search`, `orders.create`, `orders.review`, `orders.cancel`
- `invoices.search`, `invoices.create`, `invoices.markAsPaid`
- `payments.search`, `payments.create`, `payments.delete`
- `adjustments.search`, `adjustments.create`, `adjustments.update`
- `dashboard.admin`, `dashboard.restaurant`
- `establishments.search`, `establishments.create`
- `ai.analyze`, `ai.chat`

### Adding a New Module
1. Create module in `packages/server/src/modules/<name>/index.ts`
2. Export methods as `Record<string, RpcHandler>`
3. Register in `packages/server/src/index.ts` via `rpcEngine.registerModule()`
4. Add Prisma models if needed in `schema.prisma`

### Business Rules (from legacy)
- Order statuses: 400 (Processing) -> 500 (Reviewed) -> 600 (Invoiced)
- Canceled = BusinessKindCode + 1000
- Business kinds: 100 (On-Demand), 200 (Exclusive), 300 (Catering), 400 (On-Route)
- Invoiced orders (status 600) cannot be modified
- Fee calculations differ by business kind (see `fee-calculator.ts`)
- Adjustments cannot be modified if invoiced or paid
- Payments cascade-update invoice balances

### Auth & Roles
- `admin` - Full access to all modules
- `restaurant` - Orders and reports only
- `driver` - Orders (read-only)
- JWT tokens, BCrypt passwords (PHP-compatible)

## Directory Structure
```
packages/
  shared/src/index.ts        - Shared types, enums, interfaces
  server/
    prisma/schema.prisma      - Database schema
    src/
      rpc/engine.ts           - JSON-RPC 2.0 engine
      rpc/transport.ts        - HTTP & WebSocket transports
      middleware/auth.ts       - JWT auth middleware
      modules/                 - Business logic modules
      database/client.ts       - Prisma client
  client/
    src/
      lib/rpc-client.ts       - JSON-RPC 2.0 client
      stores/auth-store.ts    - Zustand auth state
      hooks/use-rpc.ts        - React hooks for RPC
      components/layout/       - Sidebar, Header, AppLayout
      components/modules/      - Page components per module
```

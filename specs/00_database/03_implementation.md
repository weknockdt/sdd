# Database Schema & Seed Data — Implementation

## Status
`pending`

## Modified Files

| File | Status | Notes |
|------|--------|-------|
| `packages/server/prisma/schema.prisma` | pending | 27 Prisma models with relations, indexes, @@map directives |
| `packages/server/prisma/seed.ts` | pending | Idempotent seed: 4 business kinds, 7 payment methods, admin user, Miami-Dade zone |
| `packages/server/src/database/client.ts` | pending | PrismaClient singleton with logging config |
| `packages/server/package.json` | pending | Add prisma.seed config, ts-node dev dependency |
| `.env.example` | pending | Add DATABASE_URL template |

## Implementation Notes

### Step 1: Schema file
Copy the full Prisma schema from `02_design.md` into `packages/server/prisma/schema.prisma`. Fix the `Consortium.businessKind` relation — it should be a single FK, not a list:
```
businessKindId Int @map("business_kind_id")
businessKind   BusinessKind @relation(fields: [businessKindId], references: [id])
```

### Step 2: Prisma Client singleton
Create `packages/server/src/database/client.ts`:
```typescript
import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development'
      ? ['query', 'info', 'warn', 'error']
      : ['warn', 'error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}
```

### Step 3: Seed script
Create `packages/server/prisma/seed.ts` using `upsert` for idempotency:
- Business kinds: upsert by `code` using `where: { code }` (requires unique constraint)
- Payment methods: upsert by `name` using `where: { name }` (requires unique constraint)
- Admin group: upsert by `id: 1` or create-if-not-exists pattern
- Admin person: upsert by `id: 1`
- Admin user: upsert by `name: "s.admin"` (requires unique constraint on `name`)
- Miami-Dade zone: upsert by `id: 1`
- Password hash: use `bcrypt.hashSync("admin123", 10)` with standard `$2b$` prefix

### Step 4: Package config
Add to `packages/server/package.json`:
```json
{
  "prisma": {
    "seed": "npx ts-node --compiler-options {\"module\":\"CommonJS\"} prisma/seed.ts"
  }
}
```

### Step 5: Generate and migrate
```bash
cd packages/server
npx prisma generate        # Generate typed client
npx prisma migrate dev --name init  # Create initial migration
npx prisma db seed         # Run seed script
```

### Step 6: Validate
- Run `npx prisma validate` to confirm schema is valid
- Run `npx tsc --noEmit` to confirm generated client types compile
- Connect to MySQL and verify all 27 tables exist with correct `biz_`/`sys_` prefixes
- Verify seed data: `SELECT * FROM biz_business_kind;` should return 4 rows

## Changelog

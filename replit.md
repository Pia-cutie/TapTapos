# TapTapos

A full-stack Tap-to-Order POS system for small and medium businesses — restaurants, cafes, retail stores, bakeries, salons, gyms, and more.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string
- Required env: `CLERK_SECRET_KEY`, `CLERK_PUBLISHABLE_KEY` — Clerk auth (Replit-managed)
- Required env: `VITE_CLERK_PUBLISHABLE_KEY` — Clerk publishable key for web frontend

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5 + `@clerk/express` (auth middleware)
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec) → `lib/api-client-react` (React Query hooks) + `lib/api-zod` (Zod schemas)
- Build: esbuild (CJS bundle)
- Web frontend: React + Vite + Wouter + shadcn/ui + Clerk

## Where things live

- `lib/api-spec/openapi.yaml` — source of truth for all API contracts
- `lib/api-spec/orval.config.ts` — codegen config (generates api-client-react + api-zod)
- `lib/db/src/schema/` — Drizzle schema tables (one file per domain)
- `lib/api-zod/src/generated/api.ts` — generated Zod validators (do not hand-edit)
- `lib/api-client-react/src/generated/api.ts` — generated React Query hooks (do not hand-edit)
- `artifacts/api-server/src/routes/` — Express route handlers (one file per domain)
- `artifacts/api-server/src/middlewares/auth.ts` — Clerk auth middleware
- `artifacts/web/src/` — React web admin dashboard

## Architecture decisions

- Contract-first API: OpenAPI spec drives Zod validators AND React Query hooks via Orval codegen
- Orval codegen barrel fix: after `orval` runs, the codegen script overwrites `lib/api-zod/src/index.ts` to export only `./generated/api` — prevents duplicate export collision from the generated TypeScript types in `./generated/types`
- Auth: Clerk (Replit-managed) for all user authentication; `requireAuth` middleware on all protected routes; public `/public/*` routes for customer-facing QR menu ordering
- Business isolation: all resources scoped to `businessId`; owner verified via `ownerId === clerkId`
- Numeric fields from DB: `price`, `total`, etc. are stored as `numeric` in PostgreSQL (returned as strings); routes cast via `Number()` for math, then back to `String()` for DB inserts

## Product

- Web admin dashboard: business setup, menu management (categories + products), table management, live order feed, dashboard analytics, staff management, customer tracking
- Public-facing QR menu: customers scan a table QR code, browse menu, place orders without an account
- Real-time order status tracking via polling

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- **Always run `pnpm run typecheck:libs` before `pnpm --filter @workspace/api-server run typecheck`** — the DB lib is composite and must be built first for imports to resolve
- **After changing OpenAPI spec, run codegen** (`pnpm --filter @workspace/api-spec run codegen`) before typechecking routes
- `lib/api-zod/src/index.ts` is overwritten by codegen — do not hand-edit it
- Drizzle `numeric` columns return strings from DB — always cast to `Number()` for arithmetic

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details

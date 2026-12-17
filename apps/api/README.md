# Ma3afer API (`@ma3afer/api`)

NestJS 11 + Prisma 7 REST API backed by PostgreSQL (`@prisma/adapter-pg`).

## Workspace Commands

Run commands from the repository root using **pnpm** and **Turborepo** (which builds `@ma3afer/shared` automatically before running API tasks):

```bash
pnpm build          # Build @ma3afer/shared and @ma3afer/api
pnpm lint           # Lint all workspace packages
pnpm typecheck      # Typecheck all workspace packages
pnpm test           # Run unit tests across the workspace
pnpm test:e2e       # Run Postgres-backed API integration tests
pnpm openapi:export # Export deterministic OpenAPI 3 spec to apps/api/openapi.json
pnpm dev            # Start development watchers
```

> **Note:** Running filtered `@ma3afer/api` commands directly (e.g. `pnpm --filter @ma3afer/api test`) requires `@ma3afer/shared` to be built first (`pnpm --filter @ma3afer/shared build`). Root Turborepo scripts handle this automatically via `^build`.

## Environment Variables

Copy [`.env.example`](./.env.example) to `.env` (and `.env.test.local` for integration tests):

| Variable | Description |
|---|---|
| `DATABASE_URL` | Primary PostgreSQL connection string used by Prisma CLI and runtime `PrismaService`. |
| `TEST_DATABASE_URL` | **Required** for `pnpm test:e2e` (never falls back to `DATABASE_URL` and must differ from it). Jest `globalSetup` applies Prisma migrations / schema push to this database before e2e suites run. |
| `DB_POOL_MAX` | Bounded `pg.Pool` max connections per process (`1..7`, default `5`). Sized for Heroku Postgres Essential-0's 20-connection ceiling across 2-dyno rolling deploys while reserving headroom for `pg-boss` and migrations (ADR-0005). |
| `DB_POOL_IDLE_TIMEOUT_MS` | Idle client timeout in milliseconds (default `30000`). |
| `DB_POOL_CONNECTION_TIMEOUT_MS` | Connection acquisition timeout in milliseconds (default `5000`). |
| `ENABLE_OPENAPI_DOCS` | Set to `true` to expose `/docs` and `/openapi.json` when `NODE_ENV=production` (exposed by default in non-production environments only). |
| `PORT` | HTTP listen port (default `3000`). |

## Lecture PDF Attachments

Use a separate S3-compatible Bunny Storage zone for PDFs. Set the `BUNNY_ATTACHMENTS_*` variables in the API environment example. Match the regional S3 endpoint to the zone. Browser uploads need HTTPS and cross-origin PUT support for `Content-Type` and `x-amz-checksum-sha256`. Each PDF is limited to 50 MiB. The browser sends only metadata and the Base64 SHA-256 checksum to the API.

Connect the storage zone to a Bunny CDN Pull Zone with Advanced Token Authentication enabled and IP validation disabled. Use the matching token key and CDN base URL, without a query or fragment. If the URL includes a path prefix, configure the CDN to map that prefix to the storage root. Verify that unsigned URLs are denied and no public Pull Zone exposes the same objects.

## Student Wallet

Run `psql "$DATABASE_URL" -f apps/api/prisma/reconcile-ledger.sql` from the repository root to check the ledger. A transaction or total with `valid = false` needs investigation. Account balances are signed integer piasters.

The PostgreSQL suite covers postings and direct Wallet requests. For the browser reload check, start the web dev server on port 3001 with `pnpm --filter @ma3afer/web dev`. With Chrome installed, port 3000 free, and an isolated `TEST_DATABASE_URL` configured, run this from the repository root in another terminal.

```bash
WALLET_BROWSER=1 pnpm --filter @ma3afer/api test:e2e wallet.e2e-spec.ts
```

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

## Student phone verification

Set `WHATSAPP_PHONE_NUMBER_ID` to the Meta sender ID and `WHATSAPP_ACCESS_TOKEN` to an API-only token with permission to send messages. Set `WHATSAPP_AUTH_TEMPLATE` to the name of the approved Arabic (`ar`) authentication template with a copy-code button and a five-minute expiry. Missing configuration disables sending. Keep the token and codes out of logs.

Use `VerifiedPhoneAction` with the Student profile and a callback for the selected Top-Up, Purchase or redemption. The prompt sends only on explicit request. Codes expire after five minutes or five incorrect attempts. The Student can request a replacement after one minute.

Call `await requireVerifiedPhone(tx, user.id)` at the start of the server transaction, before creating a payment, consuming a Recharge or Content Code, or granting an Entitlement. Use the signed-in Student ID. The check holds a shared lock on the profile until commit and rejects unverified attempts with `403 VERIFIED_PHONE_REQUIRED`. The Ledger also checks every Student Wallet posting. Viewing a Wallet and playing Free Previews need no verification.

## Lecture PDF Attachments

Use a separate S3-compatible Bunny Storage zone for PDFs. Set the `BUNNY_ATTACHMENTS_*` variables in the API environment example. Match the regional S3 endpoint to the zone. Browser uploads need HTTPS and cross-origin PUT support for `Content-Type` and `x-amz-checksum-sha256`. Each PDF is limited to 50 MiB. The browser sends only metadata and the Base64 SHA-256 checksum to the API.

Connect the storage zone to a Bunny CDN Pull Zone with Advanced Token Authentication enabled and IP validation disabled. Use the matching token key and CDN base URL, without a query or fragment. If the URL includes a path prefix, configure the CDN to map that prefix to the storage root. Verify that unsigned URLs are denied and no public Pull Zone exposes the same objects.

## Student Wallet

Run `psql "$DATABASE_URL" -f apps/api/prisma/reconcile-ledger.sql` from the repository root to check the ledger. A transaction or total with `valid = false` needs investigation. Account balances are signed integer piasters.

The PostgreSQL suite covers postings and direct Wallet requests. For the browser reload check, start the web dev server on port 3001 with `pnpm --filter @ma3afer/web dev`. With Chrome installed, port 3000 free, and an isolated `TEST_DATABASE_URL` configured, run this from the repository root in another terminal.

```bash
WALLET_BROWSER=1 pnpm --filter @ma3afer/api test:e2e wallet.e2e-spec.ts
```

## Recharge Code batches

Admins can issue and reopen batches at `/admin/recharge-codes`. Each batch contains 1–1,000 codes to bound the cost of synchronous PDF generation. The API accepts an integer value in piasters. Codes remain valid through the selected date in Cairo. Only approved Teachers may be tagged, and attribution gives them no access to the batch.

Re-exporting includes every original code and its current status. Distribute only active cards. The database stores recoverable codes for reprints, so protect database dumps and downloaded files like prepaid cards. Revocation affects only unredeemed, unexpired codes.

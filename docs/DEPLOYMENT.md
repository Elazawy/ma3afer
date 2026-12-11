# Ma3afer Deployment & CI Runbook

This document covers the multi-cloud deployment split defined in [ADR-0005](./adr/0005-multi-cloud-credit-hosting-split.md). Azure is **not** used anywhere in this repository.

## Hosting Split

| Environment | Surface | Domain | Platform |
|---|---|---|---|
| **Production Web** | `apps/web` (OpenNext) | `https://mo3afer.com` | Cloudflare Workers Free (`production` env) |
| **Production API & DB** | `apps/api` (NestJS + Prisma 7) | `https://api.mo3afer.com` | Heroku EU Basic dyno (512 MB, non-sleeping) + Heroku Postgres Essential-0 (20 connections, no Redis) |
| **Staging Web** *(paused)* | `apps/web` (OpenNext) | `https://staging.mo3afer.com` | Cloudflare Workers (`staging` env) |
| **Staging API & DB** *(paused)* | `apps/api` (NestJS + Prisma 7) | `https://staging-api.mo3afer.com` | GCP Cloud Run + Cloud SQL for PostgreSQL |

> **Staging is paused until the MVP is complete ([ADR-0006](./adr/0006-pause-staging-until-mvp.md)).** Every push to `main` that passes CI deploys directly to production (Heroku EU + Cloudflare Workers) via [`.github/workflows/deploy-production.yml`](../.github/workflows/deploy-production.yml). [`.github/workflows/deploy-staging.yml`](../.github/workflows/deploy-staging.yml) is manual-dispatch only, and the staging sections below are kept for re-enabling staging before public launch.

## CI Quality Gates (`.github/workflows/ci.yml`)

Every push to `main` and every pull request targeting `main` runs three parallel jobs:

1. **`quality`**: `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test` (workspace Vitest/Jest suites + `test:scripts`), and `pnpm openapi:check` (fails on uncommitted OpenAPI spec/client drift).
2. **`api-integration`**: provisions `postgres:16-alpine`, applies `prisma migrate deploy` and checks `prisma migrate status`, then executes `pnpm test:e2e` against `TEST_DATABASE_URL`.
3. **`web-cloudflare-bundle`**: builds `apps/web` with `@opennextjs/cloudflare` and checks `wrangler deploy --dry-run --minify` compressed output for the `production` environment against the **3 MiB** Cloudflare Workers Free limit.

## One-Time Cloud Provisioning

### 1. GitHub Environments

Create two GitHub Environments under **Settings → Environments** using [`.env.deploy.example`](../.env.deploy.example):

- `production`: automatic deployments after `CI` succeeds on a push to `main` (or manual `workflow_dispatch`). Optionally configure **Required reviewers** if each deploy should wait for manual approval.
- `staging` *(paused, ADR-0006)*: only needed again when staging is re-enabled.

### 2. Heroku EU Production (`api.mo3afer.com`)

1. Create the EU container app and attach Postgres Essential-0 (no Redis):
   ```bash
   heroku create ma3afer-api-prod --region eu --stack container
   heroku addons:create heroku-postgresql:essential-0 -a ma3afer-api-prod
   heroku ps:type web=basic -a ma3afer-api-prod
   ```
2. Set production config vars matching [`apps/api/.env.production.example`](../apps/api/.env.production.example):
   ```bash
   heroku config:set -a ma3afer-api-prod \
     NODE_ENV=production \
     HOST=0.0.0.0 \
     DB_POOL_MAX=5 \
     DB_POOL_IDLE_TIMEOUT_MS=30000 \
     DB_POOL_CONNECTION_TIMEOUT_MS=5000 \
     DATABASE_SSL=no-verify \
     ENABLE_OPENAPI_DOCS=false \
     NODE_OPTIONS="--max-old-space-size=384"
   ```
3. Attach the custom domain `api.mo3afer.com`, enable Automated Certificate Management (`heroku certs:auto:enable`), and point Cloudflare DNS (CNAME) to the Heroku DNS target.
4. During production deploys, [`.github/workflows/deploy-production.yml`](../.github/workflows/deploy-production.yml) builds both `release` and `web` targets from [`apps/api/Dockerfile`](../apps/api/Dockerfile), pushes them to `registry.heroku.com`, runs [`scripts/heroku-release.mjs`](../scripts/heroku-release.mjs) so `prisma migrate deploy` executes in the Heroku release phase before `web` starts, and verifies `https://api.mo3afer.com/health` returns HTTP 200 via [`scripts/smoke-test-health.mjs`](../scripts/smoke-test-health.mjs).

### 3. GCP Cloud Run + Cloud SQL Staging (`staging-api.mo3afer.com`) — paused (ADR-0006)

Skip this section until staging is re-enabled. To re-enable: re-provision the resources below, restore the `workflow_run` trigger in `deploy-staging.yml`, restore the staging bundle check in `ci.yml`, and switch `deploy-production.yml` back to release-gated deploys.

1. Provision a Cloud SQL PostgreSQL instance (e.g. `ma3afer-staging`) and database `ma3afer_staging`, and store the Unix-socket `DATABASE_URL` from [`apps/api/.env.staging.example`](../apps/api/.env.staging.example) in Google Secret Manager (`GCP_DATABASE_URL_SECRET`).
2. Create an Artifact Registry Docker repository (`GCP_ARTIFACT_REGISTRY_REPO`) in `GCP_REGION`.
3. Configure Workload Identity Federation (`GCP_WORKLOAD_IDENTITY_PROVIDER` and `GCP_SERVICE_ACCOUNT`) granting Artifact Registry writer, Cloud Run developer, Cloud SQL client, and Secret Manager secret accessor roles to the GitHub Actions deployer. After the first `ma3afer-api-staging` service creation, grant public invocation once:
   ```bash
   gcloud run services add-iam-policy-binding ma3afer-api-staging \
     --region=$GCP_REGION --member=allUsers --role=roles/run.invoker
   ```
4. Map the custom domain `staging-api.mo3afer.com` to the `ma3afer-api-staging` Cloud Run service (`gcloud beta run domain-mappings create --service=ma3afer-api-staging --domain=staging-api.mo3afer.com --region=$GCP_REGION`) and add the resulting DNS record in Cloudflare (`STAGING_API_BASE_URL=https://staging-api.mo3afer.com`).
5. Declarative reference manifests live in [`deploy/gcp/cloud-run-service.staging.yaml`](../deploy/gcp/cloud-run-service.staging.yaml) and [`deploy/gcp/cloud-run-migrate-job.staging.yaml`](../deploy/gcp/cloud-run-migrate-job.staging.yaml). During staging deploys, [`.github/workflows/deploy-staging.yml`](../.github/workflows/deploy-staging.yml) executes `ma3afer-api-migrate-staging` (`prisma migrate deploy`) to completion before rolling out `ma3afer-api-staging`, then smoke-tests `/health`.

### 4. Cloudflare Workers (`mo3afer.com` & `staging.mo3afer.com`)

1. Ensure the `mo3afer.com` zone is active on Cloudflare and create a scoped API token (`Workers Scripts: Edit`, `Workers Routes: Edit`, `Zone Settings: Read`) stored as `CLOUDFLARE_API_TOKEN` along with `CLOUDFLARE_ACCOUNT_ID`.
2. [`apps/web/wrangler.jsonc`](../apps/web/wrangler.jsonc) defines minification (`minify: true`), Workers Logs & Traces observability, and explicit `staging` (`staging.mo3afer.com`) and `production` (`mo3afer.com`) custom domain routes and API base URLs.
3. Each web deploy runs `pnpm --filter @ma3afer/web check:bundle-size -- --env <env>` before deploying via `opennextjs-cloudflare deploy --env <env>`, followed by a web HTML smoke test.

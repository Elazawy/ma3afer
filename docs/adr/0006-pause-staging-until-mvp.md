---
status: accepted
---

# 0006: Pause Staging and Deploy Directly to Production Until the MVP Is Complete

Until every MVP milestone in [SPEC.md](../SPEC.md) is delivered, `mo3afer.com` has no real users, so a separate staging environment adds cloud cost without protecting anyone. Staging (GCP Cloud Run + Cloud SQL for `staging-api.mo3afer.com`, Cloudflare Workers `staging` env for `staging.mo3afer.com`) is therefore **paused**, and every commit on `main` that passes CI deploys automatically to production: Heroku EU (API + Postgres) and Cloudflare Workers (web). This amends the staging part of [ADR-0005](./0005-multi-cloud-credit-hosting-split.md); the production hosting split is unchanged.

## Considered Options

- **Keep staging running on GCP credits**: Rejected because Cloud SQL bills continuously even when idle and burns the one-time GCP credit with no users to protect.
- **Keep release-gated production deploys (GitHub Release / manual dispatch only)**: Rejected for the pre-MVP period because, without staging, nothing would verify `main` on real infrastructure between releases.
- **Delete all staging config**: Rejected because staging comes back before public launch; the workflow, Wrangler `staging` env, and GCP manifests stay in the repo, inactive.

## Consequences

- `.github/workflows/deploy-production.yml` runs after every successful `CI` push run on `main` (plus manual `workflow_dispatch`). If the `production` GitHub Environment has required reviewers, each deploy waits for approval.
- `.github/workflows/deploy-staging.yml` is manual-dispatch only; CI no longer checks the `staging` Worker bundle.
- Production is the integration and QA environment for now: test data in the Heroku Postgres database must be wiped (or the database reset) before public launch, and Paymob must stay in sandbox mode until then.
- **Re-enable staging before public launch**: re-provision GCP Cloud Run + Cloud SQL, restore the `workflow_run` trigger in `deploy-staging.yml`, restore the staging bundle check in CI, and switch production back to release-gated deploys.

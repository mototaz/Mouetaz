# 05 — DevOps and Secure Delivery Specification

## 1. Repository

- Public GitHub repository `Mototaz/Mouetaz`, licence **All rights reserved**.
- Branch protection on `main`: pull request required, required status checks (all CI jobs), linear history, no force-push, no deletion, conversations resolved, rules applied to administrators too. The owner is the only maintainer; `CODEOWNERS` lists the owner.
- Settings: secret scanning and push protection on; CodeQL default setup on; Dependabot alerts and security updates on; private vulnerability reporting on; Actions: "Require approval for all outside collaborators"; default workflow token permissions read-only; Actions may not create or approve pull requests.
- Files: `SECURITY.md`, `LICENSE`, `README.md`, `.github/dependabot.yml` (weekly, grouped minor and patch), PR template with a security checklist.
- Commits: Conventional Commits; signed commits recommended (SSH signing; documented in 07).

## 2. Local quality gates (lefthook)

Pre-commit: gitleaks (staged files), format and lint on staged files, type check on affected packages. Pre-push: unit tests.

## 3. Workflows

| Workflow | Trigger | Jobs |
|---|---|---|
| `ci.yml` | Pull request, push to `main` | install (frozen lockfile, scripts off) → lint → type check → unit and integration tests → build → end-to-end tests (Playwright) with axe accessibility checks on every page → Lighthouse CI budgets → bundle and 3D asset size budgets → gitleaks → OSV-Scanner → OpenTofu config scan → SBOM. Cancels superseded runs; skips heavy jobs on docs-only changes |
| CodeQL (default setup) | GitHub-managed | Code scanning |
| `dependency-review.yml` | Pull request | Blocks vulnerable or disallowed-licence dependencies |
| `scorecard.yml` | Weekly | OpenSSF Scorecard |
| `deploy.yml` (reusable) | Called by `ci.yml` only for a push to `main`, after every CI job passes, in the same run | See §4. Never triggered by `workflow_run`, `pull_request_target` or a pull request |
| `infra.yml` | Manual dispatch (plan or apply); pull requests touching `infra/` run offline checks only | Pull requests: format, validate and config scan (no credentials). Plan: only a summary of resource counts goes to the public log. Apply: only in the `infra` environment, which requires the owner's approval |
| `backup.yml` | Nightly 02:30 UTC and manual | See §7 |
| `restore-drill.yml` | Monthly (1st, 04:00 UTC) and manual | Runs in the `restore-drill` environment (owner approval required) |
| `uptime.yml` | Every 30 minutes and manual | Runs in the `monitoring` environment. Checks the live production apps: the dashboard `/api/health` (production service token) and, from M8, the portfolio `/health`; failure → the workflow fails → GitHub emails the owner. The dashboard records each check and alerts if none arrive for 24 h |

**Pipeline hardening:** every third-party Action pinned to a full commit SHA (Dependabot updates the pins); `permissions:` set per job (least privilege); the deploy job downloads the build artifact from the same run and **never builds or installs the app's dependencies** (it installs only the pinned deploy tool, Wrangler, from its lockfile with install scripts off); secrets are only available in GitHub environments (`staging`, `production`, `infra`, `backup`, `restore-drill`, `monitoring`), each restricted to the `main` branch.

**Public logs:** anyone can read the workflow logs and artifacts of a public repository. Never print secrets, email addresses, account or tenancy IDs, plan details or data; mask dynamic values (`::add-mask::`); never upload artifacts containing data (backups go straight to storage); Playwright traces and screenshots may show sample data only.

## 4. Release flow (fully automatic)

1. Merge to `main` → every CI job passes → the deploy jobs in the same run start with the exact tested artifacts.
2. **Staging**: apply D1 migrations (backward compatible, "expand then contract") → deploy Worker versions → run smoke end-to-end tests against staging (via the Access service token) → OWASP ZAP baseline scan → header and CSP checks.
3. **Production** (only if staging passed): apply migrations → deploy → post-deploy smoke tests. Each app deploys to production only when its repository variable is `true`: `DASH_PRODUCTION_ENABLED` (dash and scheduler Workers; switched on at the dashboard launch, M4) and `PORTFOLIO_PRODUCTION_ENABLED` (portfolio Worker; switched on at M8). Until M8 a static holding page serves `mouetaz.com`. After the dashboard launch, unfinished features ship behind feature flags that stay off in production until their milestone review passes.
4. On any production failure: automatic rollback to the previous Worker version (`wrangler rollback`), an alert, and the workflow fails. Database migrations must never require a rollback (expand/contract); if one fails, restore with D1 Time Travel by following the runbook.
5. Each release gets a Git tag and GitHub release notes with the SBOM, a build provenance attestation and the scan summary attached.

## 5. Infrastructure as code (OpenTofu)

- `infra/` defines: DNS records, DNSSEC status, Access applications and policies (service tokens are created by the owner; OpenTofu receives only their IDs), D1 databases, R2 buckets with lifecycle and bucket lock rules, Worker routes and custom domains, WAF custom rules, the rate-limiting rule and Turnstile widgets.
- **Oracle is configured by hand** (07 H), so no Oracle administrator key ever reaches GitHub. `docs/runbooks/oracle-setup.md` records the exact bucket, retention, lifecycle and policy settings.
- State stored in an R2 bucket via the S3-compatible backend, with **OpenTofu client-side state encryption** turned on (the key is in the `infra` environment).
- Secrets are never in variables files; they're passed through environment variables. The owner's email and other private values come from GitHub secrets as `TF_VAR_*`, never from committed files.
- `docs/runbooks/rebuild-from-zero.md` must take a fresh Cloudflare and Oracle account to a working staging environment.

## 6. Database migrations

Drizzle-generated SQL migrations committed in `packages/db/migrations/{core,access,published}`. Applied by the pipeline (staging first). Each migration is reviewed for backward compatibility. Seed scripts apply only to local and staging.

## 7. Backups and restore

**Nightly `backup.yml`:**

1. Export `CORE_DB`, `ACCESS_DB` and `PUBLISHED_DB` (Wrangler D1 export) with the least-privileged token that works. As of December 2026, community reports say the export endpoint refuses a D1 **Read** token and Cloudflare hasn't documented the minimum, so **Edit** may be needed. Test Read first; if Edit is required, record it in an ADR and keep that token only in the `backup` environment, with an expiry and rotation (bucket locks and D1 Time Travel limit the damage if it leaks).
2. Compress and encrypt with **age** to two public keys: the owner's offline recovery key and the drill key.
3. Upload under `nightly/` (and on the 1st of the month also under `monthly/`) to the R2 `backups` bucket (bucket-scoped token; bucket locks stop deletion) and to the Oracle bucket (S3-compatible API; a user that can only create objects).
4. Copy `VAULT` and `PUBLIC_MEDIA` objects to Oracle under a monthly prefix (`files/YYYY-MM/`): a full copy on the 1st, then only new objects each night (read-only R2 token for those two buckets). Vault objects are already end-to-end encrypted; published media is encrypted with age first. A lifecycle rule removes file prefixes after about 2 months, so files deleted in the app age out and Oracle storage stays bounded.
5. Record the result through `/api/ops/backup-runs` (SHA-256 checksums, sizes, duration). Logs show only counts, sizes and checksums.

**Retention:** 30 nightly and 12 monthly copies, kept within the Oracle 20 GB and R2 10 GB allowances (alert at 70 %). Lifecycle rules delete a copy only after its lock or retention period has ended.

**Monthly `restore-drill.yml`** (owner approval): download the latest backup from **Oracle** with the read-only key (proving the second copy works) → decrypt with the drill key → delete any leftover drill database, then import into **one** temporary D1 database at a time (the account allows 10 and 6 are in use) → integrity checks (schema version, row counts against the backup manifest, audit hash chain) → report through `/api/ops/restore-drills` → delete the temporary database. Only counts and checksums are printed: the logs are public.

**Redundancy:** GitHub automatically disables scheduled workflows in a public repository after 60 days without repository activity (GitHub documentation, checked December 2026), and a disabled schedule fails silently. So the in-app scheduler independently alerts if no backup has been recorded for 36 hours, no drill for 35 days or no uptime check for 24 hours. Every scheduled workflow also has a manual trigger, so a missed run can be caught up after re-enabling it.

**Runbooks:** `restore-from-time-travel.md`, `restore-from-backup.md` (using the offline recovery key), `rollback-release.md`.

## 8. Monitoring (built-in only)

Cloudflare Workers Logs and analytics; in-app `error_log` and `health_checks` tables; a `/health` endpoint that returns only status and build version; the `uptime.yml` external check; email alerts (see 04 §9). The Security page shows: last deploy, last backup, last drill, error rate (24 h), free-tier usage, and open Dependabot and code-scanning alerts (via the GitHub API with a read-only token, optional).

## 9. Documentation deliverables

`README.md`, `docs/DEVELOPMENT.md`, `docs/PROGRESS.md`, `docs/explainer/` (the owner's plain-English explainer: start page, one chapter per milestone, glossary), `docs/adr/*`, `docs/runbooks/` (deploy, rollback, restore ×2, rotate-secrets, incident, rebuild-from-zero, oracle-setup, add-cad-model, change-domain), `docs/security/ASVS_CHECKLIST.md`, `docs/security/THREAT_MODEL.md`, `docs/CONTENT_GUIDE.md`, `docs/CAD_PIPELINE.md`.

## 10. Cost guardrails

Never enable paid plans or paid add-ons. Workers, D1 and KV on the Free plan stop (requests fail) when a limit is hit, but **R2 bills usage above its free allowance to the payment method on file**. So: enforce the app's R2 storage cap (03 §11), keep lifecycle rules tight, use only the Standard storage class (Infrequent Access has no free allowance), and the owner sets a Cloudflare budget alert at a low amount. Treat any limit hit as an incident. Oracle: an Always Free account only, plus an owner-created budget alert. If measurements show a free limit is genuinely insufficient (e.g. Worker CPU time), write an ADR with evidence and options, and ask the owner. The £60/year reserve is the owner's decision.

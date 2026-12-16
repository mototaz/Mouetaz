# M1 plan — Staging infrastructure and dashboard login

**Status:** Local implementation complete for this stage. Cloudflare Access is explicitly deferred by ADR 0002; remote dashboard activation remains disabled.

## Gate before implementation

M0 PR #1 has been merged. The owner reports completing the walkthrough in `docs/DEVELOPMENT.md`; this session cannot access WSL2 (`Wsl/E_ACCESSDENIED`) to independently confirm the local steps. Work may proceed on the local-only stage. The staging activation gate below remains closed.

## Scope

Build the first secure dashboard login and prepare a staging environment. Keep production disabled. Work proceeds in two stages:

1. **Local implementation:** build and test the dashboard authentication, data model and infrastructure configuration locally. No Cloudflare API writes, DNS changes, resource creation, deployment or billing changes.
2. **Staging activation:** deferred until the owner separately approves Cloudflare Access billing and confirms the Free-plan terms. No remotely reachable dashboard is enabled before that review.

Live R2 is excluded from this plan. R2 can bill usage above its included allowance and requires a payment method; the current Cloudflare connection cannot inspect account billing settings. Use local R2 emulation in tests. Reconsider live R2 only in a separate plan after the owner chooses an acceptable billing safeguard.

## Tasks

1. Establish the staging dashboard Worker and its D1 schemas and migrations, using sample data only.
2. Keep the implemented Cloudflare Access JWT verifier ready for a later activation. During this stage, add local test-key authentication only behind an explicit local-development flag; test keys must be rejected outside local development.
3. Implement passkey registration and login, hashed sessions with the specified idle and absolute expiry, step-up checks, single-use recovery codes and security alerts for sensitive account changes, using local emulation only.
4. Build the audit log with a verifiable hash chain; add security headers, CSRF/origin checks and API rate limits.
5. Add service-token verification restricted to the three specified operations endpoints. Unit tests prove the token cannot call other routes.
6. Add Turnstile verification and owner-only alert email support. Sending is limited to an owner-verified destination on the Workers Free plan; no messages go to other recipients.
7. Add offline-safe OpenTofu scaffolding for later staging resources, excluding Access activation and live R2. Run formatting and validation only. Do not run `tofu apply` or deploy the dashboard in this stage.
8. Add security, authentication, migration, route and configuration tests; document local setup, owner actions, rollback and incident steps; update the M1 explainer and review evidence.

## Files and packages expected

- `apps/dash/src/` for authentication, sessions, API routing and security headers.
- `packages/db/` for staging schemas and migrations; `packages/crypto/` for audited, reviewed primitives; `packages/schemas/` for request validation.
- `tests/` for JWT, passkey, session, recovery-code, service-token, CSRF, security-header and route-isolation cases.
- `infra/` for staging-only OpenTofu modules and variables. No credentials, state files or real owner data are committed.
- `.github/workflows/` for validation only. Deployment workflows remain disabled until a separately approved staging preflight.
- `docs/plans/M1-plan.md`, `docs/reviews/M1-review.md`, `docs/explainer/M1-infrastructure-login.md`, runbooks and an ADR recording the R2 deferral.

## Acceptance criteria

### Local stage

- Negative tests reject missing, malformed, expired, wrong-issuer, wrong-audience and test-key JWTs outside local development.
- Sessions expire at both limits; recovery codes are single-use; step-up is required for sensitive actions.
- Service tokens work only on their three allowed routes; every other API rejects them.
- CSRF, security headers, rate limits, Turnstile and audit-chain checks pass.
- Migrations, lint, formatting, type checks, unit/integration tests and OpenTofu validation pass on the pinned WSL2 toolchain.
- The app and all resource emulators run locally with sample data and no Cloudflare credentials.

### Staging stage (separate preflight required)

- The staging configuration stays on Free plans and uses sample data only.
- The owner authenticates with separate staging passkeys on a phone and laptop.
- No production DNS, credentials, application or data store is created or enabled.
- R2 remains absent; no paid plan, add-on or billing change is made.

## Risks and cost controls

- Workers Free and D1 Free have hard limits; do not upgrade when a limit is reached. Let staging fail closed and investigate usage.
- Turnstile's personal/development plan is free. Workers Free email sending is restricted to verified destination addresses.
- Cloudflare Access Free is the intended single-owner plan. The setup guide says payment details may be required; the owner must review the current confirmation screen and stop if it would enroll a paid plan.
- R2 is deliberately deferred because overage usage is billable. No bucket, R2 subscription or R2 state backend will be created in this plan.
- The OpenTofu remote state backend is unresolved while R2 is excluded. Local stage creates configuration only. Staging apply is blocked until a no-cost state and billing design is approved.
- The active Cloudflare zone is on the Free Website plan, DNSSEC is active, and existing mail-routing records are present. No website records, Pages project or Worker deployment currently exists. Preserve mail records and do not change DNS in the local stage.
- GitHub Actions standard runners are free for public repositories. No self-hosted or larger runner is used.

## Owner actions

- Review the incremental M1 PR and continue the local-stage checks in the Ubuntu WSL2 checkout.
- Before any staging activation, secure the Cloudflare account with passkey/security-key MFA and confirm that Zero Trust remains on its Free plan.
- Follow owner guide D–G for GitHub identity-provider setup, service-token creation, verified email destination, Turnstile secrets and least-privilege API tokens. Keep client secrets and private keys out of chat and repository files.
- Review the staging DNS names and proposed OpenTofu plan before any `apply`. The owner runs and approves that apply; the agent does not create the accounts, tokens, Access policies or DNS records.

## Open questions before staging activation

1. How will OpenTofu state be stored if R2 remains excluded? Staging activation cannot proceed until a no-cost state design is resolved.
2. Can the owner confirm the current Zero Trust Free plan, acceptable billing safeguard and Access setup details before any activation? Stop if a screen offers a paid plan.
3. Live R2 remains deferred until a future plan can guarantee the requested $0 spend boundary.

## Current progress

- Implemented an RS256 Cloudflare Access JWT verifier with JWKS key rotation, issuer, audience, expiry, not-before and owner identity checks.
- Added opaque session token and recovery-code hashing primitives, fixed idle/absolute lifetime calculations, and a secure host-only cookie formatter.
- Added an exact service-token route allowlist for the three approved operations endpoints.
- Added D1 migrations for passkeys, sessions, one-time challenges, recovery codes, authentication failures, rate-limit counters and append-only audit records. Local development applies these migrations only to Wrangler's local database.
- Added D1 operations for hashed owner sessions, idle refresh with the absolute expiry cap, one-time passkey challenge consumption, and single-use recovery-code consumption.
- Added canonical audit-chain hashing and verification, nonce-based security headers on every dashboard response, and a same-origin/JSON CSRF check helper.
- Added HMAC-rotated rate-limit subject keys, an atomic D1 counter helper, and fail-closed Turnstile Siteverify validation that checks the configured hostname/action.
- Added unit coverage for JWTs, session primitives, service-token routes, audit-chain integrity, CSRF checks and security headers.
- Local-stage implementation is complete: WebAuthn verification and D1 credential persistence, bounded sessions and step-up state, challenge/session/logout/passkey routes, CSRF and rate-limit enforcement, owner-only alert contracts, local test authentication, runbook documentation and offline staging safeguards are implemented.
- Deferred items are a concrete Cloudflare Email Service binding, a multi-isolate production audit writer and remote Access activation; these require a later owner-approved deployment stage.
- No Cloudflare writes, DNS changes, infrastructure apply, deployment, R2 creation or billing changes have been made.


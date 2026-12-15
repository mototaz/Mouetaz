# M0 plan — Foundations

**Status:** Approved by owner; implementation is on draft PR #1 from `codex/m0-foundations`.

## Scope

Create the secure, documented foundation for the public `Mototaz/Mouetaz` monorepo. M0 covers repository structure and development tooling, local quality gates, CI and security workflows, Dependabot, documentation skeleton, sample-content fixtures, and the `infra/` skeleton. It does not implement product features or deploy infrastructure.

## Tasks

1. Establish the pnpm workspace and minimal skeleton apps/packages described in `03_ARCHITECTURE_DATA_SPEC.md` and the build plan.
2. Pin current stable tool and package versions after checking official documentation; configure TypeScript strict mode, formatting, linting, Vitest, Playwright, and lefthook.
3. Add CI and security workflows with least privilege, full-SHA Action pins, frozen installs and scripts disabled except explicit allow-list; include a planted fake-secret check locally and in CI.
4. Add Dependabot, repository templates and security metadata, including `LICENSE` (All rights reserved), `SECURITY.md`, CODEOWNERS and pull request template.
5. Create documentation skeletons, `docs/DEVELOPMENT.md`, `docs/PROGRESS.md`, this plan, M0 explainer, glossary, sample-content fixtures, and the `infra/` skeleton.
6. Confirm a fresh WSL2 setup can reach a running local stack with `pnpm dev` in under 30 minutes, using local emulation and no cloud account.

## Files and packages expected

- Root: `package.json`, `pnpm-workspace.yaml`, pinned package-manager declaration, lockfile, TypeScript/lint/format/test configuration, `.gitignore`, `.npmrc`, lefthook configuration, `LICENSE`, `README.md`, `SECURITY.md`.
- `apps/portfolio/`, `apps/dash/`, `apps/scheduler/` minimal skeletons.
- `packages/ui/`, `schemas/`, `db/`, `crypto/`, `scenes/`, `testing/` minimal workspace packages and labelled sample fixtures.
- `.github/workflows/` for CI, dependency review, Scorecard and infrastructure offline validation; `.github/dependabot.yml`, CODEOWNERS, issue and PR templates.
- `infra/` skeleton only; no credentials or live resources.
- `docs/` skeleton for plans, reviews, ADRs, runbooks, security, and explainer; `docs/DEVELOPMENT.md`, `docs/CONTENT_GUIDE.md` and `docs/CAD_PIPELINE.md`.

## Verification

- CI passes on the skeleton apps, including lint, formatting, type checks, tests and builds.
- A clearly synthetic planted secret is blocked by the local hook and CI secret scan; the fixture cannot resemble a real credential or be used as one.
- Dependency/security workflows validate without cloud credentials; workflow permissions and pinning are reviewed.
- `docs/DEVELOPMENT.md` is followed on a fresh WSL2 environment and gets the local stack running in under 30 minutes.
- The owner can follow the M0 explainer without needing unrecorded setup steps.

## Risks

- The public repository exposes all committed files, Actions logs and artifacts. Only labelled sample content may be used; logs and artifacts must contain no secrets, personal data, account identifiers, plans or private data.
- Current package APIs, versions and provider limits can change. Verify against official documentation before relying on them, pin exact versions and record relevant decisions in ADRs.
- CI scope may be too broad for minimal skeleton apps; keep checks real and lightweight rather than disabling them.
- The Windows workspace is not the WSL development filesystem described by the brief. The owner may need to open/use the repository through WSL after setting up A–C.

## Free-tier impact

No cloud resources, paid plans, paid add-ons or external accounts will be created in M0. CI uses public-repository standard runners as specified. Any potential cost or limit concern is recorded for review; no paid resource will be enabled.

## Owner actions

Remaining setup items before relying on M0's WSL development instructions:

- **A — Machine:** The owner reports WSL2 is installed; complete the walkthrough in `docs/DEVELOPMENT.md`. This session cannot access WSL.
- **B — GitHub:** The public `mototaz/Mouetaz` repository exists and the owner reports enabling the dependency graph. MFA and other repository security settings remain unverified. Keep the pack README out of it.
- **C — Domain:** The owner reports owning `mouetaz.com`; the Cloudflare zone is active and DNSSEC is enabled. Confirm registrar lock and auto-renew. No website DNS or deployment has been set up.

Draft PR #1 is open for owner review. The PR does not deploy the site or create cloud resources.

## Open questions

1. The owner reports that WSL2 is installed and the development guide has been executed. This session cannot access WSL (`Wsl/E_ACCESSDENIED`) to independently inspect results or timing.
2. The owner reports owning `mouetaz.com`; Cloudflare confirms the zone is active and DNSSEC is enabled. Registrar lock and auto-renew status are not verified. No website records or deployment exist yet.
3. The public `mototaz/Mouetaz` repository exists. Draft PR #1 is open from `codex/m0-foundations`; GitHub CI, secret scan, infrastructure validation and Dependency Review pass.
4. “All CI and security workflows” in M0 is broad, while deploy, backup, restore and uptime jobs depend on later apps or cloud resources. M0 establishes CI, dependency review, Gitleaks, Scorecard and offline OpenTofu validation; the operational workflows remain with their later milestones.
5. Current Node.js, pnpm, package and OpenTofu versions were checked and recorded in `docs/adr/0001-toolchain-and-local-runtime.md`. Provider free-tier limits will be rechecked before later milestones rely on them.

## Approval requested

The owner approved this plan on 15 December 2026. The M0 implementation is recorded in the explainer and review. Local and GitHub checks pass; the owner reports executing the WSL2 guide. Final PR review and merge remain.

# M0 — Foundations

## In one minute

M0 prepares the shared workspace where the two websites will be built. It adds repeatable development tools, automated checks, security scanning and a clear set of project notes. These foundations catch mistakes early and make it possible to run the project locally before deploying cloud resources. The implementation is on draft PR #1; hosted checks pass, and the review records the remaining WSL2 walkthrough and owner review.

## Before we started

The owner reports that WSL2 is installed, the GitHub dependency graph is enabled, and `mouetaz.com` is owned. The public repository exists. Cloudflare confirms the domain zone is active and DNSSEC is enabled; the registrar lock and auto-renew status are not verified. The WSL walkthrough could not run because this session returns `Wsl/E_ACCESSDENIED`. The source-pack README was not copied because it contains a private email.

## The plan in plain English

First I set up one repository for the portfolio, dashboard, background scheduler and shared building blocks. I pinned the tool versions so another machine can install the same set. Automated checks run against changes, and secret scanning blocks a deliberately fake test credential before it can be committed. I also prepared a local development guide, sample-only data, and project security notes. This milestone creates no cloud resources and enables no paid plan. You approved the detailed scope in the [M0 plan](../plans/M0-plan.md).

## Steps

### Step 0.1: Project foundation and local checks (15 December 2026)

- **What happened:** You approved M0. I created the first workspace skeleton on the `feat/m0-foundations` branch.
- **Why:** Shared tools and automatic checks give later features one consistent place to run and help catch mistakes before review.
- **What changed:** Workspace manifests, locked tooling, strict TypeScript and lint/format/test configuration; sample-only portfolio, dashboard and scheduler Workers; local D1/R2 bindings; pre-commit/pre-push hooks; GitHub CI, dependency review, secret scanning and Scorecard workflows; Dependabot; security and project documentation.
- **Actions taken:** I ran `git init` and created the local M0 branch. I installed dependencies with the pinned command, but Windows could not finish because it blocks workspace symlinks; I then used a copy-based install for local checks. With Node 24.22.2 from ignored `work/`, I ran formatting, lint, type, unit, Playwright, fake-secret, Wrangler dry-run and OpenTofu checks. The Playwright assertion passed, but the runner did not close cleanly. I verified the Gitleaks and OpenTofu archive checksums. The work is on `codex/m0-foundations` in draft PR #1. GitHub CI, secret scan, infrastructure validation and Dependency Review all pass. The existing `index.html` homepage is preserved and excluded from formatting checks because it predates this workspace. The owner reports WSL2 is installed, but this session cannot access it (`Wsl/E_ACCESSDENIED`), so the fresh setup and timing check remain unverified.
- **Check it yourself:** In WSL2, follow `docs/DEVELOPMENT.md`, then run `pnpm install --frozen-lockfile --ignore-scripts`, `pnpm check` and `pnpm dev`. The three local Workers use ports 4321, 5173 and 8788.
- **Your action:** Review draft PR #1 and merge it when satisfied. Complete the WSL2 walkthrough in `docs/DEVELOPMENT.md`; the fresh-machine acceptance is still open. Registrar lock and auto-renew status are also unverified.
- **New words:** CI, D1, R2, lifecycle script, lockfile, secret scanner and TypeScript strict mode (added to the glossary).

### Step 0.2: Owner setup and hosted checks (15 December 2026)

- **What happened:** You reported that WSL2 is installed and the GitHub dependency graph is enabled. I reran Dependency Review; it passed along with CI, the secret scan and infrastructure validation.
- **Cloudflare check:** The `mouetaz.com` zone is active with DNSSEC enabled. Cloudflare has mail-routing records, but no website DNS records, Pages project or Worker deployment. I made no DNS or hosting changes and kept the mail records intact.
- **What remains:** This session cannot access WSL (`Wsl/E_ACCESSDENIED`), so the development walkthrough is still open. The draft PR also awaits your review.
- **New words:** DNSSEC and Pages project (added to the glossary).

### Step 0.3: Fix the WSL setup instructions (15 December 2026)

- **What happened:** Your first attempt showed pnpm's native binary setup had been skipped. The guide installed pnpm with `--ignore-scripts`, which also disabled pnpm's required bootstrap step. The commands were run from `~`, outside the repository, so no `dev` or `check` scripts were available.
- **What changed:** The guide now installs the pinned pnpm 12.29.0 native binary with pnpm's official standalone installer, keeps dependency install scripts disabled inside the project, and checks that `package.json` exists before starting commands.
- **What remains:** The owner reports that the updated guide has been executed. This session cannot access WSL directly to inspect the outcome or timing.

### Step 0.4: Fix simultaneous Worker startup (15 December 2026)

- **What happened:** All three local Workers started, then Wrangler reported `Address already in use` for an unnamed socket. The workers had different web ports but were all trying to choose an inspector port at the same time.
- **What changed:** `scripts/dev.mjs` now assigns inspector ports `9229`, `9230` and `9231` to the portfolio, dashboard and scheduler respectively. The `cf` CLI notice shown above the failure is only a migration warning.
- **What remains:** The owner reports running the updated guide. The outcome of `pnpm dev` and the elapsed setup time were not included in the message.

## What you have now

The repository contains the workspace structure and three starter Workers. Local checks passed, except the Playwright process did not close cleanly. All hosted checks pass on draft PR #1. The Cloudflare zone is active and DNSSEC is on, but there are no website DNS records, Pages project or Worker deployments; no DNS or hosting changes were made. M0's WSL2 acceptance remains unverified because this session cannot access WSL. Review the [M0 review](../reviews/M0-review.md), complete the WSL walkthrough, and merge the PR when satisfied.

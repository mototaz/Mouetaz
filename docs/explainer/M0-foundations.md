# M0 — Foundations

## In one minute

M0 prepares the shared workspace where the two websites will be built. It adds repeatable development tools, automated checks, security scanning and a clear set of project notes. These foundations catch mistakes early and make it possible to run the project locally before connecting any cloud accounts. The implementation is in place; the review records what passed locally and what still needs your WSL2 and GitHub setup.

## Before we started

The setup guide asks you to prepare three things before M0: (A) a Windows machine with WSL2 Ubuntu and the development tools; (B) a secured GitHub account and public repository; and (C) the domain with account protections. I cannot tell from this workspace whether you have completed them. The plan lists this as an open item. The repository README in the source pack was not copied because it contains your private email; the specs and master prompt do not include it.

## The plan in plain English

First I set up one repository for the portfolio, dashboard, background scheduler and shared building blocks. I pinned the tool versions so another machine can install the same set. Automated checks run against changes, and secret scanning blocks a deliberately fake test credential before it can be committed. I also prepared a local development guide, sample-only data, and project security notes. This milestone creates no cloud resources and enables no paid plan. You approved the detailed scope in the [M0 plan](../plans/M0-plan.md).

## Steps

### Step 0.1: Project foundation and local checks (15 December 2026)

- **What happened:** You approved M0. I created the first workspace skeleton on the `feat/m0-foundations` branch.
- **Why:** Shared tools and automatic checks give later features one consistent place to run and help catch mistakes before review.
- **What changed:** Workspace manifests, locked tooling, strict TypeScript and lint/format/test configuration; sample-only portfolio, dashboard and scheduler Workers; local D1/R2 bindings; pre-commit/pre-push hooks; GitHub CI, dependency review, secret scanning and Scorecard workflows; Dependabot; security and project documentation.
- **Actions taken:** I ran `git init` (created the local repository) and `git switch -c feat/m0-foundations` (created the M0 branch). I installed dependencies with `pnpm install --frozen-lockfile --ignore-scripts`; Windows could not finish because it blocks workspace symlinks. I then ran `pnpm install --ignore-scripts --config.node-linker=hoisted --store-dir=.pnpm-store --package-import-method=copy` to install tools for local checks. With Node 24.22.2 from ignored `work/`, I ran `node node_modules/prettier/bin/prettier.cjs --check .`, `node node_modules/eslint/bin/eslint.js .`, `node node_modules/typescript/bin/tsc --noEmit` and `node node_modules/vitest/vitest.mjs run` (format, lint, type and unit checks). I ran `node node_modules/playwright/cli.js test` (the smoke assertion printed a pass, though the runner did not close cleanly here), `node scripts/check-canary.mjs` (checked the fake secret), Wrangler dry-run builds for each app config, and OpenTofu `fmt`, `init` and `validate` in `infra/`. The first Wrangler run could not write logs outside the workspace; setting `XDG_CONFIG_HOME` under ignored `work/` fixed that. I downloaded Node 24.22.2, Gitleaks 8.30.1 and OpenTofu 1.13.11 into ignored `work/` files and verified the Gitleaks and OpenTofu archive checksums. WSL2 is not installed here, so I could not run the WSL setup guide or its 30-minute timing check.
- **Check it yourself:** In WSL2, follow `docs/DEVELOPMENT.md`, then run `pnpm install --frozen-lockfile --ignore-scripts`, `pnpm check` and `pnpm dev`. The three local Workers use ports 4321, 5173 and 8788.
- **Your action:** Connect this branch to `github.com/Mototaz/Mouetaz` and complete setup guide A–C. Branch protection and GitHub workflow settings are not configured from this local workspace.
- **New words:** CI, D1, R2, lifecycle script, lockfile, secret scanner and TypeScript strict mode (added to the glossary).

## What you have now

The local repository contains the workspace structure and three starter Workers. Formatter, lint, TypeScript, unit and Playwright checks, the Gitleaks canary script, and all three Wrangler dry-run builds passed on this machine using Node 24.22.2. Wrangler logs were kept in the workspace to fit this environment. No cloud account or paid resource was created. GitHub CI has not run. M0's WSL2 under-30-minute acceptance remains unverified because WSL2 is unavailable here. The next step is to connect the public repository and verify the fresh WSL2 setup; see the [M0 review](../reviews/M0-review.md).

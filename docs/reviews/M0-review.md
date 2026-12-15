# M0 review — Foundations

**Status:** Implementation prepared locally; milestone acceptance is waiting on owner setup and external verification.

## Acceptance criteria and evidence

| Criterion                                                   | Status       | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ----------------------------------------------------------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CI is green on the skeleton apps                            | Partial      | Local Prettier, ESLint, TypeScript, Vitest and Wrangler dry-run checks passed. GitHub CI has not run because no remote repository is connected. The exact pnpm 12.29 install could not finish on this Windows sandbox because pnpm cannot create workspace symlinks; Linux/WSL remains unverified.                                                                                                                           |
| A planted fake secret is blocked locally and in CI          | Partial      | `scripts/check-canary.mjs` detected the synthetic canary with Gitleaks 8.30.1. A staged-canary check also returned a leak finding; the empty Git repository printed an extra “could not resolve HEAD” message, so a normal hooked commit still needs a run after the repository has a first commit. The CI has a pinned Gitleaks scan and an independently checksum-verified CLI canary step, but neither has run on GitHub. |
| A fresh WSL2 machine reaches `pnpm dev` in under 30 minutes | Not verified | `docs/DEVELOPMENT.md` now has pinned installation commands and start instructions. WSL2 is not installed on this host.                                                                                                                                                                                                                                                                                                       |
| The owner can follow the M0 explainer without help          | Not verified | The explainer has a project overview, folder map, M0 plan, step, timeline entry and glossary additions. Owner walkthrough has not happened.                                                                                                                                                                                                                                                                                  |

## Local checks run

- Prettier check: passed.
- ESLint: passed.
- TypeScript strict typecheck: passed.
- Vitest: 1 test passed.
- Playwright: the smoke test printed a passing assertion, but the runner did not exit cleanly in this Windows host, so this is not counted as a clean test run.
- Wrangler dry-run builds for portfolio, dashboard and scheduler: passed.
- Gitleaks stdin canary check: passed; the staged-file canary was detected.
- OpenTofu 1.13.11 `fmt -check`, `init -backend=false` and `validate`: passed. The downloaded Windows binary matched the official SHA-256 file.
- The combined frozen pnpm 12.29 install was attempted but Windows denied a required workspace symlink. Dependencies were installed using pnpm 11.25.0 with a copy-based layout to enable the local lint, type and unit checks; this is not a substitute for the pinned Linux/WSL install.

## What changed

The workspace now has the pnpm monorepo structure, strict TypeScript, lint/format/test tooling,
Cloudflare Worker skeletons, local D1/R2 bindings, sample-only content, lefthook, least-privilege
GitHub workflows pinned to full commit SHAs, Dependabot, OpenTofu validation, security metadata,
and the documentation skeleton. No application features, cloud resources, secrets, or paid services
were created.

## Known limitations

- This folder has no connected GitHub remote, no initial commit and no pull request. Branch protection, repository settings, and hosted CI therefore remain unverified.
- The host is Windows with Node 20 installed and WSL2 absent. Node 24.22.2 was downloaded into ignored `work/` solely for local checks; the actual WSL2 setup has not been tested.
- The Playwright smoke assertion passed in output, but the test runner did not close cleanly, so its process exit is unresolved.
- The local workers are intentionally empty M0 skeletons. They do not implement dashboard authentication, portfolio access, persistence or product features.

## How to verify it yourself

1. Complete setup guide A–C in `docs/spec/07_OWNER_SETUP_GUIDE.md` and open the repository inside WSL2.
2. Connect the local branch to `github.com/Mototaz/Mouetaz`, push it and open the M0 pull request. Review CI and fix any failures before merging.
3. Follow `docs/DEVELOPMENT.md` from a clean WSL2 environment and time the install through `pnpm dev`.
4. Install Lefthook and temporarily stage the labelled synthetic canary to confirm the local hook blocks it; remove that staged test immediately afterward.
5. Read [the M0 explainer](../explainer/M0-foundations.md) and note any step that needs a clearer explanation.

## Explainer

See [M0 — Foundations](../explainer/M0-foundations.md). The timeline and glossary are current with this review.

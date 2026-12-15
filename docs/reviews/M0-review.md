# M0 review — Foundations

**Status:** Draft PR #1 is open and all hosted checks pass. M0 acceptance awaits owner review and the WSL2 walkthrough.

## Acceptance criteria and evidence

| Criterion                                                   | Status       | Evidence                                                                                                                                                                                                                                                                                  |
| ----------------------------------------------------------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CI is green on the skeleton apps                            | Pass         | GitHub CI passed on draft PR #1 after excluding the pre-existing root `index.html` from formatting checks. Local Prettier, ESLint, TypeScript, Vitest and Wrangler dry-run checks also passed. The exact pnpm 12.29 install remains unverified in Linux/WSL.                              |
| A planted fake secret is blocked locally and in CI          | Pass         | `scripts/check-canary.mjs` detected the synthetic canary locally; the hosted secret scan and canary step passed on PR #1. The staged-canary check also detected the fixture locally.                                                                                                      |
| A fresh WSL2 machine reaches `pnpm dev` in under 30 minutes | Not verified | The first attempt used the guide's npm install with scripts disabled, so pnpm's native binary setup was skipped; commands were also run from `~`, not the repository root. The guide now uses pnpm's pinned standalone installer and checks the repository root. The owner must rerun it. |
| The owner can follow the M0 explainer without help          | Not verified | The explainer has a project overview, folder map, M0 plan, step, timeline entry and glossary additions. Owner walkthrough has not happened.                                                                                                                                               |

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

- The connected public GitHub repository has draft PR #1 (`codex/m0-foundations` → `main`). Hosted checks pass, but the PR still needs owner review and merge. Branch protection remains unverified.
- The implementation host is Windows. The owner reports WSL2 is installed, but the current session returns `Wsl/E_ACCESSDENIED`; the Linux walkthrough has not been tested. Node 24.22.2 was downloaded into ignored `work/` solely for local checks.
- The WSL guide was corrected after the first owner attempt: pnpm 12's native setup was skipped by `--ignore-scripts`, and commands were run from the home directory. The updated guide still needs owner verification.
- The first Linux `pnpm dev` attempt started all three Wrangler processes together. Their HTTP ports were distinct, but the default inspector port selection raced. The launcher now passes a unique inspector port to each Worker; this fix still needs verification in WSL.
- Cloudflare read-only inspection found an active zone with DNSSEC enabled, mail-routing records and no website DNS records, Pages project or Worker deployment. No Cloudflare changes or deployments were made. Account billing subscriptions could not be inspected because the connection lacks the required scope.
- The Playwright smoke assertion passed in output, but the test runner did not close cleanly, so its process exit is unresolved.
- The local workers are intentionally empty M0 skeletons. They do not implement dashboard authentication, portfolio access, persistence or product features.

## How to verify it yourself

1. Review draft PR #1 and merge it when satisfied.
2. Open the repository inside WSL2 and follow `docs/DEVELOPMENT.md`; time the setup through `pnpm dev`.
3. Install Lefthook and temporarily stage the labelled synthetic canary to confirm the local hook blocks it; remove that staged test immediately afterward.
4. Read [the M0 explainer](../explainer/M0-foundations.md) and note any step that needs a clearer explanation.

## Explainer

See [M0 — Foundations](../explainer/M0-foundations.md). The timeline and glossary are current with this review.

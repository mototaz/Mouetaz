# Your project, in plain English

This project will become two connected websites: a private Command Centre for your work and an invite-only engineering portfolio. The dashboard keeps private material separate from the portfolio, and sensitive journal and vault data are encrypted in your browser. The portfolio will tell a five-part “blueprint to build” story, with a lightweight version that works without 3D. The system is designed around free service tiers; the domain is the planned cost, and no paid service is to be enabled. Each milestone starts with a plan for you to review and ends with a record of what works and how to check it.

```text
You → private dashboard → selected, reviewed portfolio content → invited visitors
       encrypted journal and vault             public-facing copy
```

## How the build works

The work is split into milestones. For each one I write a plan and explain it in everyday language first. You review the plan before I build. At the end I document what works and how you can check it. M0 is the foundation; its plan is ready for your review, and coding waits for your approval.

## Where things stand

M0 foundation code and documentation are prepared locally; GitHub CI and the WSL2 setup check are still pending, and no cloud resources have been created.

## Timeline

- **15 December 2026 — I prepared the project brief:** copied the eight specifications and master prompt into this workspace, then wrote the M0 plan and this explainer starter. See [M0 plan](../plans/M0-plan.md).
- **15 December 2026 — You approved M0, and I built the foundation:** created the toolchain, sample Workers, local test setup, security workflows and project notes on `feat/m0-foundations`. See [M0 chapter](M0-foundations.md) and [M0 review](../reviews/M0-review.md).

## Folder map

- `apps/` — the portfolio, dashboard and scheduled Worker skeletons.
- `packages/` — shared design, data rules, encryption, 3D scenes and test helpers, ready for later features.
- `infra/` — the empty OpenTofu skeleton; live cloud setup comes in a later milestone.
- `docs/spec/` — the product, design, architecture, security, operations and milestone requirements.
- `docs/plans/` and `docs/reviews/` — plans for your approval and evidence of completed work.
- `docs/explainer/` — this plain-English guide.

## Everyday commands

- `pnpm install --frozen-lockfile --ignore-scripts` — installs the exact tools in the lockfile without running package scripts.
- `pnpm exec lefthook install` — connects the local secret, format and lint checks to Git.
- `pnpm check` — runs the format, lint, type, unit, browser and Worker build checks.
- `pnpm test:e2e` — opens the starter portfolio in a browser and checks that it responds.
- `pnpm dev` — starts the three local Workers with sample D1 and R2 bindings.

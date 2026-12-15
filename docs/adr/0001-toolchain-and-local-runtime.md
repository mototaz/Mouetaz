# ADR 0001: M0 toolchain and local runtime

- **Status:** Accepted for M0
- **Date:** 15 December 2026

## Decision

Use Node.js 24.22.2 LTS and pnpm 12.29.0. Pin exact versions of the root development tools in
`package.json`, commit the pnpm lockfile, and disable dependency lifecycle scripts by default.
Cloudflare Workers run locally through Wrangler's local emulator. M0 includes only empty Worker
skeletons and local sample bindings; cloud deployment and application features remain future work.
The offline infrastructure validator uses OpenTofu 1.13.11, the stable release shown on the official
OpenTofu release page when checked on 15 December 2026.
Local Wrangler commands turn off the interactive terminal panel so the three-worker launcher and
automated browser tests can start and stop cleanly. The flag is documented in Cloudflare's Wrangler
command reference.

TypeScript is pinned to 6.0.3, with typescript-eslint 8.76.0. Although TypeScript 7.0.2 was available,
ESLint reported that typescript-eslint did not support TypeScript 7.0 yet. Its declared peer range at
the time was TypeScript `<6.1.0`, so the latest compatible TypeScript 6 release was selected.

## Why

The source machine has Node 20.11.0, which is end-of-life. The official Node release page lists
Node 24 and 26 as LTS lines; the Node 24 line was chosen for compatibility with current ecosystem
tools. As checked on 15 December 2026, Node's official download page lists 24.22.2 and 26.14.0 LTS.
Node 24 is the conservative supported runtime for this initial toolchain. pnpm 12.29.0 was the
latest stable package manager version shown by the official npm registry on 15 December 2026 and
supports Node 18 or newer.

## Verification and follow-up

Official release information checked: [Node.js releases](https://nodejs.org/en/about/previous-releases),
[Node.js downloads](https://nodejs.org/en/download), and [pnpm package.json documentation](https://pnpm.io/package_json).
OpenTofu version checked against [official releases](https://github.com/opentofu/opentofu/releases).
The Wrangler option was checked in [Cloudflare's command reference](https://developers.cloudflare.com/workers/wrangler/commands/workers/).
Tool versions are pinned in the package manifest. Recheck official releases before depending on a
provider limit or an API in later milestones.

## Consequences

The current Windows host cannot meet the WSL2 requirement because WSL2 is not installed. A fresh
WSL2 setup and under-30-minute walkthrough remain to be verified after the owner completes setup
guide A.

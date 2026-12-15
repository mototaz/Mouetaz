# Glossary

Technical words are explained here in alphabetical order.

- **Branch** — a separate line of changes that can be reviewed before joining the main code. M0 is on `codex/m0-foundations`.
- **CI (continuous integration)** — automatic checks that run against code changes before they can be merged. See M0 and `.github/workflows/ci.yml`.
- **Cloudflare Worker** — a small program that runs on Cloudflare's network. Wrangler runs these Workers locally for this project. See the architecture specification and M0.
- **Command Centre** — your private dashboard for ideas, journal, tasks, projects, files and site operations. See the project overview.
- **D1 and R2** — Cloudflare's database and object-file storage services. Wrangler emulates these locally for development. See the architecture specification.
- **Dependabot** — GitHub's tool that proposes updates for packages and workflow actions. See `.github/dependabot.yml`.
- **DNSSEC** — a DNS security feature that lets resolvers verify that DNS answers have not been changed in transit. The domain zone reports it as active.
- **End-to-end encryption** — your browser encrypts information before sending it, so the server stores unreadable ciphertext. See the security specification and M2/M3 chapters.
- **ESLint** — a tool that checks code for common mistakes and project rule violations. See M0 and `eslint.config.js`.
- **Gitleaks** — a tool that scans code changes for values that look like passwords or access keys. See M0 and `.gitleaks.toml`.
- **GitHub Actions** — GitHub's service for running automated project workflows. See `.github/workflows/`.
- **Lifecycle script** — a command a package can run automatically while it is being installed. This project disables these by default to reduce supply-chain risk. See M0 and `.npmrc`.
- **Lockfile** — a file that records the exact dependency versions installed, so repeat installs use the same packages. See `pnpm-lock.yaml`.
- **M0 (Foundations)** — the first milestone, setting up the repository, development tools, checks and documentation before product features.
- **Monorepo** — one repository that holds several related apps and shared code packages. See the M0 plan.
- **OpenTofu** — a tool for describing and checking cloud infrastructure as configuration files. M0 only adds an empty, offline-checked skeleton in `infra/`.
- **Playwright** — a browser automation tool that checks pages by opening them in a real browser. See M0 and `tests/e2e/`.
- **Pages project** — a Cloudflare service that builds and serves a website. No project is configured for this domain yet.
- **pnpm** — the package manager used to install the exact tools recorded in the lockfile. See M0 and `package.json`.
- **Portfolio** — the invite-only professional website at `mouetaz.com`. See the product specification.
- **Prettier** — a tool that formats code and documentation consistently. See M0 and `.prettierrc.json`.
- **Secret scanner** — a tool that searches changes for values that look like passwords or access keys. Gitleaks runs locally and in CI. See M0.
- **Staging** — a protected test environment that uses sample data before changes reach the live site. See the architecture specification.
- **TypeScript strict mode** — extra compiler checks that make code describe its data shapes clearly and catch common mistakes before runtime. See `tsconfig.json`.
- **Vitest** — the unit test runner used to check small pieces of code. See M0 and `tests/`.
- **Wrangler** — Cloudflare's command-line tool for developing Workers and emulating their local bindings. See M0 and the app configuration files.
- **WSL2** — Windows Subsystem for Linux version 2, which provides the Ubuntu development environment required by this project. See setup guide A.

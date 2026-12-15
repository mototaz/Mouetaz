# Local development

## Requirements

Use WSL2 with Ubuntu 24.04, not PowerShell or a checkout under `/mnt/c`. Open the repository from
the Ubuntu filesystem in VS Code connected to WSL. In Windows PowerShell, install WSL2 if needed:

```powershell
wsl --install -d Ubuntu-24.04
```

Restart Windows if requested, open Ubuntu from the Start menu, and create your Linux username and
password. In the Ubuntu terminal, install the base packages and Node.js version manager:

```sh
sudo apt update
sudo apt upgrade -y
sudo apt install -y ca-certificates curl git unzip age
curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash
source ~/.bashrc
nvm install 24.22.2
nvm use 24.22.2
npm install --global pnpm@12.29.0 --ignore-scripts
```

Install pinned OpenTofu and Gitleaks binaries with their published SHA-256 checksums:

```sh
mkdir -p "$HOME/.local/bin" "$HOME/.cache/mz-tools"
cd "$HOME/.cache/mz-tools"
curl -fsSLO https://github.com/opentofu/opentofu/releases/download/v1.13.11/tofu_1.13.11_linux_amd64.zip
curl -fsSLO https://github.com/opentofu/opentofu/releases/download/v1.13.11/tofu_1.13.11_SHA256SUMS
grep 'tofu_1.13.11_linux_amd64.zip' tofu_1.13.11_SHA256SUMS | sha256sum --check
unzip -o tofu_1.13.11_linux_amd64.zip tofu
install -m 755 tofu "$HOME/.local/bin/tofu"
curl -fsSLO https://github.com/gitleaks/gitleaks/releases/download/v8.30.1/gitleaks_8.30.1_linux_x64.tar.gz
echo '551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb  gitleaks_8.30.1_linux_x64.tar.gz' | sha256sum --check
tar -xzf gitleaks_8.30.1_linux_x64.tar.gz gitleaks
install -m 755 gitleaks "$HOME/.local/bin/gitleaks"
echo 'export PATH="$HOME/.local/bin:$PATH"' >> "$HOME/.bashrc"
source "$HOME/.bashrc"
```

The exact versions and release sources are recorded in `docs/adr/0001-toolchain-and-local-runtime.md`.
M0 could not run this fresh-machine walkthrough because WSL2 is not installed on its implementation
host, so the under-30-minute acceptance check still needs owner verification.

## Install

From the repository root in WSL:

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm exec playwright install --with-deps chromium
pnpm exec lefthook install
```

Dependency install scripts are disabled by default to reduce supply-chain risk. If a future
dependency needs a build step, review it and add only that package to pnpm's explicit build allow
list in an ADR.

## Start the local Workers

```sh
pnpm dev
```

Wrangler starts local Workers for the portfolio at `http://localhost:4321`, dashboard at
`http://localhost:5173`, and scheduler at `http://localhost:8788`. Wrangler emulates the Worker
runtime and local D1/R2 bindings; no Cloudflare account or credentials are used. These are M0
skeletons, not application features. Stop them with Ctrl+C.

## Checks

```sh
pnpm check
pnpm test:e2e
```

`pnpm check` checks formatting, lint, TypeScript, unit tests and the Worker build skeletons.
`pnpm test:e2e` launches the portfolio Worker and checks that the local starter responds. The local
secret hook also needs `gitleaks` installed; it runs against staged changes. Lefthook is installed
into Git by the `lefthook install` command above; then `git commit` runs the local secret, format and
lint checks, and `git push` runs unit tests.

## Sample data and secrets

`tests/fixtures/sample-content.json` is fictional and labelled. Seed data must be used only in local
and staging environments. Never add real personal content, credentials, invitation links, contact
details or account identifiers. `.dev.vars.example` and secret examples use dummy placeholders only.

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
npm uninstall --global pnpm
curl -fsSL https://get.pnpm.io/install.sh | env PNPM_VERSION=12.29.0 sh -
source ~/.bashrc
pnpm --version
```

The standalone installer installs the pinned pnpm native binary. Do not install pnpm with
`npm install --global ... --ignore-scripts`: pnpm's binary setup would be skipped. Project
dependencies still install with scripts disabled below.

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
The owner reports WSL2 is installed, but the implementation session cannot access it. The
under-30-minute acceptance check still needs verification from the Ubuntu environment.

## Install

Keep the checkout in Ubuntu's Linux filesystem, not under `/mnt/c`. If you have not cloned the
repository yet, open Ubuntu and run:

```sh
mkdir -p ~/src
git clone https://github.com/mototaz/Mouetaz.git ~/src/Mouetaz
```

Then enter the repository and confirm it contains the root manifest:

```sh
cd ~/src/Mouetaz
pwd
test -f package.json
```

`pwd` should begin with `/home/`, and `test -f package.json` should exit without an error. Run the
following commands from this repository root:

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

Wrangler first applies the dashboard migrations to the local-only `local-core` database, then starts
the portfolio at `http://localhost:4321`, dashboard at `http://localhost:5173`, and scheduler at
`http://localhost:8788`. Each Worker has a distinct inspector port. Wrangler emulates the Worker
runtime and local D1/R2 bindings; no Cloudflare account or remote database is used. The dashboard
currently fails closed with HTTP 503 until Access settings are configured; local test-key login is a
follow-up task. Stop the Workers with Ctrl+C.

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

Before any future staging deployment, run `pnpm staging:preflight` with owner-reviewed Access
configuration in the environment. It fails closed unless `DEPLOY_APPROVED=true`, rejects paid-action
flags and refuses live R2. A passing preflight does not deploy; the owner must still review and run
the deployment command.

If pnpm reports that its native binary setup script was skipped, repeat the pnpm installation above
using the standalone installer. If `pnpm dev` or `pnpm check` says a command was not found, run
`pwd` and `test -f package.json` to confirm you are in the repository root rather than `~`.

## Sample data and secrets

`tests/fixtures/sample-content.json` is fictional and labelled. Seed data must be used only in local
and staging environments. Never add real personal content, credentials, invitation links, contact
details or account identifiers. `.dev.vars.example` and secret examples use dummy placeholders only.


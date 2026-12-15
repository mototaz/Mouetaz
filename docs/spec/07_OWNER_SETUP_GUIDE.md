# 07 — Owner Setup Guide (steps only you do)

The agent never does these steps and never sees the secrets. It refers you to the relevant section when a milestone needs one. Tick each box as you go. Once the build starts, the agent's beginner's explainer (`docs/explainer/README.md` in your repository) explains every step in plain English, including why the steps in this guide matter.

## A. Your Windows 11 machine (before M0)

- [ ] Install WSL2 with Ubuntu (current LTS) and update it.
- [ ] Install VS Code and its WSL extension; open VS Code connected to WSL. Tip: to read any `.md` file (like this guide) formatted, open it and press **Ctrl+Shift+V**.
- [ ] Inside WSL install: git, Node.js LTS (via a version manager such as fnm or nvm), pnpm, OpenTofu, gitleaks, age. The agent's `docs/DEVELOPMENT.md` will list exact commands.
- [ ] Configure git (`user.name`, and `user.email` set to your GitHub no-reply address, shown in GitHub → Settings → Emails once you've done section B; it looks like `<id>+Mototaz@users.noreply.github.com`) and, optionally, SSH commit signing.
- [ ] Use a password manager for any remaining passwords and recovery codes.

## B. GitHub (before M0)

- [ ] Turn on passkey MFA for your GitHub account; save the recovery codes offline.
- [ ] Settings → Emails: add your personal email (`{{OWNER_EMAIL}}`, written in your private copy of the pack README) if it isn't there, verify it and make it your **primary** email. Cloudflare Access signs you in through GitHub and checks the address GitHub gives it. Then turn on **Keep my email addresses private** and **Block command line pushes that expose my email**.
- [ ] Create the **public** repository `Mouetaz` under your account `Mototaz` (`github.com/Mototaz/Mouetaz`, no template). Copy `docs/spec/` into it and save the master prompt as `docs/MASTER_PROMPT.md`. Leave the pack's README out (it holds your email), and don't put your personal email in any file you commit.
- [ ] Settings → Code security: turn on secret scanning, push protection, CodeQL (default setup), Dependabot alerts and security updates, private vulnerability reporting.
- [ ] Settings → Actions → General: require approval for **all outside collaborators**; workflow permissions **read-only**; don't allow Actions to create or approve pull requests.
- [ ] Settings → Branches: protect `main` once the first CI workflow exists (the agent tells you which checks to require), and apply the rules to administrators too.
- [ ] Settings → Environments: create `staging`, `production`, `infra`, `backup`, `restore-drill`, `monitoring`; restrict each to the `main` branch; add **yourself as a required reviewer** on `infra` and `restore-drill`.
- [ ] Settings → Secrets and variables → Actions → Variables: add `DASH_PRODUCTION_ENABLED` = `false` and `PORTFOLIO_PRODUCTION_ENABLED` = `false`. You switch the first to `true` when the dashboard launches (M4) and the second at the portfolio launch (M8).

## C. Domain (before M1)

- [ ] Create a Cloudflare account with your personal email (`{{OWNER_EMAIL}}`) and turn on passkey or security-key MFA; save recovery codes offline. Give that email account passkey or security-key MFA too: it receives your alerts and the recovery emails for your other accounts.
- [ ] Expect to add a card or PayPal: Zero Trust (D) asks for payment details even on its Free plan (no charge), and R2 needs a payment method and **bills any usage above its free allowance**. The app guards against that, but also set a **budget alert** in Billing at a low amount (e.g. $1).
- [ ] Register **mouetaz.com** on Cloudflare Registrar (it was available on 15 December 2026, so register it soon). Expect about $11 a year for a .com at cost (check the price shown).
- [ ] Turn on **DNSSEC** (one click) and confirm the registrar lock is on and auto-renew is on.

## D. Cloudflare Zero Trust and Access (M1)

- [ ] Create a Zero Trust organisation on the **Free** plan (payment details are required; you won't be charged).
- [ ] Add **GitHub** as the identity provider (your GitHub account has MFA). Do not enable one-time PIN. Use its **Test** button: the email it shows must be your personal email. If it shows another address, fix your primary email on GitHub (section B) first.
- [ ] Create **two service tokens** (Access → Service credentials): `ci-staging`, stored in the `staging` environment, and `ci-production`, stored in `production`, `backup`, `restore-drill` and `monitoring`. Give the agent only each token's ID and Client ID, never the Client Secret. Their policies must use the **Service Auth** action. Note each token's expiry date for rotation.
- [ ] The agent's OpenTofu code creates the two Access applications (production and staging) and their policies; you run the `infra` workflow (or apply locally) and approve it.
- [ ] Note the Access **team domain** and **application audience (AUD) tags** and add them as Worker secrets or variables when the agent asks.

## E. Email alerts (M1)

- [ ] In Cloudflare Email Service, verify your personal email (`{{OWNER_EMAIL}}`) as a destination address and onboard `mouetaz.com` as a sending domain (Cloudflare adds the DNS records, including a strict DMARC record if you don't already have one; that's expected). On the Workers Free plan, sending to your verified address is free.
- [ ] Alerts go only to you. Invite links are sent by you manually. If the first test alert lands in spam, mark it as not spam (or add a filter) so later alerts reach your inbox.

## F. Turnstile (M1)

- [ ] Create Turnstile widgets for `mouetaz.com` and `staging.mouetaz.com` (or let OpenTofu create them); store the secret keys as Worker secrets.

## G. API tokens and secrets (M1)

- [ ] Create **separate** Cloudflare API tokens, each with the least permissions the agent lists: staging deploy, production deploy, infra (DNS, Access, rules), backup (D1 export; the agent tells you whether Read is enough or Edit is needed), restore drill (create and delete one temporary D1 database), and R2 bucket-scoped tokens: `backups` (object read and write), a read-only token for `vault` and `public-media` (copied to Oracle), and one for the OpenTofu state bucket.
- [ ] Create a long random **OpenTofu state encryption passphrase** and store it only in the `infra` environment (and offline).
- [ ] Put each token only in its GitHub environment.
- [ ] Generate and store as Worker secrets (staging and production get **different** values): `INVITE_PEPPER`, `RECOVERY_CODE_PEPPER` and any others the agent lists (`openssl rand -base64 32` in WSL).
- [ ] Add 90-day rotation reminders (the dashboard will also remind you).

## H. Oracle Cloud Always Free (M4)

- [ ] Sign up with home region **UK South (London)**. This can't be changed later. A phone number and card are needed for verification; stay on Always Free.
- [ ] Turn on MFA; save recovery codes offline.
- [ ] Create a **budget alert** (e.g. at 1 unit of your currency) so you're warned of any charge.
- [ ] Create a private Object Storage bucket (e.g. `mz-backups`). Leave object versioning **off** and add a **retention rule** of 30 days instead: Oracle doesn't allow both, and the retention rule is what stops early deletion. Don't lock the rule until a few restore drills have passed.
- [ ] Add the lifecycle rules the agent lists (old nightly copies, monthly copies, file copies).
- [ ] Create two IAM users, each in its own group with a **Customer Secret Key** for the S3-compatible API: a **backup writer** that can only create objects in that bucket (store its key in `backup`) and a **drill reader** that can only read and list them (store its key in `restore-drill`). The agent gives you the exact policy statements.
- [ ] Don't create any compute instances yet (see 08 F1).

## I. Backup encryption keys (M4)

- [ ] On your machine, generate two age key pairs:
  - **Recovery key**: print the private key (or save to two offline USB sticks) and store it in two separate safe places. Never upload it anywhere.
  - **Drill key**: store the private key only in the `restore-drill` GitHub environment, then delete your local copy.
- [ ] Give the agent the two **public** keys (safe to share and commit).

## J. Launch checks

**Dashboard launch (M4)**

- [ ] Both production passkeys work; recovery codes and the production encryption recovery kit are stored offline.
- [ ] You've tested restoring from the recovery kit and from a backup with the offline key (following the runbook).
- [ ] MFA is confirmed on Cloudflare, GitHub, Oracle, your personal email account and your passkey-sync account (Apple, Google or Microsoft).
- [ ] Production secrets differ from staging.
- [ ] A quick search of the repository (including the explainer) and recent Actions logs finds no personal email, account IDs or secrets.
- [ ] `DASH_PRODUCTION_ENABLED` is switched to `true`, and the first production deploy passed its smoke tests.

**Portfolio launch (M8)**

- [ ] The repository and Actions log search is repeated and still clean.
- [ ] Your real content is entered and published; sample content isn't in production.
- [ ] `PORTFOLIO_PRODUCTION_ENABLED` is switched to `true`, and the portfolio smoke tests passed.
- [ ] First invite created and tested on your own second device.

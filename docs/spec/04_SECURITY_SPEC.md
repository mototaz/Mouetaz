# 04 — Security Specification

Target: **OWASP ASVS 5.0 Level 2** (use the latest published ASVS version at build time). Maintain `docs/security/ASVS_CHECKLIST.md` mapping each applicable requirement to code, tests or a justified "not applicable".

## 1. Threat model (highest risk first)

| # | Threat | Main mitigations |
|---|---|---|
| T1 | Takeover of an owner account (Cloudflare, GitHub, Oracle, registrar, identity provider, the owner's email account) | Passkey or security-key MFA everywhere; registrar lock; DNSSEC; recovery codes offline; alerting |
| T2 | XSS in the dashboard stealing decrypted data or keys in memory | Strict CSP with nonces, Trusted Types, no raw HTML, Markdown sanitised, dependency hygiene |
| T3 | Invite links leaked, forwarded or scraped | High-entropy tokens stored as HMAC; POST redemption; 3-device cap; weekly rotation; revocation; no-referrer; alerts |
| T4 | Supply-chain compromise (npm package, GitHub Action) or a leaked secret | Pinned versions and SHAs; frozen lockfile; install scripts off; secret scanning and push protection; least-privilege tokens; deploy job never builds or installs app dependencies |
| T5 | Broken access control or misconfiguration (e.g. gated asset served publicly) | Deny by default; Access JWT verified in code; automated negative tests; isolation of bindings |
| T6 | Data loss or ransomware-style deletion | Time Travel; encrypted nightly backups in two providers; bucket locks and retention rules; backup credentials that can't delete; monthly restore drill |
| T7 | Abuse of public forms (spam, enumeration, cost exhaustion) | Turnstile; rate limits; size limits; generic responses |
| T8 | Privacy breach of visitor data | Data minimisation; no IP storage; 6-month retention; privacy notice |

## 2. Owner accounts (documented in 07; verified before the dashboard launch in M4)

Passkey or hardware-key MFA on Cloudflare, GitHub, Oracle, the identity provider and the owner's personal email account (it receives alerts and account-recovery emails). Recovery codes printed and stored offline in two places. Note in the guide: if both owner passkeys sync through one platform account (Apple, Google or Microsoft), that account must also have strong MFA.

## 3. Dashboard authentication (two layers)

### Layer 1: Cloudflare Access

- **Two Access applications**, each with its own audience (AUD) tag: production (`dash.mouetaz.com`) and staging (`staging-dash.mouetaz.com` and `staging.mouetaz.com`). Allow policy: only `{{OWNER_EMAIL}}` via the GitHub identity provider (the owner's GitHub account has passkey MFA, and this address is its verified primary email; Access reads it through the provider's read-only email permission). The real address is supplied as configuration (`OWNER_EMAIL`), never committed. One-time PIN disabled. Access session: 8 h.
- **The Worker verifies the `Cf-Access-Jwt-Assertion` on every request**: signature against the team JWKS (cached), `aud` equals its own environment's tag, `iss` equals the team domain, `exp` and `nbf`, and `email` equals the owner. Reject otherwise (never trust Access alone, so a DNS or route mistake can't expose the app).
- **Service tokens** for GitHub Actions, one per environment (they use no Zero Trust seat), are admitted only by a **Service Auth** policy. Their JWTs carry no email: the Worker accepts them, matched by client ID (`common_name`), only on `POST /api/ops/backup-runs`, `POST /api/ops/restore-drills` and `GET /api/health`. The staging application also admits the staging token, so smoke tests and the ZAP scan can reach the staging portfolio (sample data only).
- **Local development** has no Access: the local stack signs test JWTs with a test key and the Worker verifies them exactly as in production. There is no "skip auth" switch; deployed configurations can't load test keys, and a test proves that staging rejects a test-key JWT.

### Layer 2: Passkeys (WebAuthn)

- Relying party ID `dash.mouetaz.com`; `userVerification: "required"`; discoverable credentials; attestation `none`; single-use challenges stored server-side for 5 minutes.
- At least two passkeys (phone and laptop). Store sign counter and backup flags; alert on anomalies. Staging has its own relying party ID (`staging-dash.mouetaz.com`), so the owner registers separate staging passkeys.
- Adding or removing a passkey requires a fresh passkey assertion and sends an alert.
- **Recovery codes**: 10 single-use codes (≥ 80 bits each) stored as HMAC with a server secret; using one only allows registering a new passkey, and sends an alert.
- Failed attempts: progressive delay; alert after 5 failures in 15 minutes.

### Sessions

- Cookie `__Host-mz_s`: `Secure; HttpOnly; SameSite=Strict; Path=/`; opaque 256-bit value; stored hashed.
- **Idle timeout 15 minutes; absolute 8 hours.** New session on login (fixation protection). "Sign out everywhere".
- **Step-up**: a fresh passkey assertion (within 5 minutes) is required for export, delete-all, passphrase change, passkey changes, invite creation and revoking all sessions.
- New-country login → alert (country from the Cloudflare request metadata; no IP stored).

## 4. End-to-end encryption (journal and vault)

- **Passphrase** chosen by the owner (strength check, e.g. zxcvbn score ≥ 4; suggest 5+ random words). Never sent to the server.
- **Key encryption key (KEK)** = Argon2id(passphrase, 16-byte random salt), parameters tuned to about 1 second on the owner's laptop (starting point: 64 MiB memory, 3 iterations, parallelism 1); parameters stored with the wrapped key. Use an audited WebAssembly Argon2 implementation; record the choice in an ADR.
- **Account key (AK)**: random 256-bit key. Stored on the server only **wrapped** (AES-256-GCM) by: (a) the KEK; (b) a **recovery key** (random 256-bit, shown once as words and a QR code in a printable recovery kit); (c) optionally a key derived from the WebAuthn PRF extension on supporting authenticators (unlock with a passkey).
- **Per-item data key (DEK)**: random 256-bit; AES-256-GCM with a random 96-bit IV; additional authenticated data = `item_id | type | key_version` (plus the field name if a record holds more than one ciphertext); DEK wrapped by the AK. Do **not** put the row's `version` in the AAD: it changes on edits that don't re-encrypt (soft delete, restore, moving a file to another folder), which would make the item impossible to decrypt.
- **Files**: encrypted in 1 MiB chunks, each with its own IV and AAD (`item_id | chunk_index | total_chunks`); filename, file type, tags and other metadata are encrypted. The server learns only sizes, chunk counts, timestamps, the shape of the folder tree (not names) and which items are linked.
- Keys held in memory as non-extractable `CryptoKey` objects where possible; **locked after 15 minutes idle**, on manual lock, and on sign-out.
- Search: an in-memory index (e.g. MiniSearch) built after unlock, never persisted.
- Passphrase change re-wraps the AK only. Test vectors and round-trip tests are required; a test asserts that no plaintext reaches the network or storage.
- Recovery kit flow is tested on a clean browser profile in M3.

## 5. Invites and visitor sessions

- Token: 32 random bytes, base64url, minted only when the owner reveals the link (03 §9). Stored only as `HMAC-SHA256(INVITE_PEPPER, token)`; the raw token is never stored or logged. Comparison in constant time.
- **Link format `https://mouetaz.com/i#<token>`**: the token sits in the URL fragment, which browsers never send to servers, so it can't appear in server or Cloudflare logs, `Referer` headers or link previews. `GET /i` is a static page (`Cache-Control: no-store`, `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex`); its script reads the fragment and calls `POST /api/i/lookup` (no state change) to show the first name. **Redemption is `POST /api/i/redeem`**, sent only when the visitor presses Continue, with an invisible Turnstile check, so link-preview bots and mail scanners can't consume device slots.
- On redemption: check invite status, link validity window and device count (≤ 3; a device already registered to this invite keeps its slot); set `__Host-mz_d` (random device id, stored only as an HMAC; expires when the invite ends) and `__Host-mz_v` (session: `Secure; HttpOnly; SameSite=Lax`); clear the fragment from the address bar and go to `/welcome`.
- The visitor session expires at the end of its link generation and is re-validated against the invite's status on **every** gated request (revocation is immediate).
- Every gated page, API and media response checks the session server-side; gated content is **never** placed in public static assets. All gated paths are listed in the portfolio Worker's `assets.run_worker_first` setting, so the session check runs even if a file is ever emitted as a static asset; only public routes may be prerendered, and a CI test fails the build if a gated route is.
- Rate limits: the Cloudflare rate-limiting rule on `/api/i/*`, plus app limits (e.g. 10 lookup or redemption attempts per 10 minutes per device or network hash; the network hash is an HMAC of the IP address with a daily key, kept only for the rate-limit window). Invalid tokens return the same generic response as expired ones.
- Alerts: device cap exceeded, revoked or expired link used repeatedly, unusual redemption volume.

## 6. Web hardening

**Headers on every response** (portfolio and dashboard; set centrally and tested):

- `Content-Security-Policy` with per-response nonces and `'strict-dynamic'`; `default-src 'self'`; `object-src 'none'`; `base-uri 'none'`; `frame-ancestors 'none'`; `form-action 'self'`; Turnstile origins allowed only where used; `worker-src 'self' blob:` and `'wasm-unsafe-eval'` only if the 3D decoders or Argon2 WASM require them (ADR). Dashboard adds `require-trusted-types-for 'script'`.
- `Strict-Transport-Security: max-age=63072000; includeSubDomains` (add `preload` after two stable weeks, owner approval).
- `X-Content-Type-Options: nosniff`; `Referrer-Policy: strict-origin-when-cross-origin` (`no-referrer` on invite routes); `Cross-Origin-Opener-Policy: same-origin`; `Cross-Origin-Resource-Policy: same-origin`; restrictive `Permissions-Policy`.
- `X-Robots-Tag: noindex` on the dashboard and all gated portfolio routes; the teaser is indexable only if the owner enables it in settings.

**Other rules:**

- CSRF: `SameSite=Strict` dashboard cookies, an `Origin` check on all state-changing requests, and JSON content type only.
- Output safety: React escaping only; no `dangerouslySetInnerHTML` except through a sanitiser (DOMPurify) behind a Trusted Types policy. Markdown rendered with raw HTML disabled.
- Input: Zod validation on every input, maximum sizes, allow-lists for enums, and file signature checks for uploads.
- Errors: generic messages with a correlation id; details only in sanitised logs.

## 7. API rules

Deny by default; an explicit authorisation check on every route (middleware plus a per-route test that the route rejects without Access, without a session, and with an expired session). Method allow-lists, request size caps and pagination limits.

## 8. Privacy (UK GDPR / EU GDPR aware)

Data minimisation: no IP addresses stored (country only, from request metadata; rate-limit keys are short-lived HMACs); no third-party trackers or fonts. A privacy notice covering who is responsible and how to contact them, what is stored and why (with the lawful basis), which services process it (Cloudflare; Oracle for encrypted backups), retention, how to request deletion, and that deleted data can remain in encrypted backups until they expire (up to 12 months for monthly copies). Default retention: analytics 6 months; declined access requests 90 days; contact messages 12 months; ended invites 6 months after ending (all configurable in Settings). A deletion request is handled from the dashboard (deletes all records for an email).

## 9. Logging, audit and alerts

- **Audit log**: append-only; each row stores `prev_hash` and `row_hash = SHA-256(prev_hash || canonical_row)`. The Security page verifies the chain. Covers logins, step-ups, passkey and recovery events, invite actions, publishing, exports, deletions, settings changes and ops events.
- Application logs are structured JSON with secrets, tokens and personal content redacted.
- **Email alerts to the owner** (Cloudflare Email Sending to the verified owner address): new login, new country, passkey or recovery event, failed-login burst, invite device cap or revoked-link use, backup missing or failed, restore drill result, uptime check missing, error-rate spike, free-tier usage over 70 %.

## 10. Secrets

Stored only in Worker secrets and GitHub environment secrets: `INVITE_PEPPER`, `DEVICE_PEPPER`, `RATE_LIMIT_SECRET`, `RECOVERY_CODE_PEPPER`, `SESSION_SECRET` (if needed), `ACCESS_AUD`, `OWNER_EMAIL` (configuration, never committed), `TURNSTILE_SECRET`, Cloudflare API tokens (per environment, least privilege), Access service tokens (one per environment), R2 credentials (bucket-scoped), Oracle S3-compatible keys (a create-only key in `backup`; a read-only key only in `restore-drill`), the OpenTofu state encryption key (`infra` only), the age **drill** private key (`restore-drill` only), and optionally a read-only, single-repository GitHub token for the Security page. Rotation runbook and 90-day reminders (plus each token's own expiry date). Separate values for staging and production.

## 11. Supply chain and repository

Public repository with secret scanning, push protection, CodeQL default setup, Dependabot alerts and grouped weekly updates, dependency review on pull requests, OpenSSF Scorecard, and branch protection on `main` (pull request required, status checks required, linear history, no force-push). Locally: gitleaks pre-commit hook. In CI: gitleaks, OSV-Scanner, a configuration scanner for OpenTofu (e.g. Trivy or Checkov), an SBOM (CycloneDX) attached to each release. pnpm with frozen lockfile and install scripts disabled except an explicit allow-list. All Actions pinned to full commit SHAs; `permissions: contents: read` by default; pull requests from forks never receive secrets; Actions require approval for outside contributors. Workflows never use `pull_request_target` or `workflow_run`; deployment jobs run only for pushes to `main`, in the same workflow run as the checks they depend on (05 §3).

## 12. Backups (security aspects)

Exports are encrypted with **age** to two recipients: the owner's **offline recovery key** (never in any system) and a **drill key** (only in the `restore-drill` GitHub environment, which requires the owner's approval). R2 tokens can't be limited to write-only, so the `backups` bucket has **bucket lock** rules (nightly copies locked 30 days, monthly copies 12 months). The Oracle backup user can only create objects, and the Oracle bucket has a 30-day **retention rule** (Oracle doesn't allow retention rules and versioning together, so versioning stays off). Lifecycle rules delete copies only after their lock ends. End-to-end encrypted content stays ciphertext inside backups.

## 13. Security testing

- Unit and integration tests for: JWT verification (bad signature, wrong `aud`, expired, test key outside local, service token outside its three routes), session expiry (idle and absolute), step-up, invite lifecycle (rotation, reveal and re-issue, device cap, same device across weekly links, revoke, expiry, preview-bot GET), gated asset access, CSP and header presence, CSRF origin check, rate limits, crypto round-trips (including decrypting after soft delete, restore and folder moves) and the "no plaintext leaves the browser" check.
- OWASP ZAP baseline scan against staging on every release (fail on high-risk findings).
- Pre-launch reviews before each go-live: M4 for the dashboard, scheduler and backups, and M8 for the public portfolio. Each covers the ASVS checklist for what is going live and a threat-model review; the incident runbook is rehearsed in M4.

## 14. Incident response (runbook `docs/runbooks/incident.md`)

1. Contain: revoke all owner sessions and visitor sessions; tighten the Access policy (block all); rotate the affected secrets and tokens.
2. Assess: audit log, Workers logs, GitHub audit and Actions history, Cloudflare and Oracle account activity.
3. Recover: redeploy a known-good build; restore data from Time Travel or backups; verify integrity.
4. Learn: write a post-incident ADR and update controls.

# 03 — Architecture and Data Specification

## 1. System overview

```
                    Internet
                       │
          Cloudflare edge (DNS, TLS, WAF, rate limit, Turnstile)
          ┌────────────┴──────────────┐
  mouetaz.com                     dash.mouetaz.com  ◄── Cloudflare Access (owner only)
  portfolio Worker (Astro SSR)    dash Worker (Hono API + React SPA static assets)
   binds: PUBLISHED_DB (read),     binds: CORE_DB, ACCESS_DB, PUBLISHED_DB,
          ACCESS_DB, PUBLIC_MEDIA         VAULT (R2), PUBLIC_MEDIA (R2), EMAIL
                       │
               scheduler Worker (1 hourly cron per environment)
               binds: CORE_DB, ACCESS_DB, EMAIL (no R2 buckets)
                       │
  GitHub Actions (public repo): CI, deploy, nightly backup, restore drill, uptime
                       │
  Backups: R2 `backups` bucket  +  Oracle Cloud Object Storage (UK South, London)
```

### Key isolation rule

The **portfolio Worker never binds `CORE_DB` or `VAULT`**. Private data is physically unreachable from the public side. Publishing is a deliberate copy, done by the dash Worker, of selected fields into `PUBLISHED_DB` and `PUBLIC_MEDIA`.

## 2. Hosts and environments

| Environment | Portfolio | Dashboard | Notes |
|---|---|---|---|
| Local | `localhost:4321` | `localhost:5173` (+ API) | Local emulation of Workers, D1 and R2; seed data |
| Staging | `staging.mouetaz.com` | `staging-dash.mouetaz.com` | **Both** behind Cloudflare Access; separate databases, buckets and secrets; sample data |
| Production | `mouetaz.com` (and `www` → 301) | `dash.mouetaz.com` | Real data. The dashboard goes live at M4; until the portfolio launches at M8, `mouetaz.com` shows a static holding page |

## 3. Repository layout (pnpm workspaces)

```
apps/
  portfolio/      Astro + React islands, Cloudflare adapter (SSR on Workers)
  dash/           Vite + React SPA (static assets) and Hono API in one Worker
  scheduler/      Cron Worker that dispatches scheduled tasks
packages/
  ui/             Design tokens, shared components
  schemas/        Zod schemas and shared types
  db/             Drizzle schemas and migrations for CORE_DB, ACCESS_DB, PUBLISHED_DB
  crypto/         Browser end-to-end encryption library (WebCrypto + Argon2id WASM)
  scenes/         React Three Fiber scenes and sub-assemblies
  testing/        Test utilities and fixtures (sample content)
infra/            OpenTofu: Cloudflare (DNS, Access, D1, R2, Workers routes, rules). Oracle is set up by hand (07 H)
.github/          Workflows, Dependabot, CODEOWNERS, issue and PR templates
docs/             spec/, plans/, reviews/, adr/, runbooks/, explainer/, MASTER_PROMPT.md, PROGRESS.md, DEVELOPMENT.md, CONTENT_GUIDE.md, CAD_PIPELINE.md
```

## 4. Data stores

| Store | Type | Contains | Bound by |
|---|---|---|---|
| `CORE_DB` | D1 | Ideas, journal (ciphertext), tasks, goals, projects, vault metadata (ciphertext), tags, links, owner auth (passkeys, sessions, recovery codes), key material (wrapped only), audit log, ops records | dash |
| `ACCESS_DB` | D1 | Invites, invite links (hashed), visitor devices and sessions, analytics events, access requests, contact messages | dash, portfolio |
| `PUBLISHED_DB` | D1 | Published sections, experience, showcases, CV metadata | dash (write), portfolio (read) |
| `VAULT` | R2 | End-to-end encrypted file chunks | dash |
| `PUBLIC_MEDIA` | R2 | Published images, 3D models, CV PDF. **Not public**: served only through the portfolio Worker after a session check | dash (write), portfolio (read) |
| `BACKUPS` | R2 | Encrypted nightly and monthly exports | GitHub Actions only (bucket-scoped token). Bucket lock rules stop deletion or overwriting while a copy is retained |
| Oracle bucket | Object Storage (S3-compatible API) | Second copy of encrypted backups, vault files and published media | GitHub Actions only: a create-only user for backups and a separate read-only user for restore drills. A 30-day retention rule stops early deletion |

Do **not** use Workers KV for sessions or counters (very low free daily write allowance).

## 5. Conventions for every table (sync-ready)

- `id` UUIDv7 (text), `created_at`, `updated_at` (ISO 8601 UTC), `version` (integer, incremented on every change), `deleted_at` (nullable; soft delete, purged after 30 days by the scheduler unless the item is in a retention hold).
- Writes use optimistic concurrency (`WHERE id = ? AND version = ?`); a conflict returns HTTP 409.
- Encrypted records store `ciphertext`, `iv`, `wrapped_dek`, `key_version`, `alg` (see 04_SECURITY_SPEC §4). Tags and other metadata of encrypted items live inside the ciphertext and are never written to the plaintext `tags` table.
- All timestamps are stored in UTC. The dashboard shows them in the owner's time zone (a setting that defaults to the browser's), and recurring tasks are calculated in that time zone, including daylight-saving changes.

## 6. Data model (minimum; the agent may add fields with an ADR)

**CORE_DB**

| Table | Key fields |
|---|---|
| `ideas` | title, body_md, stage, priority, tags |
| `journal_entries` | ciphertext fields (title and body), entry_date, mood (encrypted), tags (encrypted) |
| `tasks` | title, notes, status, priority, due_at, recurrence_rule, project_id, goal_id |
| `goals` | title, description, target_metric, current_value, target_date |
| `goal_milestones` | goal_id, title, done_at |
| `projects` | title, summary, status, links_json, notes_md, published_showcase_id |
| `vault_items` | encrypted name and metadata (including file type and tags), size_bytes, chunk_count, folder_id |
| `vault_folders` | encrypted name, parent_id |
| `tags`, `links` | Generic tagging and item-to-item links (from_type, from_id, to_type, to_id) |
| `owner_passkeys` | credential_id, public_key, sign_count, transports, backup_eligible, backup_state, nickname, last_used_at |
| `owner_sessions` | session_hash, created_at, last_seen_at, expires_at, country, user_agent_summary, revoked_at |
| `recovery_codes` | code_hash, used_at |
| `key_material` | kind (`passphrase`, `recovery`, `passkey_prf`), wrapped_account_key, kdf_params, salt, key_version |
| `audit_log` | seq, at, actor, action, target, detail_json (no secrets), prev_hash, row_hash |
| `backup_runs`, `restore_drills`, `health_checks`, `error_log`, `settings`, `secret_rotation` | Operations records |

**ACCESS_DB**

| Table | Key fields |
|---|---|
| `invites` | invitee_name, invitee_email, organisation, preset_journey, lifetime_days (default 28), created_at, ends_at, status (`active`, `revoked`, `ended`), max_devices (3), notes |
| `invite_links` | invite_id, generation, token_hmac (empty until the owner reveals the link), valid_from, valid_until, ready_at, revealed_at, sent_at (owner ticks "sent") |
| `visitor_devices` | invite_id, device_hash, first_seen_at, last_seen_at, country, removed_at |
| `visitor_sessions` | session_hash, invite_id, device_id, link_generation, created_at, expires_at, revoked_at |
| `analytics_events` | invite_id, at, event (`redeemed`, `visit`, `section_viewed`), section, journey, mode; **no IP, no user agent** |
| `access_requests` | name, email, organisation, role, reason, preferred_journey, status, created_at, decided_at |
| `contact_messages` | invite_id, name, email, message, created_at, read_at |
| `rate_limits` | key_hash, window_start, count |

**PUBLISHED_DB**: `sections`, `experience_items`, `showcases`, `showcase_media`, `cv` (pdf object key, updated_at), `site_settings` (tagline, contact options).

## 7. API (dash Worker, `/api/*`, JSON only)

- Every route requires: a valid Cloudflare Access JWT **and** a valid owner session (except the passkey login routes, which require Access only).
- REST-style resources for each module (`/api/ideas`, `/api/journal`, `/api/tasks`, `/api/goals`, `/api/projects`, `/api/vault/items`, `/api/vault/upload/*`, `/api/portfolio/*`, `/api/invites/*`, `/api/requests/*`, `/api/security/*`, `/api/ops/*`, `/api/export`).
- Access **service-token** identities (GitHub Actions; see 04 §3) are accepted only on `POST /api/ops/backup-runs`, `POST /api/ops/restore-drills` and `GET /api/health`. They can create ops records and read health status, nothing else. `GET /api/health` records the time of each external check, so a stopped uptime workflow is noticed.
- Portfolio Worker routes: `GET /i` (static page; the token stays in the URL fragment), `POST /api/i/lookup` (first name and preset journey; no state change), `POST /api/i/redeem`, `POST /api/v/section-view`, `POST /api/v/contact`, `POST /api/request-access`, gated `GET /media/:key` and `GET /cv.pdf`.

## 8. Publish flow

The owner edits content in the dashboard → **Preview** (rendered with the portfolio components against a draft) → **Publish**: the dash Worker validates the fields, copies the media to `PUBLIC_MEDIA` first, then writes the rows to `PUBLISHED_DB` in one D1 batch (D1 and R2 can't share a transaction, so a failure must never publish rows that point at missing media; orphaned media is cleaned up), then writes an audit entry. **Unpublish** removes them. Images are resized and re-encoded in the browser before upload (WebP or AVIF, EXIF stripped); the server checks file signature, type and size. Vault files are never decrypted on the server: to publish one, the browser decrypts it and uploads a separate public copy.

## 9. Invite lifecycle

1. Create invite (step-up) → generation 1: `valid_from` = now, `valid_until` = the earlier of now + 7 days and `ends_at`. Its token is minted at once and the full link is shown once, with copy and share buttons.
2. Scheduler (hourly): for each active invite whose current generation ends within 24 h and whose `ends_at` is later than that end, create the next generation with `ready_at` = now, `valid_from` = now (it works as soon as it is sent) and `valid_until` = the earlier of the previous `valid_until` + 7 days and `ends_at`. No token exists yet; the generation appears in "Links to send".
3. Reveal: when the owner opens or copies it, the dash Worker mints the token (32 random bytes), stores only its HMAC and shows the full link once. **Re-issue** replaces a lost link, and the previous token stops working at once. Raw tokens are never stored or logged.
4. Link expiry: at `valid_until` the generation is invalid and the visitor sessions bound to it end. A registered device that redeems the next generation keeps its slot.
5. `ends_at` reached → status `ended`; no new links.
6. Revoke → status `revoked`; all links and sessions invalid immediately.

## 10. Scheduler (one hourly cron trigger per environment)

The free plan allows very few cron triggers per account, so one dispatcher runs every hour and decides what is due:

| Task | Frequency |
|---|---|
| Invite rotation and expiry | Hourly |
| Expired session and rate-limit window clean-up | Hourly |
| Health self-check (databases, error rate) | Hourly |
| Retention purges: analytics > 6 months; declined access requests > 90 days; contact messages > 12 months; ended or revoked invites (with their links, devices and sessions) > 6 months after ending; soft-deleted items > 30 days (all configurable in Settings) | Daily |
| Backup freshness check (alert if none in 36 h) | Daily |
| Restore-drill freshness check (alert if none in 35 days) | Daily |
| External uptime-check freshness (alert if none in 24 h, e.g. because GitHub switched the workflow off) | Daily |
| Secret rotation reminders (90 days) | Daily |
| Free-tier usage check (row counts, and stored-file sizes recorded in the databases, vs limits; alert at 70 %) | Daily |

The free plan's 10 ms CPU limit applies to cron runs too: each run handles a bounded batch and carries the rest over to the next hour.

## 11. Free-tier budget (checked Nov–Dec 2026; re-verify)

| Service | Free allowance (as researched) | Our design choice |
|---|---|---|
| Workers requests | 100,000 per day per account | Static assets don't count; keep APIs lean |
| Workers CPU | 10 ms per request and per cron run (occasional short overruns are tolerated) | Heavy work runs in the browser (encryption, export assembly, audit-chain checks, image processing); prerender **public** pages only, never gated ones; 3D islands are browser-only; measure CPU in tests; paid plan only with the owner's approval |
| Subrequests | 50 per request | Batch work |
| Cron triggers | 5 per account | 2 used (one per environment) |
| D1 | 10 databases; 500 MB per database; 5 GB per account; 5 M rows read and 100 k rows written per day; 50 queries per Worker invocation; 7-day Time Travel | 6 databases used; use `batch()`; index filtered columns |
| R2 | 10 GB-month; 1 M Class A, 10 M Class B operations per month; no egress fees. **Needs a payment method on file, and usage above the allowance is billed**; Infrequent Access storage has no free allowance | Lifecycle rules on backups; Standard storage class only; the app refuses vault uploads that would take total R2 storage past 8 GB (alert at 70 %) |
| Workers KV | 1,000 writes per day | Not used for sessions or counters |
| Workers Logs | 200,000 events per day | Structured, sampled logs |
| Zero Trust | Free for under 50 users (service tokens use no seat); payment details needed at sign-up but never charged; logs kept 24 h | App keeps its own audit log |
| WAF and rate limiting | 5 custom rules; 1 rate-limiting rule | Rate-limit rule on `/api/i/*`, `/api/request-access`, `/api/v/contact`; app-level limits in `ACCESS_DB` |
| Email Sending (Workers Free) | Free, to verified destination addresses only | Alerts to the owner only; invites are sent manually |
| Request body | 100 MB per request on the Free plan | Vault uploads are chunked |
| Oracle Object Storage | 20 GB on an Always-Free-only account; 50,000 API requests per month | Nightly backups with retention |
| GitHub Actions | Standard runners free for public repositories; scheduled workflows are switched off after 60 days without repository activity | All automation runs there; in-app freshness alerts catch a switched-off schedule |

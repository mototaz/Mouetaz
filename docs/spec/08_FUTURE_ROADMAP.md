# 08 — Future Roadmap (design now, build later)

Each item becomes its own milestone with a plan and the owner's approval. The current data model is already sync-ready (UUIDv7 ids, `version`, `updated_at`, soft deletes).

## F1. Offline dashboard with sync

**Goal:** an installable dashboard that works offline and syncs when back online.

- **Client:** a service worker caches the app shell; data lives in IndexedDB, **encrypted at rest with the account key** (unlocked by passphrase or passkey PRF); an operations queue records changes made offline.
- **Sync protocol:** `GET /api/sync?since=<cursor>` returns changed records (including tombstones) since a server sequence number; `POST /api/sync` pushes queued operations with each record's expected `version`.
- **Conflicts:** last-writer-wins per field for simple records (tasks, ideas); for journal entries and notes, keep both versions as a "conflict copy" for the owner to merge. Deletes win over edits after 30 days.
- **Security:** offline data protected by the same end-to-end keys; local data wiped after N failed unlocks and on "Sign out everywhere"; device registration listed in Security.
- **Where it runs:** first try Cloudflare Workers (D1 sequence numbers). If long-lived connections or heavier processing are needed, run a small sync service on an Oracle Always Free Ampere VM behind **Cloudflare Tunnel** (no open ports), protected by Access, with automatic OS updates and hardening. Note Oracle's idle-instance reclamation rule for Always Free VMs and plan for it.

## F2. Automatic invite emails

Send weekly links automatically through a transactional email provider's free tier (e.g. Resend: 100 emails/day, 3,000/month at the time of research), with SPF, DKIM and DMARC. The owner keeps an "approve before sending" toggle. Keep manual sharing as a fallback.

## F3. 3D idea map

An optional dashboard view showing ideas, projects and tasks as a 3D graph (force layout, React Three Fiber), with a 2D accessible list alternative.

## F4. CAD models

Replace procedural sub-assemblies with the owner's CAD exports using the pipeline in `docs/CAD_PIPELINE.md`; keep the procedural versions as low-power fallbacks.

## F5. Optional upgrades (only with the owner's approval)

| Trigger | Option |
|---|---|
| Worker CPU or request limits are hit repeatedly | Cloudflare Workers Paid (about $5/month) from the reserve |
| Need longer Access or log retention | Keep the app's own audit log; consider paid tiers only if required |
| Want CV watermarking per invitee | Generate a personalised PDF footer at download (check CPU cost first) |
| Vault outgrows R2's free 10 GB | Pay for extra R2 storage (about $0.0185 per GB-month from 2027) or archive old files elsewhere |

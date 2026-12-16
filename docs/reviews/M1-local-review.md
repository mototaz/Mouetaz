# M1 local implementation review

**Status:** Incremental implementation; staging is not approved or ready.

## Delivered in this increment

- Cloudflare Access JWT verification checks RS256 signatures against fetched JWKS, issuer, audience, expiration, not-before, subject and optional owner identity. Unknown key IDs trigger a JWKS refresh, and signing keys are cached in the verifier instance.
- Opaque 256-bit session token generation, SHA-256 session-token hashing, HMAC-SHA-256 recovery-code hashing, 15-minute idle and 8-hour absolute expiry calculations, and secure `__Host-` cookie formatting.
- Service-token client identity allowlisting for exactly `GET /api/health`, `POST /api/ops/backup-runs` and `POST /api/ops/restore-drills`.
- Local D1 migration for passkeys, sessions, one-time challenge hashes, recovery codes, failed-auth tracking, rate-limit counters and append-only audit rows. `pnpm dev` applies it to the local D1 database before starting Workers.
- Canonical audit-chain hashing and verification helpers, nonce-based security headers, and a same-origin/JSON CSRF check helper.
- HMAC-rotated rate-limit subject keys, an atomic D1 window counter, and fail-closed Turnstile Siteverify validation with hostname/action checks.
- Unit tests cover JWT acceptance and rejection, session lifetime and cookie properties, recovery-code normalization, service-token route restrictions, audit-chain tampering, CSRF checks, security headers, rate limits and Turnstile results.

## Verification

- TypeScript typecheck passed on Node.js 24.22.2.
- Full unit test suite passed: 8 files, 23 tests.
- The D1 migration applied successfully to an isolated Wrangler local database.
- ESLint passed for the repository.
- Prettier check passed for the repository.
- All three Workers passed Wrangler `deploy --dry-run` builds; these did not deploy anything.

## Review limits and follow-up

- Session and audit tables exist, but no session persistence, passkey ceremonies, rate-limit enforcement, audit append route, or email integration are implemented in this increment. CSRF, rate limits and Turnstile are not yet wired into state-changing routes.
- These primitives are not a complete login system. The protected Worker fails closed with HTTP 503 until Cloudflare Access settings are configured; no local test-key bypass has been added.
- The Access verifier and token route policy need security review before any remotely reachable deployment.
- No OpenTofu apply, deployment, DNS change, Cloudflare resource creation, R2 use or billing change has occurred. Staging remains blocked by the separate preflight and unresolved no-cost state design.

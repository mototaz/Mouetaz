# M1 local implementation review

**Status:** Local M1 implementation is complete for this stage; the portfolio holding Worker is deployed, but protected dashboard staging is not approved or ready.

## Acceptance summary

| Local criterion | Evidence | Status |
| --- | --- | --- |
| Access verifier and local-only test-key boundary | JWT tests, remote-host rejection test, ADR 0002 | Pass |
| Sessions, recovery and step-up lifetime | D1 operations tests and migration 0002 | Pass |
| Passkey persistence and verification | WebAuthn crypto, ceremony and D1 tests | Pass |
| CSRF, rate limits and security headers | Request-protection, rate-limit and security tests | Pass |
| Audit hash chain and local append ordering | Audit-chain and serialized append tests | Pass |
| Offline staging safeguards | `infra/staging` scaffold and preflight | Pass |
| Remote protected staging | Access intentionally deferred | Deferred |

## Delivered in this increment

- Cloudflare Access JWT verification checks RS256 signatures against fetched JWKS, issuer, audience, expiration, not-before, subject and optional owner identity. Unknown key IDs trigger a JWKS refresh, and signing keys are cached in the verifier instance.
- Opaque 256-bit session token generation, SHA-256 session-token hashing, HMAC-SHA-256 recovery-code hashing, 15-minute idle and 8-hour absolute expiry calculations, and secure `__Host-` cookie formatting.
- Service-token client identity allowlisting for exactly `GET /api/health`, `POST /api/ops/backup-runs` and `POST /api/ops/restore-drills`.
- Local D1 migration for passkeys, sessions, one-time challenge hashes, recovery codes, failed-auth tracking, rate-limit counters and append-only audit rows. `pnpm dev` applies it to the local D1 database before starting Workers.
- D1-backed session creation and idle refresh store only SHA-256 token hashes, enforce the absolute expiry cap, consume challenges once, and consume recovery codes by HMAC hash.
- D1-backed passkey credential persistence stores public-key metadata only, and sign counters advance monotonically. Step-up state is bound to a live session and expires after five minutes.
- Local challenge, passkey registration/authentication, session bootstrap and logout routes are wired through the Worker.
- Owner-only alert delivery has a fail-closed sender contract and recipient isolation tests.
- An offline-only OpenTofu scaffold validates the no-R2/no-apply staging boundary.
- Canonical audit-chain hashing and verification helpers, nonce-based security headers, and a same-origin/JSON CSRF check helper.
- HMAC-rotated rate-limit subject keys, an atomic D1 window counter, and fail-closed Turnstile Siteverify validation with hostname/action checks.
- Unit tests cover JWT acceptance and rejection, session lifetime and cookie properties, recovery-code normalization, service-token route restrictions, audit-chain tampering, CSRF checks, security headers, rate limits and Turnstile results.

## Verification

- TypeScript typecheck passed on Node.js 24.22.2.
- Full unit test suite passed: 9 files, 26 tests.
- The D1 migration applied successfully to an isolated Wrangler local database.
- ESLint passed for the repository.
- Prettier check passed for the repository.
- All three Workers passed Wrangler `deploy --dry-run` builds; these did not deploy anything.

## Review limits and follow-up

- Audit append serialization, a concrete Cloudflare Email Service binding and the final M1 review remain. CSRF and rate-limit enforcement are wired for owner mutations; Turnstile remains a validated primitive awaiting a public form route. Remote activation remains intentionally deferred under ADR 0002.
- These primitives are not a complete login system. The protected Worker fails closed with HTTP 503 until Cloudflare Access settings are configured; no local test-key bypass has been added.
- The Access verifier and token route policy need security review before any remotely reachable deployment.
- No OpenTofu apply, DNS change, R2 use or billing change has occurred. The existing portfolio holding Worker was uploaded without bindings or routes. Dashboard staging remains blocked by Access not being enabled and the unresolved no-cost state design.


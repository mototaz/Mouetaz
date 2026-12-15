# M1 local implementation review

**Status:** Incremental implementation; staging is not approved or ready.

## Delivered in this increment

- Cloudflare Access JWT verification checks RS256 signatures against fetched JWKS, issuer, audience, expiration, not-before, subject and optional owner identity. Unknown key IDs trigger a JWKS refresh, and signing keys are cached in the verifier instance.
- Opaque 256-bit session token generation, SHA-256 session-token hashing, HMAC-SHA-256 recovery-code hashing, 15-minute idle and 8-hour absolute expiry calculations, and secure `__Host-` cookie formatting.
- Service-token client identity allowlisting for exactly `GET /api/health`, `POST /api/ops/backup-runs` and `POST /api/ops/restore-drills`.
- Unit tests cover JWT acceptance and rejection, session lifetime and cookie properties, recovery-code normalization, and service-token route restrictions.

## Verification

- TypeScript typecheck passed on Node.js 24.22.2.
- Focused unit tests passed: 3 files, 14 tests.
- ESLint passed for the changed TypeScript files.
- Prettier check passed for the changed source, tests and documentation.

## Review limits and follow-up

- No persistent session store, passkey ceremonies, CSRF checks, rate limits, audit chain, Turnstile or email integration are implemented in this increment.
- These primitives are not a complete login system. The protected Worker fails closed with HTTP 503 until Cloudflare Access settings are configured; no local test-key bypass has been added.
- The Access verifier and token route policy need security review before any remotely reachable deployment.
- No OpenTofu apply, deployment, DNS change, Cloudflare resource creation, R2 use or billing change has occurred. Staging remains blocked by the separate preflight and unresolved no-cost state design.


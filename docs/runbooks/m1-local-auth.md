# M1 local authentication runbook

This runbook verifies the local dashboard authentication path without Cloudflare Access, DNS, R2 or
remote secrets. It uses only synthetic test data and the Wrangler local D1 emulator.

## Start

From the WSL2 checkout:

```sh
pnpm db:migrate:local
pnpm dev
```

The dashboard stays unavailable until local test authentication is explicitly configured. Do not set
that flag in a remotely deployed Worker.

## Authentication flow

1. A local test JWT is presented on `localhost` only.
2. `POST /api/auth/challenge` issues a short-lived, hashed challenge for registration or login.
3. The browser performs the WebAuthn ceremony.
4. The Worker validates the challenge, origin, RP ID, user-verification flag and signature counter.
5. D1 stores only the credential public key and metadata.
6. A successful ceremony creates a hashed owner session and sets the secure `__Host-mz_s` cookie.
7. Later owner requests require that live session. `POST /api/auth/logout` revokes it.

## Expected failures

- Remote hostnames cannot use local test authentication.
- Missing, expired or reused challenges fail.
- Wrong origins, RP IDs, signatures or counters fail.
- State-changing requests without the expected origin and JSON content type fail.
- Missing rate-limit configuration fails closed.
- Service tokens cannot call owner routes.

## Boundary

Cloudflare Access remains deferred under [ADR 0002](../adr/0002-defer-cloudflare-access.md). Do not
deploy the dashboard or put private data in the public portfolio Worker until the owner revisits that
decision and approves a protected staging design.


# Project progress

- **Current milestone:** M1 — Infrastructure and login (local implementation; draft PR #4).
- **Done:** M0 was merged. The local M1 increment adds Access JWT verification, service-token route policy, hashed owner sessions and challenges, recovery-code consumption, D1 migrations, passkey persistence, WebAuthn verification, session-bound step-up state, challenge/session/logout/passkey routes, security headers, CSRF and rate-limit enforcement, Turnstile validation, owner-only alert contracts, tests, a local runbook and fail-closed staging safeguards. The portfolio holding Worker is deployed without DNS changes or paid resources.
- **In progress:** Concrete audit append serialization, a Cloudflare Email Service binding, and final M1 review evidence remain. The local authentication path is implemented; remote dashboard activation remains deferred.
- **Next step:** Complete the remaining local M1 security and route work, run the full checks, then update the M1 review and explainer before any staging activation.
- **Blockers:** Cloudflare Access is intentionally deferred under ADR 0002 because the owner cannot yet accept billing uncertainty. The dashboard must remain disabled for remote use; no secrets are requested in chat. WSL2 remains unavailable to this session.
- **Decisions:** Do not copy the source README because it contains the owner's private email. See `docs/adr/0001-toolchain-and-local-runtime.md` for the pinned toolchain and environment limitation.


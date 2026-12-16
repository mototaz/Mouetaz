# M1 — Staging and dashboard login

## In one minute

M1 builds the first dashboard sign-in and prepares a protected test environment. Cloudflare Access checks who is reaching the dashboard; the app then requires a passkey and keeps a short-lived session. The first stage is local code and tests. The existing portfolio holding Worker may be uploaded without bindings, but the protected dashboard is not activated.

## Why this comes next

The dashboard will hold private notes and files later. Authentication and access rules must work before those features exist. We will test with made-up data and reject requests that lack a valid login at either security layer.

## What the plan covers

- Verify Cloudflare Access tokens on every request to the dashboard.
- Add passkey sign-in, short-lived sessions, recovery codes and extra confirmation for sensitive changes.
- Store audit events in a tamper-evident chain and add browser and API protections.
- Prepare staging-only configuration and test it locally with Cloudflare's local emulators.

Production remains off. The local stage uses no cloud account, secrets or real personal data. A later staging activation requires a separate review of its proposed DNS records and infrastructure plan.

## Cost boundary

The plan keeps Workers, D1, Access and Turnstile on free plans and lets those services stop at their free limits. It does not upgrade a plan. Live R2 storage is excluded because usage above R2's allowance is billed and the account's billing controls could not be checked. Local R2 emulation is enough for M1 tests. We will not apply infrastructure until a no-cost OpenTofu state design is approved.

Workers Free currently caps requests at 100,000 per day and CPU at 10 milliseconds per invocation; D1 Free stops queries when its daily limits are reached. [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) and [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) describe these limits. [R2 pricing](https://developers.cloudflare.com/r2/pricing/) describes its billable overage. Turnstile's personal and development plan is free ([Turnstile plans](https://developers.cloudflare.com/turnstile/plans/)).

## Your part

First review and merge M0 PR #1 and complete the WSL2 walkthrough. Later, before a staging setup, you will secure Cloudflare with MFA, set up the free Access organization and GitHub sign-in, create the service tokens, and enter secrets directly into their intended owner-controlled settings. The exact steps are in [the owner setup guide](../spec/07_OWNER_SETUP_GUIDE.md). Never send token secrets or private keys in chat.

## Current progress

M0 is merged, and the owner reports completing its WSL2 development walkthrough. M1 local implementation is underway. The current increment adds Cloudflare Access JWT verification, session and recovery-code primitives, service-token route restrictions, the initial local D1 schema, audit-chain helpers, CSRF checks, security headers, rate-limit and Turnstile primitives, and a fail-closed staging preflight. The portfolio holding Worker is deployed without routes or bindings. The complete dashboard login and protected staging setup remain blocked until Access is enabled and the state and billing preflight is approved.

No DNS records, email messages, billing changes, OpenTofu apply or live R2 resources have been created. Live R2 remains excluded.


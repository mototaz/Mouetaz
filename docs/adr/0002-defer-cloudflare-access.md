# ADR 0002: Defer Cloudflare Access until billing is acceptable

## Status

Accepted by the owner for the current local M1 stage.

## Decision

Do not enable or configure Cloudflare Zero Trust/Access during the current stage. Continue M1
authentication work locally using explicitly marked test-key configuration and passkey/session logic.
Keep the dashboard fail-closed for any remotely served request unless a later owner-approved Access
configuration is present.

## Why

The owner cannot currently accept uncertainty about Zero Trust billing. Enabling Access may request
payment details or change account subscription state, so the agent must not activate it or deploy a
remotely reachable dashboard without a later cost review.

## Security consequences

This does not remove Access from the production design. It postpones the outer identity layer. Local
test keys must be accepted only when an explicit local-development flag is active, and staging or
production configuration must reject them. No private dashboard data may be placed in the deployed
portfolio Worker.

## Revisit condition

Revisit before protected staging or production deployment, after the owner confirms the current Free
plan terms and acceptable billing safeguards in Cloudflare's own confirmation screen.


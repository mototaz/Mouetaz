# M2 plan — Dashboard core

**Status:** Approved to begin after local M1 completion. Remote dashboard activation remains disabled.

## Scope

Build the local Command Centre core for ideas, tasks, goals, projects, encrypted journal data,
search, quick capture and export/import. Use fictional sample data only. Journal and vault plaintext
must never leave the browser.

## First slice

1. Add local D1 migrations for ideas, tasks, goals, milestones and projects.
2. Add strict request/response schemas and CRUD service functions.
3. Add route tests, export/import round-trip tests and browser encryption tests.

## Security and cost boundary

All work is local-only. No Cloudflare Access activation, DNS change, R2 bucket, deployment or billing
change is allowed. Journal fields remain ciphertext at the database boundary.

## Owner actions

None for this local slice. The owner will choose the dashboard passphrase and print a recovery kit only
after the encryption setup is complete and reviewed.

## Open questions

1. Which browser-supported encryption format and KDF parameters should be committed in the M2 ADR?
2. Which sample records should be used for the first dashboard screenshots without exposing personal data?


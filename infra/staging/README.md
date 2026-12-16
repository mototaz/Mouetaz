# Offline staging scaffold

This module records M1's staging invariants without configuring a provider, backend, DNS, Access
application, D1 database, Worker route or R2 bucket. It is safe to format and validate offline.

The defaults intentionally keep Access disabled, live R2 disabled and apply disabled. A later
milestone must replace this scaffold with an owner-reviewed state design before any resources are
declared or applied.


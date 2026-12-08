# Shared Google token refresh concurrency fix

Status: isolated proposal only; not deployed.

## Confirmed live defect

The deployed `jarvis-calendar v2` and `jarvis-gmail-sync v4` functions both read and replace access-token references in the same `private.gmail_integrations` row.

Both handlers currently read the refresh token and call Google's token endpoint before taking a database row lock. They only open a transaction after the provider response to create a Vault secret, delete the previous access-token secret, and update the row. Concurrent Calendar and Gmail Sync requests can therefore race while replacing the same access-token reference; concurrent refreshes can also use stale token state.

## Combined candidate

This branch combines the earlier sanitized Calendar diagnostics and Gmail Sync membership guard with one shared-row locking strategy:

### Calendar

- Rechecks the current integration row inside a transaction using `FOR UPDATE`.
- Rechecks access-token expiry after acquiring the lock; if Gmail Sync or another Calendar request has already refreshed it, the existing token is reused.
- Otherwise reads the refresh token and calls Google while holding the row lock.
- Creates the replacement Vault secret and updates the integration row in the same transaction.
- Marks the integration `needs_reauth` only for a missing refresh token or Google's `invalid_grant`; transient provider errors return a retryable 502.
- Retains the sanitized structured provider diagnostics from the Calendar proposal.

### Gmail Sync

- Keeps the membership lock before persistence and adds the same membership-first, integration-row-second lock order to the refresh transaction.
- Rechecks token expiry after locking the `private.gmail_integrations` row.
- Reuses a token another request has already refreshed rather than making a second provider call.
- Replaces the Vault access-token secret and integration reference atomically.
- Makes the later Gmail 401 status update conditional on the exact access-token secret ID used, so a stale 401 response cannot mark a newer rotated token as revoked.

Both functions serialize refresh on the same Google integration row. Calendar does not acquire a workspace-membership lock; it only locks the integration row. Gmail Sync acquires membership first, then the integration row, matching the existing Gmail OAuth callback/persistence lock ordering. Calendar never waits for a membership row, so this ordering does not introduce a reverse lock dependency.

## Validation

- The branch includes the existing Calendar diagnostic sanitizer tests and Gmail Sync membership-guard tests.
- A new source-level test suite covers row-lock ordering, post-lock token rechecks, shared integration-row serialization, error classification, Vault write ordering, optional refresh-token rotation, and stale Gmail 401 handling.
- GitHub Actions run `48129610010` passed: all 23 Node and PostgreSQL lock-simulation tests passed, and Deno 2.9.8 successfully typechecked both changed Edge Functions. The PostgreSQL tests verify that Calendar and Gmail Sync serialize on one integration row and that membership revocation waits for an in-flight Gmail refresh lock.
- An earlier Deno run caught an implicit-`any` parameter in the sanitizer; the parameter was typed as `unknown`, and the rerun passed.
- The PostgreSQL tests use isolated mock tables, not the live Supabase schema or Vault. Authenticated Google API end-to-end testing and a full disposable Supabase integration test remain unverified.
- No Google token refresh, Gmail API request, Calendar API request, Vault write, database mutation, or deployment was performed while preparing this proposal.

## Limitations and deployment constraints

- The provider request is made while the integration row is locked, with a 15-second timeout. This serializes concurrent refreshes but holds a database transaction during the external request.
- A network failure after Google has processed a refresh but before the response reaches the function is a distributed-transaction uncertainty; the database transaction rolls back, but the provider may already have processed the token. This proposal cannot make Google and PostgreSQL one atomic transaction.
- The Calendar handler still uses its existing user-level integration lookup; it does not add multi-workspace calendar selection.
- The proposal must be reviewed and tested as a pair of Edge Function changes. Production remains `jarvis-calendar v2` and `jarvis-gmail-sync v4`.

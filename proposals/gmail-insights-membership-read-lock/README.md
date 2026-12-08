# Gmail insights membership read-lock proposal

Status: isolated proposal only; not deployed.

## Finding
Live `jarvis-gmail-insights v2` checked workspace membership with a standalone SELECT, then performed separate reads of the connected Gmail integration and private analysis data. A concurrent membership revocation could commit after the check but before the analysis reads completed.

## Candidate change
- Wrap membership, connected integration, statistics, categories, and message-analysis reads in one PostgreSQL transaction.
- Lock the caller's membership row with `FOR SHARE` for the duration of the read transaction.
- Lock the selected connected Gmail integration row with `FOR SHARE`.
- Return 403 for revoked membership and 409 when Gmail is disconnected.
- Keep the endpoint GET-only and read-only; no Gmail messages, OAuth credentials, or analysis rows are changed.

The membership lock serializes the read transaction against membership revocation. A revocation committed before the lock is acquired causes access denial; a concurrent revocation waits until the read transaction ends.

## Validation
Source-level Node tests check transaction and lock placement. Deno typecheck, PostgreSQL integration tests, and concurrent revocation tests remain required before deployment.

No production function, database row, Gmail data, provider API, or deployment was changed or invoked by this proposal.

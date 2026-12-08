# Gmail candidates membership-lock proposal

Status: isolated proposal only; not deployed.

## Finding
The live `jarvis-gmail-candidates v9` checked workspace membership and the owner/admin role before starting write transactions. The sync action inserted candidates outside a transaction that held a membership lock; promote and review actions locked candidate rows but did not revalidate the caller's current owner/admin membership inside those transactions. A concurrent membership revocation or role demotion could therefore race the earlier authorization check.

## Candidate change
- Adds a transaction-scoped `FOR SHARE` lock on the caller's workspace membership.
- Applies that lock to sync, promote, and review operations.
- Sync holds the membership lock and connected Gmail integration row lock while reading stored analysis and inserting/upserting candidates.
- Promote rechecks owner/admin inside its transaction before project validation and candidate/task/customer writes.
- Review rechecks owner/admin inside its transaction before changing candidate status.
- Returns 403 when membership was revoked or the caller was demoted.
- Preserves explicit confirmation for promotion, approved-candidate requirement, idempotent row locking, action logs, and separate approval for external-action tasks.

## Validation
Source-level Node tests check lock placement and preserved approval gates. These are structural checks only; they do not prove PostgreSQL syntax/type correctness or concurrency behavior.

Still required before deployment:
- Deno typecheck.
- Run the SQL paths against a disposable database with matching schema.
- Concurrency integration tests racing membership revocation/demotion against sync, promote, and review.
- Review the full diff and deploy the Edge Function only after explicit owner approval.

No production function, database row, OAuth credential, Gmail message, AI provider, or deployment was changed or invoked by this proposal.

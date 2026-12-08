# Gmail sync membership guard (proposal only)

## Finding

The live `jarvis-gmail-sync v4` verifies workspace membership at the beginning of a sync. It then obtains Google messages and only later starts a database transaction to persist them. Before this proposal, the transaction did not recheck membership. If workspace membership was revoked between the initial check and persistence, the already-fetched messages could still be written to the workspace integration.

## Candidate change

The isolated candidate repeats the membership check inside the same transaction that writes message rows and updates the integration sync timestamp. It obtains a `FOR SHARE` row lock and aborts the transaction if membership is absent. This means a revocation completed before the persistence transaction prevents the writes; a concurrent revocation waits until the transaction finishes. The function returns HTTP 403 for this case.

## Scope and safety

- Candidate branch: `proposal/gmail-sync-membership-guard`
- Production function remains `jarvis-gmail-sync v4`.
- No Gmail API calls, Supabase writes, mail reads, deployments, or production settings were performed.
- No email content, credentials, or personal data are included.
- Candidate is not deployed.

## Validation

Run `node --test tests/gmail-sync-membership-guard.test.mjs`.
Deno typecheck and authenticated Gmail sync E2E testing remain unverified.

# Workspace invitations membership-lock proposal

Status: isolated proposal only. The live `jarvis-workspace-invitations` function remains v3; this branch is not connected to Render or Supabase deployment.

## Finding

The live function checks owner/admin membership before several later mutations. Without holding a lock, a concurrent membership removal or role downgrade can commit after the authorization check but before the invitation/member mutation.

## Candidate change

- Adds `requireManagerTx`, which selects the caller's owner/admin membership row `FOR SHARE` inside the same transaction as the mutation.
- Uses that locked role for invitation creation, invitation revocation, role changes, and member removal.
- Locks the target member row `FOR UPDATE` before hierarchy checks in `set_role` and `remove_member`.
- Repeats the owner-only check for creating/assigning admin inside the transaction.
- Preserves advisory locks, invitation rate/capacity limits, token hashing, expiry rules, email confirmation, role allowlists, and protected-owner rules.
- Preserves HTTP error status codes when checks are moved inside transactions.

## Membership acceptance

The live accept path already locks the invitation row `FOR UPDATE`. Read-only catalog inspection confirmed a unique index on `(workspace_id,user_id)` for `business_workspace_members`, so concurrent duplicate membership inserts cannot both commit. This proposal does not change accept semantics.

## Validation

- Eight source-structure tests are included in `tests/workspace-invitations-membership-locks.test.mjs`.
- GitHub Actions run `48111695656` completed successfully; job `source-tests` passed, including `node --test tests/workspace-invitations-membership-locks.test.mjs`.
- GitHub Actions workflow: `.github/workflows/workspace-invitations-membership-locks.yml`.
- These are static source checks, not a PostgreSQL parser/typecheck, concurrency integration test, or authenticated end-to-end test.
- The source was adapted from the live v3 function read-only. No live function invocation with a mutating action was made.
- Before any deployment: compare full source against the live version again, run Deno typecheck, apply to a disposable database, test concurrent revocation/demotion against each mutation, and obtain explicit owner approval.

No production Edge Function, database, secrets, auth settings, queue, or business data were changed.

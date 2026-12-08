# User action membership locks — proposal only

## Scope

This isolated proposal hardens two existing authenticated database actions:

1. `private.enqueue_agent_job`: locks the caller's qualifying workspace membership with `FOR SHARE` and holds that lock until the agent run insert and PGMQ enqueue transaction commits.
2. `private.review_task_approval_internal`: locks the caller's owner/admin membership with `FOR SHARE` before changing an approval or its linked task.

The intent is to serialize these actions against concurrent membership revocation. If revocation commits first, the action sees no qualifying membership and is rejected. If the action obtains the row lock first, revocation waits until the action transaction completes.

## Preserved controls

- Authenticated identity is still taken from `auth.uid()`; caller-supplied user IDs are not accepted.
- Workspace role allowlists are unchanged.
- Project/workspace matching, agent allowlist, objective/idempotency validation, and queue behavior are retained.
- Approval expiry, pending-state, task/workspace matching, and task approval checks are retained.
- Approval review explicitly records `external_action_executed=false`; approving a task does not itself execute an external action.
- Existing wrappers and grants are not modified by this migration.

## Evidence and limits

- Live Supabase definitions were inspected read-only before preparing this migration.
- Five source-level Node regression tests passed in GitHub Actions run [48109471431](https://github.com/alexisnovak011-bot/Xxx/actions/runs/48109471431).
- The migration has not been applied to production or tested against a disposable PostgreSQL/Supabase database.
- No authenticated end-to-end request, task approval, agent enqueue, PGMQ send, or external provider call was executed.
- Review function lock ordering against all membership-management transactions before deployment.

## Deployment

Do not deploy this branch automatically. If approved later, deploy the migration as a reviewed database change and verify both actions with concurrent membership-revocation tests. Production Supabase and Render remain unchanged.

## Follow-up read-only verification

After preparing the proposal, the live database was inspected again:

- The current private enqueue and approval-review functions are both `SECURITY DEFINER`, use an empty search_path, and explicitly derive identity from `auth.uid()`.
- The current private functions and their public wrappers grant execution to `authenticated`; the private schema grants `USAGE` to `authenticated` (but not `anon`). This means their authorization checks remain important even though the schema is named private.
- The six relevant tables (`business_workspace_members`, `business_projects`, `agent_runs`, `action_approvals`, `tasks`, `action_logs`) all have RLS enabled.
- The proposal preserves the existing authenticated grants by using `CREATE OR REPLACE FUNCTION`; it does not widen grants or expose new RPC entry points.

These are read-only observations, not proof of every RLS policy or client-side call path. The proposal still requires a disposable-database migration test and concurrency tests before production approval.

## Project-wide security-definer and private-schema sweep

Read-only catalog review of all `SECURITY DEFINER` routines in `public` and `private` found 15 functions:

- No `SECURITY DEFINER` function is executable by `anon`.
- Only the two authenticated business actions already covered by this proposal are executable by `authenticated` inside `private`: `enqueue_agent_job` and `review_task_approval_internal`.
- Other privileged worker functions are restricted to `service_role` (or postgres-only trigger/provisioning functions).
- Eleven tables in `private` were checked: none grants table privileges to `anon` or `authenticated`; their table ACLs are restricted to postgres/service_role. Ten are flagged by the advisor as RLS-enabled without policies, which is consistent with the lack of direct client table grants and service-role access pattern. The warning is recorded, not blindly “fixed”.

Supabase Security Advisor currently reports:
- 10 `rls_enabled_no_policy` informational findings, all on private-schema service-managed tables.
- 1 warning: leaked-password protection is disabled.

No production settings, policies, grants, functions, data, or secrets were changed. Enabling leaked-password protection would change live Auth behavior and is left for a separately approved owner decision. The private tables' no-policy status should be revisited if client grants or access paths change.

## Live-definition parity review (2026-12-08)

Fetched the exact live definitions of both target routines and `public.has_workspace_role(uuid,text[])` and compared their behavior with the proposal:

- `private.enqueue_agent_job(uuid,uuid,text,text,text)`: signature and return shape match. Existing authentication, role allowlist, objective/idempotency validation, project/workspace check, idempotency lookup, insert, PGMQ send, and unique-violation recovery are retained. The only functional addition is replacing the non-locking membership EXISTS check with a qualifying membership-row `FOR SHARE` lock before any enqueue side effect.
- `private.review_task_approval_internal(uuid,text)`: signature and JSON response shape match. Existing authentication, decision validation, approval row lock, owner/admin check, already-reviewed behavior, expiry check, task-reference validation, task/approval updates, rollback-on-task-mismatch, and action log are retained. The owner/admin predicate in the proposal matches the live `has_workspace_role(workspace_id, ARRAY['owner','admin'])` definition; the proposal additionally holds that membership row `FOR SHARE` for the transaction.
- Both functions retain `SECURITY DEFINER` and an empty `search_path`. No grant statements or new entry points were added.

This is a manual semantic comparison of the live catalog definitions and proposal source, not a PostgreSQL parser/typecheck or concurrency integration test. The migration remains un-applied.

## Additional Edge Function finding: workspace invitations (live v3)

Read-only inspection of the deployed `jarvis-workspace-invitations v3` found a separate time-of-check/time-of-use gap:

- The function authenticates the caller and checks owner/admin membership in `requireManager()`.
- That role is read before the action-specific writes. The check is not held under a row lock through the mutation.
- `create`, `revoke`, `set_role`, and `remove_member` can therefore race with the caller's membership/role being revoked or downgraded after the check but before the write commits.
- `set_role` and `remove_member` also read the target's current role before a separate update/delete, so concurrent changes to the target role can race with the owner/admin hierarchy checks.
- The `accept` flow uses a transaction and locks the invitation row, but does not lock the target account's existing workspace membership predicate (a unique constraint may still protect duplicate insertion; this was not yet verified).

This is a candidate authorization-race finding, not evidence that an unauthorized request has succeeded. It requires a separate proposal: re-check and `FOR SHARE` lock the actor's owner/admin membership inside each write transaction; lock the target membership row `FOR UPDATE` before hierarchy checks; preserve invitation limits, advisory locks, token hashing, email-confirmation checks and all response behavior. For `accept`, verify the unique membership constraint and consider a transaction-safe duplicate guard.

No live Edge Function was changed or invoked with a mutating action.

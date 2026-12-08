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

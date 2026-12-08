# Agent worker membership finalization guard

Status: isolated proposal only; not deployed.

## Live finding

The live `jarvis-agent-worker v22` checks workspace membership before it calls Yandex AI. After the provider response, however, it can enqueue specialist runs and mark `agent_runs` completed through direct service-role REST updates without a fresh membership check.

The live SQL functions were inspected read-only:
- `jarvis_enqueue_agent_child_job` validates the internal worker token, parent workflow stage, limits and idempotency, but does not check that the parent user remains a workspace member.
- `jarvis_begin_agent_provider_call` has an at-most-once gate but did not check current workspace membership.
- The worker writes completed result data with a direct PostgREST PATCH, outside an authorization transaction.

If membership is revoked while a long AI call is in progress, the result may still be saved and child jobs may still be created.

## Candidate fix

The proposal adds a migration that:
1. Replaces `jarvis_begin_agent_provider_call` with a version that checks and locks current workspace membership before marking a provider call as started. If access was already revoked, it cancels the run and returns false.
2. Replaces the public child-enqueue wrapper with a SECURITY DEFINER transaction that validates the worker token, locks the parent run, checks and locks current membership with `FOR SHARE`, then calls the existing private enqueue function in the same transaction.
3. Adds `jarvis_complete_agent_run`, which locks the run and membership in one transaction. If membership has been revoked, it cancels the run without saving AI output. Otherwise it persists the result atomically.
4. Changes the worker to use the guarded completion RPC instead of a direct REST PATCH. Workflow metadata is set by the guarded RPCs.

The membership row lock means a concurrent revocation waits until the protected enqueue/completion transaction finishes; if revocation commits first, the operation is denied.

## Scope and safety

- Branch: `proposal/agent-worker-membership-finalize-guard`
- Production worker remains v22; production SQL functions are unchanged.
- No Yandex AI calls, queue processing, Supabase writes, or deployments were performed.
- No personal or business data was read from application tables.
- Migration and Edge Function changes are isolated in GitHub only.
- The migration must be reviewed as a unit with the Edge Function change; applying only one side is not the intended deployment.

## Validation

Source regression tests cover worker-token validation, membership row locks, cancellation on revoked access, restricted RPC grants, and replacement of the direct completion PATCH. CI and Deno/SQL integration checks must be confirmed before any deployment.


## Validation update (08.12.2026)

- The first GitHub Actions run executed the eight source tests; seven passed and one failed because the assertion expected a space after `if`, while the source intentionally uses compact formatting. This was a test assertion issue, not a production/runtime failure.
- The assertion was corrected to accept optional whitespace. The test file now contains eight regression tests.
- A fresh read-only source validation against the current branch passed 9/9 structural checks, including provider-call gating, transactional membership locks, result cancellation on revocation, service-role-only grants, guarded worker RPC usage, and removal of the direct completion PATCH.
- GitHub Actions run `48119188382` passed on the corrected source/test commit `822694df82d13ffcbb71e4f3751fe28b1fd18118`. The later changes were documentation-only; the worker source, migration, and regression tests were unchanged.
- A fresh read-only comparison with the live `private.enqueue_agent_child_job` confirmed the same advisory-lock → parent-row `FOR UPDATE` ordering used by the guarded wrapper. This checks lock-order consistency only; it is not a concurrency test.
- Deno typecheck, migration execution against a disposable database, SQL integration, and authenticated end-to-end testing remain unverified.
- Production remains untouched.

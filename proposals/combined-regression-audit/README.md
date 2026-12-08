# Combined proposal regression audit

Status: isolated integration branch only. This branch is not deployed and is not a production release candidate.

## Included reviewed changes

The branch combines the source changes from the existing proposal branches, using the corrected combined memory-embedding candidate and the shared Google-token refresh candidate. It includes:

- Agent audit context and orchestrator context fixes
- Agent worker membership/finalization guards
- Brain memory-delete regex correction
- Calendar sanitized diagnostics and shared Google token refresh locking
- Chat persistence hardening
- Gmail candidates, insights, intelligence, OAuth, and Sync membership guards
- Memory embedding save-result correction plus Bearer parser correction
- Plan Builder atomic save candidate
- Todoist token refresh locking
- User-action and workspace-invitation membership-lock migrations

Three SQL migrations are included for review only. They have not been applied.

## Combined validation

The workflow `.github/workflows/combined-regression-audit.yml` runs:

1. All 19 Node regression test files, including PostgreSQL-backed plan-draft atomicity/idempotency checks
2. PostgreSQL 16 simulations for concurrent Todoist and Google token refresh locking
3. Deno typechecking for all 16 changed Edge Functions

GitHub Actions run `48131568707` passed: **103 tests passed, 0 failed**, the isolated PostgreSQL simulations passed, and Deno typechecking passed for all 16 Edge Functions. The first combined Deno run exposed 55 type errors in four functions; the candidate branch corrected the helper types, a shadowed `URL` constructor, the worker's nested context-spec array, memory scope narrowing, and nullable plan-cost validation before the successful rerun.

This validates that the selected source changes and tests coexist in one branch. It does not prove that the SQL migrations compile against the live Supabase schema or that real OAuth/API workflows succeed.

## Known gaps that intentionally remain

- Plan Builder now carries a stable per-request key in session storage, persists it under a workspace/project-scoped unique index, returns an existing draft on retry, and forces status to `draft` in SQL. A PostgreSQL 16 isolated-database test now covers retry deduplication and rollback. It still needs execution against a disposable Supabase clone and authenticated browser testing before any rollout.
- Calendar's historical Google 502 root cause remains unknown. Sanitized diagnostics help identify it but do not establish the upstream cause.
- PostgreSQL tests use isolated schemas. The Plan Builder migration now has a PostgreSQL 16 integration test; the agent-worker and user-action membership migrations still need disposable-project schema execution, SQL integration tests, and concurrency validation against the actual Supabase schema.
- No authenticated browser/database end-to-end test has been run for chat persistence.
- No real Gmail, Google Calendar, Todoist, Yandex, Tavily, or other provider API calls were made.
- No live personal email, calendar event, task, or memory data was read or changed.

## Safety

No production Edge Function was updated, no migration was applied, no Vault secret was changed, and no Render deployment was triggered. The branch exists solely to expose integration/type/test failures before any discussion of production rollout.

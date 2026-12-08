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
- Provider-usage ledger RLS hardening (private schema; no client policies)
- Static Render/app/web/download ZIP asset parity and package metadata fixes
- Web-research authorization, quota reservation and evidence persistence protected by workspace-membership row locks; research query length capped to the database constraint

Four SQL migrations are included for review only. They have not been applied.

## Combined validation

The workflow `.github/workflows/combined-regression-audit.yml` runs:

1. All 21 Node regression test files
2. PostgreSQL 16 integration tests for plan-draft atomicity/idempotency, membership-lock migrations, provider-usage RLS, and concurrent Google/Todoist token refresh
3. Deno typechecking for all 18 changed Edge Functions

GitHub Actions run `48143978649` passed: **116 tests passed, 0 failed**, all isolated PostgreSQL integration tests passed, and Deno typechecking passed for all 18 Edge Functions. Earlier runs exposed test-fixture errors and a ZIP response typing error; those were corrected before this successful run. The candidate also corrected the helper types, a shadowed `URL` constructor, the worker's nested context-spec array, memory scope narrowing, nullable plan-cost validation, and the cached Gmail-token path that bypassed the membership lock, and the web-research time-of-check/time-of-use gap.

This validates that the selected source changes and tests coexist in one branch. It does not prove that the SQL migrations compile against the live Supabase schema or that real OAuth/API workflows succeed.

## Known gaps that intentionally remain

- Plan Builder now carries a stable per-request key in session storage, persists it under a workspace/project-scoped unique index, returns an existing draft on retry, and forces status to `draft` in SQL. A PostgreSQL 16 isolated-database test covers retry deduplication and rollback. It still needs authenticated browser testing and execution against a disposable Supabase clone before any rollout.
- Calendar's historical Google 502 root cause remains unknown. Sanitized diagnostics help identify it but do not establish the upstream cause.
- PostgreSQL tests use isolated schemas shaped from the live schema inventory. The agent-worker and user-action migrations now execute in PostgreSQL 16 integration tests, including role checks and `FOR SHARE` row-lock behavior under concurrent `FOR UPDATE NOWAIT` attempts. This is not a full disposable Supabase clone, so actual project policy/extension compatibility still requires a final isolated Supabase validation.
- No authenticated browser/database end-to-end test has been run for chat persistence.
- Web research authorization and evidence writes are covered by source-level regression tests and Deno typechecking; no live Tavily request was made.
- Supabase Auth leaked-password protection remains disabled; this is a dashboard-level security setting and was not changed during this code-only audit.
- Production `private.provider_usage_monthly` currently has RLS disabled. It has no `anon`/`authenticated` table privileges; the only discovered caller is `private.reserve_provider_credit`, a `SECURITY DEFINER` function owned by `postgres` and executable only by `service_role`. A proposal migration enables RLS without `FORCE` and without client policies; it is tested in PostgreSQL 16 but not applied.
- No real Gmail, Google Calendar, Todoist, Yandex, Tavily, or other provider API calls were made.
- No live personal email, calendar event, task, or memory data was read or changed.

## Safety

No production Edge Function was updated, no migration was applied, no Vault secret was changed, and no Render deployment was triggered. The branch exists solely to expose integration/type/test failures before any discussion of production rollout.

# Plan builder atomic-save proposal

Status: isolated proposal only; not deployed to Supabase.

## Finding
Live `jarvis-plan-builder v24` writes `business_plans` first and `action_logs` second using two independent PostgREST requests. If the second request fails, the Edge Function returns an error although the plan row may already exist. A retry can create another plan. The two inserts are not one database transaction.

## Proposed change
- Add `public.jarvis_create_business_plan_draft_atomic(jsonb,jsonb)`.
- The function is `SECURITY INVOKER`, uses an empty search_path, and relies on the existing RLS insert policies for both tables.
- It binds both payloads to `auth.uid()` and the same workspace.
- Plan insert and audit-log insert run in one PostgreSQL transaction. If either fails, both roll back.
- The database adds the committed plan UUID to the audit record.
- Edge Function calls the RPC once and returns the plan only after the transaction succeeds.
- No approval state or external-action behavior changes.

## Verified live schema before authoring
- `business_plans` and `action_logs` have the fields used by the RPC.
- Both tables have authenticated INSERT policies requiring `user_id = auth.uid()` and owner/admin/member workspace membership.
- Plan checks require valid plan type/status, object metrics, array draft_tasks, and valid date order.
- Composite project/workspace foreign key is retained by the existing table.

## Limitations
- Source-level Node tests do not replace PostgreSQL parsing, migration application in a disposable database, RLS integration tests, or authenticated end-to-end testing.
- This change makes the two writes atomic, but does not yet add request idempotency. If a client retries after a response is lost after commit, a duplicate plan can still be created. A separate idempotency-key design is required to close that case safely.
- Yandex AI calls were not made during this audit.
- Production function remains v24; migration has not been applied.

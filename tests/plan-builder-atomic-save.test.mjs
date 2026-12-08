import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync("supabase/migrations/20261208235000_plan_builder_atomic_save.sql", "utf8");
const source = readFileSync("supabase/functions/jarvis-plan-builder/index.ts", "utf8");

test("RPC is one SECURITY INVOKER transaction and not SECURITY DEFINER", () => {
  assert.match(migration, /security invoker/i);
  assert.doesNotMatch(migration, /security definer/i);
  assert.match(migration, /set search_path = ''/i);
});

test("plan insert and action log insert are inside the same PL/pgSQL function", () => {
  assert.match(migration, /insert into public\.business_plans[\s\S]*?returning \* into v_plan;[\s\S]*?insert into public\.action_logs/i);
  assert.match(migration, /returns jsonb[\s\S]*?begin[\s\S]*?end;\s*\$function\$/i);
});

test("caller identity and workspace are bound to auth.uid()", () => {
  assert.match(migration, /v_user_id is distinct from auth\.uid\(\)/i);
  assert.match(migration, /p_action_log->>'user_id'[\s\S]*?auth\.uid\(\)/i);
  assert.match(migration, /workspace_id'[\s\S]*?v_workspace_id/i);
});

test("existing RLS remains active through invoker execution and execute is authenticated-only", () => {
  assert.match(migration, /revoke all on function[\s\S]*?from public, anon/i);
  assert.match(migration, /grant execute on function[\s\S]*?to authenticated/i);
  assert.doesNotMatch(migration, /alter table|disable row level security|drop policy/i);
});

test("Edge Function makes a single RPC call for both records", () => {
  assert.match(source, /rest\("rpc\/jarvis_create_business_plan_draft_atomic"/);
  assert.doesNotMatch(source, /rest\("business_plans\?select=[\s\S]*?rest\("action_logs"/);
  assert.match(source, /saved\.plan/);
});

test("plan id is inserted into the audit record by the database transaction", () => {
  assert.match(migration, /jsonb_set\([\s\S]*?'\{plan_id\}'[\s\S]*?to_jsonb\(v_plan\.id\)/i);
});

test("approval state remains draft and no external action is executed", () => {
  assert.match(source, /status:"draft"/);
  assert.match(source, /requires_owner_approval:true/);
  assert.doesNotMatch(migration, /http|net\.|pg_net|send\(/i);
});

test("nullable plan cost is narrowed before Number.isFinite", () => {
  assert.match(source, /const safeCost = cost !== null && Number\.isFinite\(cost\) && cost >= 0 \? cost : null;/);
});

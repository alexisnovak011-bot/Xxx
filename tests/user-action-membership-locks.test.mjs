import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(new URL("../supabase/migrations/20261208230000_user_action_membership_locks.sql", import.meta.url), "utf8");

function body(name) {
  const start = migration.indexOf(`FUNCTION private.${name}(`);
  assert.ok(start >= 0, `missing function ${name}`);
  const end = migration.indexOf("$function$;", start);
  assert.ok(end > start, `unterminated function ${name}`);
  return migration.slice(start, end);
}

test("agent enqueue validates authenticated user and locks current membership", () => {
  const sql = body("enqueue_agent_job");
  assert.match(sql, /auth\.uid\(\)/);
  assert.match(sql, /business_workspace_members[\s\S]*?role IN \('owner','admin','member'\)[\s\S]*?FOR SHARE/);
  assert.ok(sql.indexOf("FOR SHARE") < sql.indexOf("INSERT INTO public.agent_runs"));
  assert.ok(sql.indexOf("INSERT INTO public.agent_runs") < sql.indexOf("pgmq.send"));
});

test("agent enqueue retains project/workspace validation and idempotency", () => {
  const sql = body("enqueue_agent_job");
  assert.match(sql, /project_workspace_mismatch/);
  assert.match(sql, /p_agent_key IS NULL OR p_agent_key NOT IN/);
  assert.match(sql, /idempotency_key/);
  assert.match(sql, /unique_violation/);
  assert.match(sql, /pgmq\.send/);
});

test("approval review locks owner/admin membership before approval mutation", () => {
  const sql = body("review_task_approval_internal");
  assert.match(sql, /auth\.uid\(\)/);
  assert.match(sql, /p_decision IS NULL OR p_decision NOT IN/);
  assert.match(sql, /business_workspace_members[\s\S]*?role IN \('owner','admin'\)[\s\S]*?FOR SHARE/);
  assert.ok(sql.indexOf("SELECT workspace_id INTO v_workspace_id") < sql.indexOf("FOR SHARE"));
  assert.ok(sql.indexOf("FOR SHARE") < sql.indexOf("FOR UPDATE"));
  assert.ok(sql.indexOf("FOR SHARE") < sql.indexOf("UPDATE public.action_approvals"));
});

test("approval review retains pending/expiry/task/workspace checks", () => {
  const sql = body("review_task_approval_internal");
  assert.match(sql, /status<>'pending'/);
  assert.match(sql, /expires_at<=now\(\)/);
  assert.match(sql, /workspace_id=v_approval\.workspace_id/);
  assert.match(sql, /approval_required=true/);
});

test("approval review explicitly records that no external action was executed", () => {
  const sql = body("review_task_approval_internal");
  assert.match(sql, /external_action_executed',false/);
});

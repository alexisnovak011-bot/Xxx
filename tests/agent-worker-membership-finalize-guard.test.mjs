import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../supabase/functions/jarvis-agent-worker/index.ts", import.meta.url), "utf8");
const migration = await readFile(new URL("../supabase/migrations/20261208210000_agent_worker_membership_finalize_guard.sql", import.meta.url), "utf8");

const functionBody = (name) => {
  const start = migration.indexOf(`FUNCTION public.${name}(`);
  assert.ok(start >= 0, `missing SQL function ${name}`);
  const end = migration.indexOf("$function$;", start);
  assert.ok(end > start, `unterminated SQL function ${name}`);
  return migration.slice(start, end);
};

test("provider-call gate checks and locks current membership before marking provider call started", () => {
  const body = functionBody("jarvis_begin_agent_provider_call");
  assert.match(body, /business_workspace_members[\s\S]*?role IN \('owner','admin','member'\)[\s\S]*?FOR SHARE/i);
  assert.ok(body.indexOf("FOR SHARE") < body.indexOf("'provider_call_state', 'started'"));
  assert.match(body, /status = 'cancelled'[\s\S]*?Рабочий доступ был отозван/);
});

test("child enqueue wrapper locks membership in the same transaction before creating children", () => {
  const body = functionBody("jarvis_enqueue_agent_child_job");
  assert.match(body, /business_workspace_members[\s\S]*?FOR SHARE/i);
  assert.match(body, /workspace_access_revoked/);
  assert.ok(body.indexOf("FOR SHARE") < body.indexOf("private.enqueue_agent_child_job"));
});

test("completion RPC locks membership before persisting agent result", () => {
  const body = functionBody("jarvis_complete_agent_run");
  assert.match(body, /business_workspace_members[\s\S]*?FOR SHARE/i);
  assert.match(body, /result_data = coalesce\(p_result/);
  assert.ok(body.indexOf("FOR SHARE") < body.indexOf("result_data = coalesce"));
});

test("completion RPC cancels a run and discards its result after membership revocation", () => {
  const body = functionBody("jarvis_complete_agent_run");
  assert.match(body, /status = 'cancelled'[\s\S]*?Результат не сохранён/);
  assert.match(body, /IF NOT FOUND THEN[\s\S]*?RETURN false;/);
});

test("all privileged RPCs validate the worker token", () => {
  for (const name of ["jarvis_begin_agent_provider_call","jarvis_enqueue_agent_child_job","jarvis_complete_agent_run"]) {
    const body = functionBody(name);
    assert.match(body, /jarvis_validate_agent_worker_token\(p_token\)/);
  }
});

test("RPC execution is restricted to service_role", () => {
  assert.match(migration, /REVOKE ALL ON FUNCTION public\.jarvis_complete_agent_run\(text,uuid,jsonb,text\) FROM PUBLIC, anon, authenticated/);
  assert.match(migration, /GRANT EXECUTE ON FUNCTION public\.jarvis_complete_agent_run\(text,uuid,jsonb,text\) TO service_role/);
  assert.match(migration, /REVOKE ALL ON FUNCTION public\.jarvis_enqueue_agent_child_job\(text,uuid,text,text,text,text\) FROM PUBLIC, anon, authenticated/);
});

test("worker delegates through guarded RPC and completes through atomic guarded RPC", () => {
  assert.match(worker, /rpc\/jarvis_enqueue_agent_child_job/);
  assert.match(worker, /rpc\/jarvis_complete_agent_run/);
  assert.match(worker, /if\s*\(completedUpdate\s*!==\s*true\)/);
});

test("worker no longer directly marks a run completed through PostgREST", () => {
  assert.doesNotMatch(worker, /agent_runs\?id=eq\.\+runId\+"&status=eq\.running","PATCH",\{status:"completed"/);
});

test("child enqueue takes the advisory lock before the parent row lock", () => {
  const body = functionBody("jarvis_enqueue_agent_child_job");
  const advisory = body.indexOf("pg_advisory_xact_lock");
  const parentRowLock = body.indexOf("FOR UPDATE");
  assert.ok(advisory >= 0, "missing parent-scoped advisory lock");
  assert.ok(parentRowLock > advisory, "parent row lock must follow advisory lock");
  assert.ok(body.indexOf("FOR SHARE") > parentRowLock, "membership lock must follow parent lock");
});

test("worker context sources are flattened into independent tuples", () => {
  const start = source.indexOf("const specs=");
  const end = source.indexOf("const context:any", start);
  assert.ok(start >= 0 && end > start);
  const expression = source.slice(start + "const specs=".length, end).trim().replace(/;$/, "");
  const specs = new Function(`return ${expression}`)();
  assert.ok(specs.length >= 14);
  assert.ok(specs.every((spec) => Array.isArray(spec) && spec.length === 3 && spec.every((v) => typeof v === "string")));
  assert.ok(specs.some(([key]) => key === "product_compliance"));
  assert.ok(specs.some(([key]) => key === "tax_scenarios"));
  assert.ok(specs.some(([key]) => key === "privacy_activities"));
});

test("worker helpers use explicit types and optional REST arguments", () => {
  assert.match(source, /function json\(x:unknown,status:number=200\)/);
  assert.match(source, /async function rest\(path:string,token:string,method:string="GET",body\?:unknown,prefer\?:string\)/);
  assert.match(source, /async function adminRest\(path:string,method:string="GET",body\?:unknown,prefer\?:string\)/);
  assert.match(source, /const AGENTS:Record<string,\[string,string\]>/);
});

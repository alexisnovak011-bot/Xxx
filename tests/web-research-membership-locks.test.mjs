import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../supabase/functions/jarvis-web-research/index.ts", import.meta.url), "utf8");

test("web research checks an active workspace role under a row lock", () => {
  assert.match(source, /business_workspace_members[\s\S]*?role in \('owner','admin','member'\) for share/i);
  assert.match(source, /database\(\)\.begin\(async \(tx: any\)/);
  assert.ok(source.indexOf("business_workspace_members") < source.indexOf("insert into public.business_research_runs"));
});

test("project validation and research-run creation share the same transaction", () => {
  const start = source.indexOf("const started: any = await database().begin");
  const end = source.indexOf("if (started.error ===", start);
  const transaction = source.slice(start, end);
  assert.ok(transaction.indexOf("business_projects") < transaction.indexOf("insert into public.business_research_runs"));
  assert.match(transaction, /workspace_id=\$2::uuid/);
  assert.match(transaction, /returning id/);
});

test("no service-role REST time-of-check/time-of-use path remains for membership or run creation", () => {
  assert.doesNotMatch(source, /adminRest\(\s*`business_workspace_members/);
  assert.doesNotMatch(source, /adminRest\("business_research_runs/);
});

test("research query is bounded to the database's 2000-character constraint", () => {
  assert.match(source, /const marketQuery = \(query \+[\s\S]*?\.slice\(0, 2000\)/);
});

test("workspace and project IDs are validated as UUIDs before SQL casts", () => {
  assert.match(source, /const uuidPattern = \/\^\[0-9a-f\]\{8\}/);
  assert.match(source, /if \(projectId && !uuidPattern\.test\(projectId\)\)/);
});

test("provider quota reservation is guarded by the current membership and active-run locks", () => {
  const start = source.indexOf("const quota: any = await database().begin");
  const end = source.indexOf("const searchResponse", start);
  const transaction = source.slice(start, end);
  assert.match(transaction, /business_workspace_members[\s\S]*?for share/i);
  assert.match(transaction, /private\.reserve_provider_credit/);
  assert.ok(transaction.indexOf("business_workspace_members") < transaction.indexOf("private.reserve_provider_credit"));
  assert.match(transaction, /status='running' for update/);
  assert.doesNotMatch(source, /async function reserveCredit/);
});

test("evidence and completion are saved atomically only after membership is rechecked", () => {
  const start = source.indexOf("const persisted: any = await database().begin");
  const end = source.indexOf("if (persisted.error", start);
  const transaction = source.slice(start, end);
  assert.match(transaction, /business_workspace_members[\s\S]*?for share/i);
  assert.match(transaction, /business_research_evidence/);
  assert.match(transaction, /jsonb_to_recordset/);
  assert.match(transaction, /update public\.business_research_runs set status='completed'/);
  assert.ok(transaction.indexOf("business_workspace_members") < transaction.indexOf("business_research_evidence"));
  assert.doesNotMatch(source, /adminRest\("business_research_evidence"/);
});

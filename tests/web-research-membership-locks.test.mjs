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

test("evidence writes use only database-allowed evidence and entity types", () => {
  assert.match(source, /evidence_type: researchType/);
  assert.match(source, /entity_type: \["market", "supplier", "product", "competitor"\]\.includes\(researchType\) \? researchType : "other"/);
  assert.doesNotMatch(source, /evidence_type: "web_search_result"/);
});

test("evidence excerpts respect the live 1200-character database limit", () => {
  assert.match(source, /const excerpt = String\(item\.content \?\? ""\)\.trim\(\)\.slice\(0, 1200\)/);
  assert.match(source, /excerpt,/);
  assert.doesNotMatch(source, /slice\(0, 4000\)/);
});

test("empty provider titles fall back to a non-empty database-valid claim", () => {
  assert.match(source, /const title = String\(item\.title \?\? ""\)\.trim\(\)\.slice\(0, 500\) \|\| "Результат поиска"/);
  assert.match(source, /source_title: title/);
  assert.match(source, /claim: title/);
});

test("web research bounds authentication, database REST and provider requests", () => {
  assert.equal((source.match(/AbortSignal\.timeout\(10000\)/g) ?? []).length, 3);
  assert.match(source, /api\.tavily\.com\/search[\s\S]*?AbortSignal\.timeout\(20000\)/);
  assert.match(source, /errorText\(e\)[\s\S]*?error\.name === "TimeoutError"[\s\S]*?upstream_timeout/);
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [calendar, frontend, candidates, invitations, gmailIntelligence, webResearch] = await Promise.all([
  readFile(new URL("../supabase/functions/jarvis-calendar/index.ts", import.meta.url), "utf8"),
  readFile(new URL("../index.html", import.meta.url), "utf8"),
  readFile(new URL("../supabase/functions/jarvis-gmail-candidates/index.ts", import.meta.url), "utf8"),
  readFile(new URL("../supabase/functions/jarvis-workspace-invitations/index.ts", import.meta.url), "utf8"),
  readFile(new URL("../supabase/functions/jarvis-gmail-intelligence/index.ts", import.meta.url), "utf8"),
  readFile(new URL("../supabase/functions/jarvis-web-research/index.ts", import.meta.url), "utf8"),
]);

test("Calendar frontend sends the active workspace with each request", () => {
  const start = frontend.indexOf("async function calendarRequest(");
  const end = frontend.indexOf("\nfunction renderCalendarEvents", start);
  const fn = frontend.slice(start, end);
  assert.match(fn, /getWorkspaceContext\(\)/);
  assert.match(fn, /JSON\.stringify\(\{action,workspace_id:workspaceId\}\)/);
});

test("Calendar defines only one request handler", () => {
  assert.equal((calendar.match(/async function run\(/g) || []).length, 1);
});

test("Calendar requires an explicit workspace and checks membership before loading the integration", () => {
  assert.match(calendar, /body\?\.workspace_id/);
  assert.match(calendar, /business_workspace_members[\s\S]*?for share/);
  assert.match(calendar, /workspace_id=\$2::uuid and provider='google'/);
  assert.match(calendar, /workspace_access_denied/);
});

test("Calendar token refresh locks membership before the integration row and scopes updates by workspace", () => {
  const start = calendar.indexOf("async function accessToken(");
  const end = calendar.indexOf("\nasync function run(", start);
  const fn = calendar.slice(start, end);
  assert.ok(fn.indexOf("business_workspace_members") >= 0);
  assert.ok(fn.indexOf("for share") < fn.indexOf("for update"));
  assert.match(fn, /workspace_id=\$3::uuid[\s\S]*?for update/);
  assert.match(fn, /workspace_id=\$6::uuid/);
});

test("Calendar holds a membership lock while the read-only Google API request is in flight", () => {
  const start = calendar.indexOf("const providerResult=await sql().begin");
  const end = calendar.indexOf("const d=providerResult.data", start);
  const block = calendar.slice(start, end);
  assert.match(block, /business_workspace_members[\s\S]*?for share/);
  assert.match(block, /fetch\("https:\/\/www\.googleapis\.com\/calendar/);
  assert.ok(block.indexOf("for share") < block.indexOf("fetch("));
});

test("Gmail candidate list rechecks and locks membership inside the same read transaction", () => {
  const start = candidates.indexOf('if(action==="list")');
  const end = candidates.indexOf("return json({ok:true,candidates:rows});", start);
  const block = candidates.slice(start, end);
  assert.match(block, /sql\.begin\(async\(tx:any\)=>/);
  assert.match(block, /requireWorkspaceRoleTx\(tx,workspaceId,userId,\["owner","admin","member","viewer"\]\)/);
  assert.ok(block.indexOf("requireWorkspaceRoleTx") < block.indexOf("select id,candidate_type"));
});

test("workspace invitation list locks manager membership for the duration of all reads", () => {
  const start = invitations.indexOf('if (action === "list")');
  const end = invitations.indexOf('if (action === "create")', start);
  const block = invitations.slice(start, end);
  assert.match(block, /sql\.begin\(async \(tx: any\) =>/);
  assert.match(block, /requireManagerTx\(tx, workspaceId, actor\.id\)/);
  assert.ok(block.indexOf("requireManagerTx") < block.indexOf("const members = await tx.unsafe"));
  assert.ok(block.indexOf("requireManagerTx") < block.indexOf("private.business_workspace_invitations"));
});


test("Gmail intelligence holds membership lock across AI provider call and persistence", () => {
  const start = gmailIntelligence.indexOf("await sql.begin(async (tx: any) =>");
  const end = gmailIntelligence.indexOf("\n    });", start);
  const block = gmailIntelligence.slice(start, end);
  assert.match(block, /business_workspace_members[\s\S]*?for share/);
  assert.ok(block.includes("analyzeBatch(batchRows)"));
  assert.ok(block.includes("insert into private.gmail_message_analysis"));
  assert.ok(block.indexOf("for share") < block.indexOf("analyzeBatch(batchRows)"));
  assert.ok(block.indexOf("analyzeBatch(batchRows)") < block.indexOf("insert into private.gmail_message_analysis"));
});

test("Web research rechecks and locks membership before service-role evidence persistence", () => {
  const start = webResearch.indexOf("// Revalidate membership and hold its lock");
  const end = webResearch.indexOf("\n    });", start);
  const block = webResearch.slice(start, end);
  assert.match(block, /business_workspace_members[\s\S]*?for share/);
  assert.ok(block.includes("insert into public.business_research_evidence"));
  assert.ok(block.includes("update public.business_research_runs"));
  assert.ok(block.indexOf("for share") < block.indexOf("insert into public.business_research_evidence"));
});

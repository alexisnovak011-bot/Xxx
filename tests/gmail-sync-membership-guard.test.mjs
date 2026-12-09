import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../supabase/functions/jarvis-gmail-sync/index.ts", import.meta.url), "utf8");
const sync = source.slice(source.indexOf("async function sync("), source.indexOf("Deno.serve("));
const persistence = sync.slice(sync.indexOf("try {\n    await sql.begin"), sync.indexOf("return json({ ok: true"));

test("sync rechecks membership inside the persistence transaction", () => {
  assert.match(persistence, /from public\.business_workspace_members where user_id=\$1::uuid and workspace_id=\$2::uuid and role in \('owner','admin','member'\) for share/);
  assert.match(persistence, /if \(!currentMembership\.length\) throw new Error\("workspace_access_revoked"\)/);
});

test("membership lock is acquired before any email row is written", () => {
  const lock = persistence.indexOf("for share");
  const insert = persistence.indexOf("insert into private.gmail_messages");
  assert.ok(lock >= 0 && insert > lock);
});

test("revoked membership aborts transaction and returns 403", () => {
  assert.match(persistence, /catch \(error\)/);
  assert.match(persistence, /error\.message === "workspace_access_revoked"/);
  assert.match(persistence, /return json\(\{ error: "workspace_access_denied" \}, 403\)/);
});

test("initial authentication and membership check remain in place", () => {
  assert.match(sync, /const user = await authenticatedUser\(req\)/);
  assert.match(sync, /if \(!membership\.length\) return json\(\{ error: "workspace_access_denied" \}, 403\)/);
});

test("successful sync response is only returned after transaction completes", () => {
  assert.ok(sync.indexOf("await sql.begin") < sync.indexOf("return json({ ok: true"));
});

test("cached access tokens cannot bypass the locked workspace-membership check", () => {
  const helperStart = source.indexOf("async function getAccessToken");
  const helperEnd = source.indexOf("\nasync function ", helperStart + 10);
  const helper = source.slice(helperStart, helperEnd < 0 ? source.length : helperEnd);
  assert.ok(helperStart >= 0);
  assert.ok(helper.indexOf("database().begin") >= 0);
  assert.ok(helper.indexOf("business_workspace_members") < helper.indexOf("currentRow.access_token_secret_id"));
  assert.doesNotMatch(helper, /integration\.access_token_secret_id/);
  assert.doesNotMatch(source, /secretById\(/);
});

test("viewer cannot trigger Gmail sync or token refresh", () => {
  const roleGuard = /role in \('owner','admin','member'\)/g;
  assert.equal([...source.matchAll(roleGuard)].length, 4);
  assert.doesNotMatch(source, /business_workspace_members where user_id=\$1::uuid and workspace_id=\$2::uuid for share/);
});

test("Gmail sync provider and authentication requests have bounded timeouts", () => {
  assert.match(source, /auth\/v1\/user[\s\S]*?AbortSignal\.timeout\(10000\)/);
  assert.equal((source.match(/AbortSignal\.timeout\(15000\)/g) ?? []).length, 3);
  assert.match(source, /error\.name === "TimeoutError"[\s\S]*?upstream_timeout/);
});

test("Gmail 401 reauthorization mutation rechecks write membership and scopes the integration update", () => {
  const start = sync.indexOf("if (listResponse.status === 401)");
  const end = sync.indexOf("return json({ error: \"gmail_reauthorization_required\" }, 409);", start);
  const block = sync.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.ok(block.indexOf("business_workspace_members") >= 0);
  assert.ok(block.indexOf("for share") < block.indexOf("update private.gmail_integrations"));
  assert.match(block, /workspace_access_revoked/);
  assert.match(block, /id=\$1::uuid and user_id=\$2::uuid and workspace_id=\$3::uuid and provider='google'/);
  assert.match(block, /access_token_secret_id=\$4::uuid/);
});

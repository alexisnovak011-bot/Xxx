import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../supabase/functions/jarvis-workspace-invitations/index.ts", import.meta.url), "utf8");

test("manager authorization is rechecked and row-locked inside write transactions", () => {
  assert.match(source, /async function requireManagerTx[\s\S]*?role in \('owner','admin'\) for share/i);
  assert.equal((source.match(/requireManagerTx\(tx, workspaceId, actor\.id\)/g) || []).length, 5);
});

test("create invitation locks manager membership before transactional writes", () => {
  const block = source.slice(source.indexOf('if (action === "create")'), source.indexOf('if (action === "revoke")'));
  assert.ok(block.indexOf("requireManagerTx(tx, workspaceId, actor.id)") >= 0);
  assert.ok(block.indexOf("requireManagerTx(tx, workspaceId, actor.id)") < block.indexOf("insert into private.business_workspace_invitations"));
  assert.match(block, /lockedActorRole !== "owner"/);
});

test("revoke invitation rechecks manager membership in same transaction", () => {
  const block = source.slice(source.indexOf('if (action === "revoke")'), source.indexOf('if (action === "set_role")'));
  assert.ok(block.indexOf("sql.begin") >= 0);
  assert.ok(block.indexOf("requireManagerTx(tx, workspaceId, actor.id)") < block.indexOf("update private.business_workspace_invitations"));
});

test("set_role locks actor and target rows before hierarchy checks and update", () => {
  const block = source.slice(source.indexOf('if (action === "set_role")'), source.indexOf('if (action === "remove_member")'));
  assert.ok(block.indexOf("requireManagerTx(tx, workspaceId, actor.id)") >= 0);
  assert.ok(block.indexOf("for update") > block.indexOf("requireManagerTx(tx, workspaceId, actor.id)"));
  assert.ok(block.indexOf("owner_role_is_protected") < block.indexOf("update public.business_workspace_members"));
  assert.match(block, /only_owner_can_assign_admin/);
});

test("remove_member locks actor and target rows before hierarchy checks and delete", () => {
  const block = source.slice(source.indexOf('if (action === "remove_member")'));
  assert.ok(block.indexOf("requireManagerTx(tx, workspaceId, actor.id)") >= 0);
  assert.ok(block.indexOf("for update") > block.indexOf("requireManagerTx(tx, workspaceId, actor.id)"));
  assert.ok(block.indexOf("workspace_owner_cannot_be_removed") < block.indexOf("delete from public.business_workspace_members"));
});

test("authorization errors retain their prior HTTP status semantics", () => {
  assert.match(source, /only_owner_can_invite_admin: 403/);
  assert.match(source, /only_owner_can_assign_admin: 403/);
  assert.match(source, /member_not_found: 404/);
  assert.match(source, /workspace_admin_required: 403/);
});

test("accept path retains invitation row lock and unique membership constraint is documented", () => {
  const block = source.slice(source.indexOf('if (action === "accept")'), source.indexOf('if (!workspaceId)'));
  assert.match(block, /from private\.business_workspace_invitations where token_hash=\$1 for update/);
  assert.match(source, /on conflict|business_workspace_members/);
});

test("read-only list remains a non-mutating path", () => {
  const block = source.slice(source.indexOf('if (action === "list")'), source.indexOf('if (action === "create")'));
  assert.match(block, /select m\.user_id/);
  assert.doesNotMatch(block, /insert into|update |delete from/i);
});

test("workspace invitation authentication request has a bounded timeout", () => {
  assert.match(source, /auth\/v1\/user[\s\S]*?AbortSignal\.timeout\(10000\)/);
  assert.match(source, /error\.name === "TimeoutError"[\s\S]*?upstream_timeout[\s\S]*?504/);
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../supabase/functions/jarvis-gmail-oauth/index.ts", import.meta.url), "utf8");
const callback = source.slice(source.indexOf("async function callback("), source.indexOf("async function status("));

test("OAuth callback rechecks workspace membership inside the token-save transaction", () => {
  assert.match(callback, /from public\.business_workspace_members where user_id=\$1::uuid and workspace_id=\$2::uuid and role in \('owner','admin','member'\) for share/);
  assert.match(callback, /if \(!membership\.length\) throw new Error\("workspace_access_revoked"\)/);
  assert.ok(callback.indexOf("workspace_access_revoked") < callback.indexOf("createVaultSecret(tx, String(tokenData.refresh_token)"));
});

test("OAuth callback gives a safe message when workspace access was revoked", () => {
  assert.match(callback, /error\.message === "workspace_access_revoked"/);
  assert.match(callback, /Gmail не подключён/);
});

test("OAuth callback keeps one-time, expiring state consumption", () => {
  assert.match(callback, /consumed_at is null and expires_at > now\(\) returning user_id, workspace_id/);
});

test("OAuth callback stores tokens only after verified Google email", () => {
  assert.ok(callback.indexOf("userInfo.email_verified !== true") < callback.indexOf("createVaultSecret(tx, String(tokenData.refresh_token)"));
});

test("Gmail OAuth start and callback require a write-capable workspace role", () => {
  const roleGuard = /role in \('owner','admin','member'\)/g;
  assert.equal([...source.matchAll(roleGuard)].length, 2);
  assert.match(source, /business_workspace_members where user_id=\$1::uuid and workspace_id=\$2::uuid and role in \('owner','admin','member'\) limit 1/);
  assert.match(callback, /business_workspace_members where user_id=\$1::uuid and workspace_id=\$2::uuid and role in \('owner','admin','member'\) for share/);
});

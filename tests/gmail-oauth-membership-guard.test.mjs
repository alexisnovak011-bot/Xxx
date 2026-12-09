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

test("Gmail OAuth start, callback and disconnect require a write-capable workspace role", () => {
  const writeRoleGuard = /role in \('owner','admin','member'\)/g;
  assert.equal([...source.matchAll(writeRoleGuard)].length, 3);
  assert.match(source, /business_workspace_members where user_id=\$1::uuid and workspace_id=\$2::uuid and role in \('owner','admin','member'\) limit 1/);
  assert.match(callback, /business_workspace_members where user_id=\$1::uuid and workspace_id=\$2::uuid and role in \('owner','admin','member'\) for share/);
});

const status = source.slice(source.indexOf("async function status("), source.indexOf("async function disconnect("));
const disconnect = source.slice(source.indexOf("async function disconnect("), source.indexOf("Deno.serve("));

test("Gmail OAuth status requires current workspace membership and permits viewers", () => {
  assert.ok(status.includes("database().begin(async (tx: any) =>"));
  assert.ok(status.includes("role in ('owner','admin','member','viewer') for share"));
  assert.ok(status.indexOf("business_workspace_members") < status.indexOf("select account_email"));
  assert.match(status, /if \(result\.denied\) return json\(\{ error: "workspace_access_denied" \}, 403\)/);
});

test("Gmail OAuth disconnect checks write membership before touching integration secrets", () => {
  assert.ok(disconnect.includes("database().begin(async (tx: any) =>"));
  assert.ok(disconnect.indexOf("business_workspace_members") < disconnect.indexOf("select refresh_token_secret_id"));
  const deny = disconnect.indexOf("if (!membership.length) return false;");
  const integrationRead = disconnect.indexOf("select refresh_token_secret_id");
  assert.ok(deny >= 0 && integrationRead > deny);
  assert.match(disconnect, /if \(!allowed\) return json\(\{ error: "workspace_access_denied" \}, 403\)/);
});

test("Gmail OAuth disconnect follows membership-before-integration lock order", () => {
  const membershipLock = disconnect.indexOf("for share");
  const integrationLock = disconnect.indexOf("for update");
  assert.ok(membershipLock >= 0 && integrationLock > membershipLock);
});

test("Google OAuth authentication, code exchange and userinfo calls are time-bounded", () => {
  assert.match(source, /auth\/v1\/user[\s\S]*?AbortSignal\.timeout\(10000\)/);
  assert.match(source, /oauth2\.googleapis\.com\/token[\s\S]*?AbortSignal\.timeout\(15000\)/);
  assert.match(source, /oauth2\/v3\/userinfo[\s\S]*?AbortSignal\.timeout\(10000\)/);
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../supabase/functions/jarvis-todoist/index.ts", import.meta.url), "utf8");
const start = source.indexOf("async function getAccess");
const end = source.indexOf("async function run(req:Request)", start);
assert.ok(start >= 0 && end > start, "getAccess function exists");
const refresh = source.slice(start, end);

test("Todoist refresh acquires the integration row lock before calling the provider", () => {
  assert.match(refresh, /sql\(\)\.begin\(async\(tx:any\)=>/);
  assert.match(refresh, /from private\.todoist_integrations[\s\S]*?for update/);
  assert.ok(refresh.indexOf("for update") < refresh.indexOf('fetch("https://api.todoist.com/oauth/access_token"'));
});

test("refresh re-reads the unique integration for the authenticated user", () => {
  assert.match(refresh, /where user_id=\$1::uuid for update/);
  assert.match(refresh, /currentRow\.status!==\"connected\"/);
});

test("refresh rechecks a newer access token after obtaining the row lock", () => {
  assert.match(refresh, /currentRow\.access_token_expires_at[\s\S]*?getTime\(\)>Date\.now\(\)\+60000/);
  assert.match(refresh, /select decrypted_secret from vault\.decrypted_secrets where id=\$1::uuid/);
});

test("only invalid_grant marks the integration as requiring reauthorization", () => {
  assert.match(refresh, /data\?\.error===\"invalid_grant\"[\s\S]*?status='needs_reauth'/);
  assert.match(refresh, /throw Error\(\"todoist_token_refresh_failed\"\)/);
  assert.doesNotMatch(refresh, /if\(!response\.ok\s*\|\|\s*!data\.access_token\)\s*\{\s*await tx\.unsafe\([^;]*needs_reauth/);
});

test("Vault secrets and integration references change only after a successful provider response", () => {
  const successCheck = refresh.indexOf("if(!response.ok || !data.access_token)");
  const createSecret = refresh.indexOf("putSecret(tx,String(data.access_token)");
  const updateRow = refresh.indexOf("update private.todoist_integrations set access_token_secret_id");
  assert.ok(successCheck >= 0 && createSecret > successCheck && updateRow > createSecret);
  assert.match(refresh, /if\(nextRefresh\)await dropSecret\(tx,String\(currentRow\.refresh_token_secret_id\)\)/);
});

test("transient refresh failures are not mislabeled as revoked credentials", () => {
  assert.match(source, /todoist_token_refresh_failed[\s\S]*?\},502\)/);
  assert.match(source, /if\(!token\)return out\(\{connected:false,needs_reauth:true,reason:\"todoist_reauth_required\"\},409\)/);
});

test("Todoist authentication, OAuth and data requests are time-bounded", () => {
  assert.match(source, /auth\/v1\/user[\s\S]*?AbortSignal\.timeout\(10000\)/);
  assert.ok((source.match(/AbortSignal\.timeout\(15000\)/g) ?? []).length >= 5);
});

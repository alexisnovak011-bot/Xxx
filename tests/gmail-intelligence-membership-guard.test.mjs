import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../supabase/functions/jarvis-gmail-intelligence/index.ts", import.meta.url), "utf8");
const txStart = source.indexOf("await sql.begin(async (tx: any) => {");
const txEnd = source.indexOf("\n    });", txStart);
const transaction = source.slice(txStart, txEnd);
const catchStart = source.indexOf("  } catch (error) {", txEnd);
const catchEnd = source.indexOf("\n  }\n});", catchStart);
const catchBlock = source.slice(catchStart, catchEnd);

test("membership is rechecked and locked inside the write transaction", () => {
  assert.match(transaction, /from public\.business_workspace_members[\s\S]*?for share/i);
  assert.match(transaction, /if \(!currentMembership\.length\) throw new Error\("workspace_access_revoked"\)/);
});

test("connected Gmail integration is rechecked and locked before writes", () => {
  assert.match(transaction, /from private\.gmail_integrations[\s\S]*?status='connected'[\s\S]*?for share/i);
  assert.match(transaction, /if \(!currentIntegration\.length\) throw new Error\("gmail_integration_unavailable"\)/);
});

test("both access checks happen before the first analysis insert", () => {
  const membershipCheck = transaction.indexOf("workspace_access_revoked");
  const integrationCheck = transaction.indexOf("gmail_integration_unavailable");
  const insert = transaction.indexOf("insert into private.gmail_message_analysis");
  assert.ok(membershipCheck >= 0 && integrationCheck >= 0 && insert > membershipCheck && insert > integrationCheck);
});

test("revoked workspace access maps to HTTP 403", () => {
  assert.match(catchBlock, /message === "workspace_access_revoked"\) return json\(\{ error: "workspace_access_denied" \}, 403\)/);
});

test("unavailable Gmail integration maps to HTTP 409", () => {
  assert.match(catchBlock, /message === "gmail_integration_unavailable"\) return json\(\{ error: "gmail_not_connected" \}, 409\)/);
});

test("AI analysis runs exactly once while the membership lock is held", () => {
  const analysis = transaction.indexOf("const items = await analyzeBatch(batchRows)");
  const insert = transaction.indexOf("insert into private.gmail_message_analysis");
  assert.ok(analysis > transaction.indexOf("workspace_access_revoked"));
  assert.ok(analysis < insert);
  assert.equal(source.split("await analyzeBatch(batchRows)").length - 1, 1);
});

test("Gmail intelligence requires a write-capable workspace role before reading or writing", () => {
  const roleGuard = /role in \('owner','admin','member'\)/g;
  assert.equal([...source.matchAll(roleGuard)].length, 2);
  assert.match(source, /select 1 from public\.business_workspace_members where user_id=\$1::uuid and workspace_id=\$2::uuid and role in \('owner','admin','member'\) limit 1/);
  assert.match(transaction, /select 1 from public\.business_workspace_members where user_id=\$1::uuid and workspace_id=\$2::uuid and role in \('owner','admin','member'\) limit 1 for share/);
  assert.doesNotMatch(source, /business_workspace_members where user_id=\$1::uuid and workspace_id=\$2::uuid limit 1/);
});

test("Gmail AI and authentication requests have bounded timeouts", () => {
  assert.match(source, /auth\/v1\/user[\s\S]*?AbortSignal\.timeout\(10000\)/);
  assert.match(source, /YANDEX_URL[\s\S]*?AbortSignal\.timeout\(20000\)/);
  assert.match(source, /error\.name === "TimeoutError"[\s\S]*?upstream_timeout/);
});

test("concurrent Gmail analysis requests serialize per integration and re-read pending rows", () => {
  const lock = transaction.indexOf("pg_advisory_xact_lock");
  const pending = transaction.indexOf("const batchRows = await tx.unsafe");
  const analysis = transaction.indexOf("analyzeBatch(batchRows)");
  assert.ok(lock > transaction.indexOf("gmail_integration_unavailable"));
  assert.ok(pending > lock);
  assert.match(transaction, /limit 3 for update of m skip locked/i);
  assert.ok(analysis > pending);
  assert.match(source, /Письма сейчас обрабатываются другим процессом/);
});

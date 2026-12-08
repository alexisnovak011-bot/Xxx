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
  const analysis = transaction.indexOf("const items = await analyzeBatch(rows)");
  const insert = transaction.indexOf("insert into private.gmail_message_analysis");
  assert.ok(analysis > transaction.indexOf("workspace_access_revoked"));
  assert.ok(analysis < insert);
  assert.equal((source.match(/await analyzeBatch\\(rows\\)/g) || []).length, 1);
});

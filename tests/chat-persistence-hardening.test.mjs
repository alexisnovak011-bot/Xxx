import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const files = [
  "supabase/functions/business-jarvis-app/index.ts",
  "supabase/functions/business-jarvis-web/index.ts",
];

async function loadHtml(path) {
  const source = await readFile(new URL(`../${path}`, import.meta.url), "utf8");
  const marker = "const html = ";
  const start = source.indexOf(marker);
  assert.notEqual(start, -1, `${path}: HTML wrapper declaration exists`);
  const end = source.indexOf(";\nDeno.serve", start + marker.length);
  assert.notEqual(end, -1, `${path}: Deno.serve wrapper boundary exists`);
  return JSON.parse(source.slice(start + marker.length, end));
}

test("app and web Edge Functions serve the same proposed HTML", async () => {
  const [app, web] = await Promise.all(files.map(loadHtml));
  assert.equal(app, web);
});

test("chat persistence converts thrown errors into an explicit false result", async () => {
  const html = await loadHtml(files[0]);
  const start = html.indexOf("async function persistChatMessage(");
  const end = html.indexOf("\nfunction tasks()", start);
  assert.ok(start >= 0 && end > start);
  const fn = html.slice(start, end);
  assert.match(fn, /try\s*\{/);
  assert.match(fn, /catch\(e\)\s*\{/);
  assert.match(fn, /return false;/);
  assert.match(fn, /return true;/);
  assert.equal((fn.match(/\.from\("chat_messages"\)\.insert/g) || []).length, 1,
    "one insert attempt only; no unsafe automatic retry");
});

test("send flow locks early, handles auth and persistence failures, and restores button", async () => {
  const html = await loadHtml(files[0]);
  const start = html.indexOf("async function sendToJarvis(){");
  const end = html.indexOf('document.addEventListener("visibilitychange"', start);
  assert.ok(start >= 0 && end > start);
  const fn = html.slice(start, end);
  assert.ok(fn.indexOf("sendButton.disabled=true;") < fn.indexOf("await sbClient.auth.getSession()"));
  assert.ok(fn.indexOf("try{") < fn.indexOf("await sbClient.auth.getSession()"));
  assert.match(fn, /await persistChatMessage\("user",message,workspaceContext\)/);
  assert.match(fn, /await persistChatMessage\("assistant",data\.answer,workspaceContext\)/);
  assert.match(fn, /userSaved&&assistantSaved/);
  assert.match(fn, /finally\{sendButton\.disabled=false\}/);
});

test("Business Jarvis brain bounds Supabase, auth and AI provider requests", async () => {
  const brain = await readFile(new URL("../supabase/functions/jarvis-brain/index.ts", import.meta.url), "utf8");
  assert.match(brain, /rest\/v1\/\$\{path\}[\s\S]*?AbortSignal\.timeout\(12000\)/);
  assert.match(brain, /auth\/v1\/user[\s\S]*?AbortSignal\.timeout\(10000\)/);
  assert.match(brain, /YANDEX_URL[\s\S]*?AbortSignal\.timeout\(45000\)/);
  assert.match(brain, /gmailUrl\.toString\(\)[\s\S]*?AbortSignal\.timeout\(12000\)/);
});

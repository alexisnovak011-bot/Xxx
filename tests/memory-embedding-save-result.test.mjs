import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../supabase/functions/jarvis-memory-embeddings/index.ts", import.meta.url), "utf8");
const workerStart = source.indexOf('if (workerToken) {');
const workerEnd = source.indexOf('const authorization =', workerStart);
const worker = source.slice(workerStart, workerEnd);
const userStart = source.indexOf('if (action === "index")');
const userEnd = source.indexOf('if (action === "search")', userStart);
const user = source.slice(userStart, userEnd);

test("worker indexing counts only an explicitly confirmed save", () => {
  assert.match(worker, /const saved = await adminRequest\("jarvis_save_memory_chunk_embedding_for_worker"/);
  assert.match(worker, /if \(saved !== true\) \{\s*skipped\+\+;\s*continue;/);
  assert.ok(worker.indexOf("if (saved !== true)") < worker.indexOf("indexed++;"));
});

test("user indexing counts only an explicitly confirmed save", () => {
  assert.match(user, /const saved = await supabaseRequest\("save_memory_chunk_embedding"/);
  assert.match(user, /if \(saved !== true\) \{\s*skipped\+\+;\s*continue;/);
  assert.ok(user.indexOf("if (saved !== true)") < user.indexOf("indexed++;"));
});

test("both indexing responses report skipped saves", () => {
  assert.match(worker, /indexed,\s*skipped,/);
  assert.match(user, /indexed, skipped,/);
});

test("successful saves still accumulate token and model-version metadata", () => {
  assert.match(worker, /indexed\+\+;\s*totalTokens \+= result\.numTokens;\s*versions\.add\(result\.modelVersion\)/);
  assert.match(user, /indexed\+\+;\s*totalTokens \+= result\.numTokens;\s*versions\.add\(result\.modelVersion\)/);
});

test("embedding search path is unchanged", () => {
  assert.match(source, /if \(action === "search"\)/);
  assert.match(source, /search_memory_chunks_semantic/);
});

test("user bearer parsing accepts whitespace after Bearer and rejects the malformed literal-backslash pattern", () => {
  assert.ok(source.includes(String.raw`authorization.replace(/^Bearer\s+/i, "")`));
  assert.ok(!source.includes(String.raw`authorization.replace(/^Bearer\\s+/i, "")`));
});

test("memory RPC, authentication and embedding provider requests are time-bounded", () => {
  assert.match(source, /rest\/v1\/rpc\/\$\{path\}[\s\S]*?AbortSignal\.timeout\(20000\)/);
  assert.match(source, /auth\/v1\/user[\s\S]*?AbortSignal\.timeout\(10000\)/);
  assert.match(source, /EMBEDDING_ENDPOINT[\s\S]*?AbortSignal\.timeout\(30000\)/);
});

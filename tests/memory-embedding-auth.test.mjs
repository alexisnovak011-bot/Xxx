import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(
  new URL("../supabase/functions/jarvis-memory-embeddings/index.ts", import.meta.url),
  "utf8",
);
const match = source.match(/authorization\.replace\((\/\^Bearer.*?\/i),/);
assert.ok(match, "Bearer parsing expression must exist");
const bearerPattern = vm.runInNewContext(match[1]);

test("strips a standard case-insensitive Bearer prefix", () => {
  assert.equal("Bearer eyJhbGciOi.test".replace(bearerPattern, ""), "eyJhbGciOi.test");
  assert.equal("bearer eyJhbGciOi.test".replace(bearerPattern, ""), "eyJhbGciOi.test");
  assert.equal("BEARER eyJhbGciOi.test".replace(bearerPattern, ""), "eyJhbGciOi.test");
});

test("does not strip arbitrary non-Bearer authorization values", () => {
  assert.equal("Basic abc123".replace(bearerPattern, ""), "Basic abc123");
});

test("source contains a whitespace matcher, not a literal backslash-s matcher", () => {
  assert.match(match[1], /^\/\^Bearer\\s\+\/i$/);
  assert.doesNotMatch(match[1], /\\\\s/);
});

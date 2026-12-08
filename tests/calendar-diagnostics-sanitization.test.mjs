import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sourcePath = new URL("../proposals/jarvis-calendar-diagnostics/index.ts", import.meta.url);

async function getSanitizer() {
  const source = await readFile(sourcePath, "utf8");
  const match = source.match(/function sanitizeProviderMessage\(value(?::unknown)?\)\{[\s\S]*?\n\}/);
  assert.ok(match, "sanitizer function exists");
  const functionSource = match[0].replace("value:unknown", "value");
  return new Function(`${functionSource}; return sanitizeProviderMessage;`)();
}

test("provider diagnostics redact email addresses and bearer/access tokens", async () => {
  const sanitize = await getSanitizer();
  const result = sanitize("Account owner@example.com rejected Bearer abc.def.ghi and ya29.secret_token_value");
  assert.doesNotMatch(result, /owner@example\.com/);
  assert.doesNotMatch(result, /abc\.def\.ghi/);
  assert.doesNotMatch(result, /ya29\.secret_token_value/);
  assert.match(result, /\[redacted-email\]/);
  assert.match(result, /Bearer \[redacted\]/);
  assert.match(result, /\[redacted-token\]/);
});

test("provider diagnostics redact URLs and remove control characters", async () => {
  const sanitize = await getSanitizer();
  const result = sanitize("Provider failed\nSee https://example.com/private?token=abc");
  assert.doesNotMatch(result, /https?:\/\//);
  assert.doesNotMatch(result, /\n|\r/);
  assert.match(result, /\[redacted-url\]/);
});

test("provider diagnostic message is bounded to 500 characters", async () => {
  const sanitize = await getSanitizer();
  assert.equal(sanitize("x".repeat(900)).length, 500);
});

test("Google error response and log use the sanitized message", async () => {
  const source = await readFile(sourcePath, "utf8");
  assert.match(source, /message:sanitizeProviderMessage\(googleError\.message\)/);
  assert.match(source, /console\.error\("JARVIS_CALENDAR_PROVIDER_ERROR",JSON\.stringify\(diagnostic\)\)/);
  assert.doesNotMatch(source, /message:String\(googleError\.message/);
});

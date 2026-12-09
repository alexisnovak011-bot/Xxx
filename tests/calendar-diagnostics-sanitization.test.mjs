import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const proposalPath = new URL("../proposals/jarvis-calendar-diagnostics/index.ts", import.meta.url);
const integratedPath = new URL("../supabase/functions/jarvis-calendar/index.ts", import.meta.url);

async function sourceAt(path) {
  return await readFile(path, "utf8");
}
async function getSanitizer(path) {
  const source = await sourceAt(path);
  const match = source.match(/function sanitizeProviderMessage\(value(?::unknown)?\)\{[\s\S]*?\n\}/);
  assert.ok(match, "sanitizer function exists");
  const functionSource = match[0].replace("value:unknown", "value");
  return new Function(`${functionSource}; return sanitizeProviderMessage;`)();
}

test("provider diagnostics redact email addresses and bearer/access tokens", async () => {
  for (const path of [proposalPath, integratedPath]) {
    const sanitize = await getSanitizer(path);
    const result = sanitize("Account owner@example.com rejected Bearer abc.def.ghi and ya29.secret_token_value");
    assert.doesNotMatch(result, /owner@example\.com/);
    assert.doesNotMatch(result, /abc\.def\.ghi/);
    assert.doesNotMatch(result, /ya29\.secret_token_value/);
    assert.match(result, /\[redacted-email\]/);
    assert.match(result, /Bearer \[redacted\]/);
    assert.match(result, /\[redacted-token\]/);
  }
});

test("provider diagnostics redact URLs and remove control characters", async () => {
  for (const path of [proposalPath, integratedPath]) {
    const sanitize = await getSanitizer(path);
    const result = sanitize("Provider failed\nSee https://example.com/private?token=abc");
    assert.doesNotMatch(result, /https?:\/\//);
    assert.doesNotMatch(result, /\n|\r/);
    assert.match(result, /\[redacted-url\]/);
  }
});

test("provider diagnostic message is bounded to 500 characters", async () => {
  const sanitize = await getSanitizer(integratedPath);
  assert.equal(sanitize("x".repeat(900)).length, 500);
});

test("integrated Google error response and log use the sanitized message", async () => {
  const source = await sourceAt(integratedPath);
  assert.match(source, /message:sanitizeProviderMessage\(googleError\.message\)/);
  assert.match(source, /console\.error\("JARVIS_CALENDAR_PROVIDER_ERROR",JSON\.stringify\(diagnostic\)\)/);
  assert.doesNotMatch(source, /message:String\(googleError\.message/);
});

test("integrated function keeps provider status and safe diagnostic reason without leaking raw provider payload", async () => {
  const source = await sourceAt(integratedPath);
  assert.match(source, /provider_status:providerResult\.status/);
  assert.match(source, /provider_reason:reasons\[0\]\?\?null/);
  assert.doesNotMatch(source, /console\.error\([^\n]*googleError\.message/);
});

test("integrated Calendar authentication and provider calls are time-bounded", async () => {
  const source = await sourceAt(integratedPath);
  assert.match(source, /auth\/v1\/user[\s\S]*?AbortSignal\.timeout\(10000\)/);
  assert.match(source, /calendar\/v3\/calendars\/primary\/events[\s\S]*?AbortSignal\.timeout\(20000\)/);
  assert.match(source, /error\.name==="TimeoutError"[\s\S]*?upstream_timeout/);
});

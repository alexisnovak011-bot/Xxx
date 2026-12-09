import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const calendar = await readFile(new URL("../supabase/functions/jarvis-calendar/index.ts", import.meta.url), "utf8");
const gmail = await readFile(new URL("../supabase/functions/jarvis-gmail-sync/index.ts", import.meta.url), "utf8");
const calendarStart = calendar.indexOf("async function accessToken");
const calendarEnd = calendar.indexOf("async function run", calendarStart);
const calendarRefresh = calendar.slice(calendarStart, calendarEnd);
const gmailStart = gmail.indexOf("async function getAccessToken");
const gmailEnd = gmail.indexOf("function decodeBase64Url", gmailStart);
const gmailRefresh = gmail.slice(gmailStart, gmailEnd);
const gmailSync = gmail.slice(gmail.indexOf("async function sync("), gmail.indexOf("Deno.serve("));

test("Calendar refresh locks the Google integration row before contacting Google", () => {
  assert.match(calendarRefresh, /sql\(\)\.begin\(async\(tx:any\)=>/);
  assert.match(calendarRefresh, /from private\.gmail_integrations[\s\S]*?for update/);
  assert.ok(calendarRefresh.indexOf("for update") < calendarRefresh.indexOf('fetch("https://oauth2.googleapis.com/token"'));
});

test("Calendar rechecks the current access token after obtaining the row lock", () => {
  assert.match(calendarRefresh, /currentRow\.access_token_expires_at[\s\S]*?Date\.now\(\)\+60000/);
  assert.match(calendarRefresh, /select decrypted_secret from vault\.decrypted_secrets/);
});

test("Gmail refresh locks membership first and the same integration row second", () => {
  assert.match(gmailRefresh, /business_workspace_members[\s\S]*?for share/);
  assert.match(gmailRefresh, /private\.gmail_integrations[\s\S]*?for update/);
  assert.ok(gmailRefresh.indexOf("for share") < gmailRefresh.indexOf("for update"));
  assert.ok(gmailRefresh.indexOf("for update") < gmailRefresh.indexOf('fetch("https://oauth2.googleapis.com/token"'));
});

test("Calendar and Gmail Sync serialize on private.gmail_integrations", () => {
  assert.match(calendarRefresh, /from private\.gmail_integrations/);
  assert.match(gmailRefresh, /from private\.gmail_integrations/);
  assert.match(calendarRefresh, /for update/);
  assert.match(gmailRefresh, /for update/);
});

test("both refresh paths re-read token state and avoid duplicate provider calls", () => {
  assert.match(calendarRefresh, /currentRow\.access_token_expires_at[\s\S]*?if\(token\)return token/);
  assert.match(gmailRefresh, /currentRow\.access_token_expires_at[\s\S]*?if\(token\)return \{accessToken:token,integration:currentRow\}/);
});

test("invalid_grant requires reauthorization while transient provider errors remain retryable", () => {
  assert.match(calendarRefresh, /data\?\.error==="invalid_grant"[\s\S]*?status='needs_reauth'/);
  assert.match(gmailRefresh, /tokenData\?\.error==="invalid_grant"[\s\S]*?status='needs_reauth'/);
  assert.match(calendarRefresh, /throw Error\("google_token_refresh_failed"\)/);
  assert.match(gmailRefresh, /throw new Error\("google_token_refresh_failed"\)/);
});

test("Vault replacement happens only after a successful Google token response", () => {
  assert.ok(calendarRefresh.indexOf("vault.create_secret") > calendarRefresh.indexOf("if(!response.ok||!data.access_token)"));
  assert.ok(gmailRefresh.indexOf("vault.create_secret") > gmailRefresh.indexOf("if(!tokenResponse.ok||!tokenData.access_token)"));
});

test("Gmail persistence still checks membership before writing message rows", () => {
  const persistence = gmailSync.slice(gmailSync.indexOf("try {\n    await sql.begin"), gmailSync.indexOf("return json({ ok: true"));
  assert.match(persistence, /business_workspace_members[\s\S]*?for share/);
  assert.ok(persistence.indexOf("for share") < persistence.indexOf("insert into private.gmail_messages"));
});

test("Gmail 401 cannot mark a newer rotated token as revoked", () => {
  const start = gmailSync.indexOf("if (listResponse.status === 401)");
  const end = gmailSync.indexOf("return json({ error: \"gmail_reauthorization_required\" }, 409);", start);
  const block = gmailSync.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(block, /gmail_api_unauthorized/);
  assert.match(block, /access_token_secret_id=\$4::uuid/);
  assert.match(block, /String\(integration\.access_token_secret_id\)/);
  assert.match(block, /workspace_access_revoked/);
  assert.ok(block.indexOf("for share") < block.indexOf("update private.gmail_integrations"));
});

test("Calendar provider error response and log continue to use sanitized diagnostics", () => {
  assert.match(calendar, /message:sanitizeProviderMessage\(googleError\.message\)/);
  assert.match(calendar, /console\.error\("JARVIS_CALENDAR_PROVIDER_ERROR",JSON\.stringify\(diagnostic\)\)/);
});

test("optional rotated Google refresh tokens are replaced atomically when returned", () => {
  assert.match(calendarRefresh, /data\.refresh_token[\s\S]*?vault\.create_secret/);
  assert.match(gmailRefresh, /tokenData\.refresh_token[\s\S]*?vault\.create_secret/);
  assert.match(calendarRefresh, /refresh_token_secret_id=coalesce\(\$2::uuid,refresh_token_secret_id\)/);
  assert.match(gmailRefresh, /refresh_token_secret_id=coalesce\(\$2::uuid,refresh_token_secret_id\)/);
});

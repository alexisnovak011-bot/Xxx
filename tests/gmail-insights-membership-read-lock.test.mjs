import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const source=readFileSync(new URL("../supabase/functions/jarvis-gmail-insights/index.ts",import.meta.url),"utf8");
test("all Gmail insights reads run inside one transaction",()=>{const i=source.indexOf("const result=await sql.begin(async(tx:any)=>{");assert.notEqual(i,-1);const block=source.slice(i,source.indexOf("return json({ok:true,...result",i));assert.match(block,/select 1 from public\.business_workspace_members[\s\S]{0,180}for share/i);assert.match(block,/from private\.gmail_integrations[\s\S]{0,220}for share/i);assert.match(block,/from private\.gmail_message_analysis/);});
test("membership lock precedes integration and analytics reads",()=>{const i=source.indexOf("const result=await sql.begin(async(tx:any)=>{");const block=source.slice(i,source.indexOf("return json({ok:true,...result",i));assert.ok(block.indexOf("business_workspace_members")<block.indexOf("private.gmail_integrations"));assert.ok(block.indexOf("private.gmail_integrations")<block.indexOf("private.gmail_message_analysis"));});
test("membership revocation returns 403",()=>{assert.ok(source.includes('message==="workspace_access_denied"'));assert.ok(source.includes('json({error:"workspace_access_denied"},403)'));});
test("disconnected Gmail integration returns 409",()=>{assert.ok(source.includes('message==="gmail_not_connected"'));assert.ok(source.includes('json({error:"gmail_not_connected"},409)'));});
test("read-only endpoint remains GET and does not write",()=>{assert.ok(source.includes('"Access-Control-Allow-Methods":"GET, OPTIONS"'));assert.ok(source.includes('if(req.method!=="GET")'));assert.doesNotMatch(source,/\b(insert into|update\s+private\.|delete from)\b/i);});
test("response remains read-only and returns analytics",()=>{assert.ok(source.includes("Аналитика получена. Данные почты не изменялись."));assert.ok(source.includes("stats:stats[0]??{}"));assert.ok(source.includes("items:rows"));});

test("Gmail insights authentication request has a bounded timeout", () => {
  assert.match(source, /auth\/v1\/user[\s\S]*?AbortSignal\.timeout\(10000\)/);
});

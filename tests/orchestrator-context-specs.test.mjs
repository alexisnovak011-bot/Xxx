import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(
  new URL("../supabase/functions/jarvis-agent-orchestrator/index.ts", import.meta.url),
  "utf8",
);
const start = source.indexOf("const specs=");
assert.notEqual(start, -1, "context specs declaration must exist");
const end = source.indexOf(";", start);
assert.notEqual(end, -1, "context specs declaration must terminate");
const expression = source.slice(start + "const specs=".length, end);
const specs = new Function(`return ${expression}`)();

test("every business context source is an independent three-field tuple", () => {
  assert.ok(specs.length >= 14);
  for (const spec of specs) {
    assert.ok(Array.isArray(spec));
    assert.equal(spec.length, 3);
    assert.ok(spec.every((value) => typeof value === "string" && value.length > 0));
  }
});

test("compliance, tax and privacy context sources are loaded independently", () => {
  const byKey = new Map(specs.map(([key, table, columns]) => [key, { table, columns }]));
  assert.equal(byKey.get("product_compliance")?.table, "business_product_compliance");
  assert.equal(byKey.get("tax_scenarios")?.table, "business_tax_scenarios");
  assert.equal(byKey.get("privacy_activities")?.table, "business_privacy_activities");
  assert.ok(byKey.get("product_compliance")?.columns.includes("readiness_status"));
  assert.ok(byKey.get("tax_scenarios")?.columns.includes("review_status"));
  assert.ok(byKey.get("privacy_activities")?.columns.includes("localization_status"));
});

test("all declared sources have a non-empty table and select list", () => {
  assert.ok(specs.every(([, table, columns]) => table && columns));
});

test("context keys and table names are unique", () => {
  const keys = specs.map(([key]) => key);
  const tables = specs.map(([, table]) => table);
  assert.equal(new Set(keys).size, keys.length);
  assert.equal(new Set(tables).size, tables.length);
});

test("Supabase URL configuration does not shadow the global URL constructor", () => {
  assert.match(source, /const SUPABASE_URL=/);
  assert.match(source, /new URL\(SUPABASE_URL\+/);
  assert.doesNotMatch(source, /const URL=/);
});

test("REST helpers have explicit parameter types and optional request arguments", () => {
  assert.match(source, /async function rest\(path:string,token:string,method:string="GET",body\?:unknown,prefer\?:string\)/);
  assert.match(source, /async function adminRest\(path:string,method:string="GET",body\?:unknown,prefer\?:string\)/);
  assert.match(source, /const AGENTS:Record<string,\[string,string\]>/);
});

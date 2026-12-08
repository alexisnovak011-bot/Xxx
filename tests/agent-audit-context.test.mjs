import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(
  new URL("../supabase/functions/jarvis-workflow-coordinator/index.ts", import.meta.url),
  "utf8",
);
const match = source.match(/function compactRun\(run:any\)\{[\s\S]*?\n\}/);
assert.ok(match, "compactRun must exist");
const executable = match[0].replace("function compactRun(run:any)", "function compactRun(run)");
const compactRun = vm.runInNewContext(`(${executable})`);

test("specialist identity is not replaced by generic workflow stage", () => {
  const finance = compactRun({
    agent_key: "finance_analyst",
    workflow_stage: "specialist",
    status: "completed",
    result_data: { summary: "Финансовый анализ" },
  });
  const supplier = compactRun({
    agent_key: "supplier_scout",
    workflow_stage: "specialist",
    status: "completed",
    result_data: { summary: "Проверка поставщиков" },
  });

  assert.equal(finance.role, "finance_analyst");
  assert.equal(finance.agent_key, "finance_analyst");
  assert.equal(finance.workflow_stage, "specialist");
  assert.equal(supplier.role, "supplier_scout");
  assert.equal(supplier.agent_key, "supplier_scout");
  assert.equal(supplier.workflow_stage, "specialist");
});

test("director and auditor retain both identity and stage", () => {
  const auditor = compactRun({
    agent_key: "auditor",
    workflow_stage: "auditor",
    status: "completed",
    result_data: { audit_verdict: "needs_revision" },
  });
  assert.equal(auditor.role, "auditor");
  assert.equal(auditor.agent_key, "auditor");
  assert.equal(auditor.workflow_stage, "auditor");
  assert.equal(auditor.audit_verdict, "needs_revision");
});

test("missing metadata degrades to explicit unknown labels", () => {
  const item = compactRun({ status: "queued", result_data: {} });
  assert.equal(item.role, "unknown");
  assert.equal(item.agent_key, "unknown");
  assert.equal(item.workflow_stage, "unknown");
});

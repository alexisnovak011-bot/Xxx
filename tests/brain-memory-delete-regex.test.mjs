import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(
  new URL("../supabase/functions/jarvis-brain/index.ts", import.meta.url),
  "utf8",
);

function loadFunction(name) {
  const match = source.match(new RegExp(`function ${name}\\(message: string\\) \\{[\\s\\S]*?\\n\\}`));
  assert.ok(match, `${name} must exist`);
  const js = match[0].replace("(message: string)", "(message)");
  return new Function(`return (${js})`)();
}

const isMemoryDeleteRequest = loadFunction("isMemoryDeleteRequest");
const isMemoryDeleteConfirmation = loadFunction("isMemoryDeleteConfirmation");

test("recognizes Russian memory deletion requests", () => {
  assert.equal(isMemoryDeleteRequest("Удали запись из постоянной памяти"), true);
  assert.equal(isMemoryDeleteRequest("Забудь это из памяти"), true);
  assert.equal(isMemoryDeleteRequest("Удали факт из памяти"), true);
});

test("does not classify unrelated messages as memory deletion", () => {
  assert.equal(isMemoryDeleteRequest("Покажи постоянную память"), false);
  assert.equal(isMemoryDeleteRequest("Удали задачу из календаря"), false);
});

test("recognizes explicit deletion confirmations", () => {
  assert.equal(isMemoryDeleteConfirmation("Подтверждаю удаление"), true);
  assert.equal(isMemoryDeleteConfirmation("Да, подтверждаю удаление."), true);
  assert.equal(isMemoryDeleteConfirmation("Да, удали эту запись"), true);
});

test("does not treat unrelated replies as deletion confirmation", () => {
  assert.equal(isMemoryDeleteConfirmation("Да, продолжай работу"), false);
  assert.equal(isMemoryDeleteConfirmation("Не удаляй"), false);
});

test("durable memory scopes are narrowed to the supported owner/workspace values", () => {
  assert.match(source, /scope: item\.scope === "owner" \? "owner" as const : "workspace" as const/);
});

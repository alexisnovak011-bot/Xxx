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
const memoryDeleteTarget = loadFunction("memoryDeleteTarget");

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

test("extracts a specific memory target while removing the delete command and memory suffix", () => {
  assert.equal(memoryDeleteTarget("Удали факт о Business Jarvis из памяти"), "Business Jarvis");
  assert.equal(memoryDeleteTarget("Удали запись про настройки памяти из постоянной памяти"), "настройки памяти");
});

test("generic delete requests do not become false search targets", () => {
  assert.equal(memoryDeleteTarget("Удали запись из постоянной памяти"), "");
  assert.equal(memoryDeleteTarget("Удали факт из памяти"), "");
  assert.equal(memoryDeleteTarget("Забудь это из памяти"), "");
});

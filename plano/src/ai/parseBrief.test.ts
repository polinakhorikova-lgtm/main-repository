import { test } from "node:test";
import assert from "node:assert/strict";
import { parseBrief } from "./parseBrief.ts";

test("reuses the dictated Russian brief and normalizes units", () => {
  const { roomWidthCm, roomDepthCm, sofaWidthCm, budgetRub, ambiguities } =
    parseBrief("Комната четыре на три метра, диван два метра, нужен рабочий стол, бюджет восемьдесят тысяч");
  assert.deepEqual([roomWidthCm, roomDepthCm, sofaWidthCm, budgetRub], [400, 300, 200, 80000]);
  assert.deepEqual(ambiguities, []);
});

test("handles mixed units, decimal width and grouped rubles", () => {
  const result = parseBrief("Комната 4,2 м × 350 см, диван до 195 см, бюджет 80 000 ₽.");
  assert.deepEqual([result.roomWidthCm, result.roomDepthCm, result.sofaWidthCm, result.budgetRub], [420, 350, 195, 80000]);
  assert.deepEqual(result.ambiguities.map(({ reason }) => reason), ["qualifier"]);
});

test("leaves competing values unresolved and discloses inferred units", () => {
  const result = parseBrief("4 на 3 или 5 на 4, диван 2, бюджет 80000");
  assert.equal(result.roomWidthCm, null);
  assert.deepEqual(result.ambiguities.map(({ reason }) => reason), ["multiple_values", "unit_inferred", "unit_inferred"]);
});

test("never interprets a sofa dimension pair as the room", () => {
  assert.equal(parseBrief("Диван 2 на 1 метр").roomWidthCm, null);
  assert.equal(parseBrief("Комната -4 на 3 метра").roomWidthCm, null);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { groupHistoryByDay } from "../src/utils/historyPresentation.js";
import { buildDailySeries, getMacroDistribution } from "../src/utils/nutritionUtils.js";

test("history grouping uses Rome dates and preserves order and identity", () => {
  const items = [
    { id: 3, consumed_at: "2026-11-30T23:30:00Z" },
    { id: 2, consumed_at: "2026-11-30T20:00:00Z" },
    { id: 1, consumed_at: "2026-11-29T23:30:00Z" },
    { id: 0, consumed_at: null }
  ];
  const groups = groupHistoryByDay(items);
  assert.deepEqual(groups.map(group => group.date), ["2026-12-01", "2026-11-30", null]);
  assert.deepEqual(groups[1].entries, [items[1], items[2]]);
  assert.equal(groups[0].entries[0], items[0]);
  assert.deepEqual(groupHistoryByDay([...items.slice(0,3)].reverse()).map(group => group.date), ["2026-11-30", "2026-12-01"]);
  assert.deepEqual(groupHistoryByDay([]), []);
});

test("chart preserves missing days, explicit zero and unknown nutrition", () => {
  const days = buildDailySeries([
    { date: "2026-11-28", events: 1, kcal: 0 },
    { date: "2026-11-30", events: 1, kcal: null }
  ], "2026-11-28", "2026-11-30");
  assert.deepEqual(days.map(day => day.kcal), [0, null, null]);
  assert.deepEqual(days.map(day => day.hasData), [true, false, true]);
});

test("macro distribution uses energy factors and requires all macros", () => {
  const macros = getMacroDistribution({ protein: 10, carbs: 10, fat: 10 });
  assert.equal(macros[0].energy, 40);
  assert.equal(macros[2].energy, 90);
  assert.ok(Math.abs(macros.reduce((sum, macro) => sum + macro.percentage, 0) - 100) < 1e-8);
  assert.ok(getMacroDistribution({ protein: null, carbs: 10, fat: 10 }).every(m => m.percentage === null));
  assert.ok(getMacroDistribution({ protein: 0, carbs: 0, fat: 0 }).every(m => m.percentage === null));
});

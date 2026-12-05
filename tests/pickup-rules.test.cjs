const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const typescript = require("typescript");

const source = fs.readFileSync(path.join(__dirname, "../lib/utils.ts"), "utf8");
const code = typescript.transpileModule(source, {
  compilerOptions: { module: typescript.ModuleKind.CommonJS },
}).outputText;
const exportsObject = {};
vm.runInNewContext(code, { exports: exportsObject, require, Intl, Date });
const { canOrderForTomorrow, getAvailablePickupDates, getAvailablePickupTimes, getDayOfWeek } = exportsObject;

test("tomorrow closes at 18:00 Stockholm time on Monday", () => {
  const before = new Date("2026-12-07T16:59:59Z");
  const cutoff = new Date("2026-12-07T17:00:00Z");
  const late = new Date("2026-12-07T21:00:00Z");
  assert.equal(canOrderForTomorrow(before), true);
  assert.equal(canOrderForTomorrow(cutoff), false);
  assert.equal(getAvailablePickupDates(2, before).includes("2026-12-08"), true);
  assert.equal(getAvailablePickupDates(2, cutoff).includes("2026-12-08"), false);
  assert.equal(getAvailablePickupDates(2, late).includes("2026-12-08"), false);
});

test("Monday pickup is available before Sunday's cutoff", () => {
  assert.equal(getAvailablePickupDates(2, new Date("2026-12-06T16:59:00Z")).includes("2026-12-07"), true);
  assert.equal(getAvailablePickupDates(2, new Date("2026-12-06T17:00:00Z")).includes("2026-12-07"), false);
});

test("Stockholm daylight saving time and date boundaries are respected", () => {
  assert.equal(canOrderForTomorrow(new Date("2026-07-06T15:59:00Z")), true);
  assert.equal(canOrderForTomorrow(new Date("2026-07-06T16:00:00Z")), false);
  assert.equal(getAvailablePickupDates(1, new Date("2026-07-05T22:30:00Z"))[0], "2026-07-07");
});

test("pickup starts at 08:00 and uses normal weekday and weekend closing times", () => {
  for (const date of ["2026-12-07", "2026-12-08", "2026-12-06", "2026-10-05", "2027-02-17"]) {
    assert.equal(getAvailablePickupTimes(date)[0], "08:00");
    assert.equal(getAvailablePickupTimes(date).includes("07:00"), false);
  }
  assert.equal(getAvailablePickupTimes("2026-12-07").at(-1), "18:00");
  assert.equal(getAvailablePickupTimes("2026-12-06").at(-1), "16:00");
  assert.equal(getDayOfWeek("2026-12-07"), "monday");
});

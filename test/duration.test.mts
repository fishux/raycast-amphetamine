import assert from "node:assert/strict";
import { test } from "node:test";
import { batteryGuardAction } from "../src/battery.ts";
import { formatMinutes, INDEFINITE, parseDuration, parsePresets, parseWhen } from "../src/duration.ts";

// Monday 30 Nov 2026, 3:00 PM.
const NOW = new Date(2026, 10, 30, 15, 0);
const today = (h: number, m = 0) => new Date(2026, 10, 30, h, m);
const tomorrow = (h: number, m = 0) => new Date(2026, 11, 1, h, m);

test("parseWhen reads durations", () => {
  const cases: [string, number][] = [
    ["45", 45],
    ["10 mins", 10],
    ["2hrs", 120],
    ["2.5 hours", 150],
    ["1h30", 90],
    ["1 hr 30", 90],
    ["an hour", 60],
    ["half an hour", 30],
    ["1 hour and 15 minutes", 75],
    ["for 120", 120],
    ["for 1:30", 90],
  ];
  for (const [text, minutes] of cases) assert.deepEqual(parseWhen(text, NOW), { kind: "for", minutes }, text);
});

test("parseWhen reads clock times as the next one", () => {
  const cases: [string, Date][] = [
    ["1159", today(23, 59)],
    ["1159pm", today(23, 59)],
    ["11:59 PM", today(23, 59)],
    ["11.59", today(23, 59)],
    ["930", today(21, 30)],
    ["0930", tomorrow(9, 30)],
    ["1730", today(17, 30)],
    ["120", tomorrow(1, 20)],
    ["1:30", tomorrow(1, 30)],
    ["5 p.m.", today(17, 0)],
    ["9am", tomorrow(9, 0)],
    ["noon", tomorrow(12, 0)],
    ["tomorrow 5pm", tomorrow(17, 0)],
    ["9am tomorrow", tomorrow(9, 0)],
    ["until 5", today(17, 0)],
    ["by 6", today(18, 0)],
  ];
  for (const [text, at] of cases) assert.deepEqual(parseWhen(text, NOW), { kind: "until", at }, text);
  assert.deepEqual(parseWhen("1159", today(9)), { kind: "until", at: today(11, 59) }, "morning picks 11:59 AM");
});

test("parseWhen reads indefinite and rejects junk", () => {
  for (const text of ["∞", "forever", "0"]) assert.deepEqual(parseWhen(text, NOW), { kind: "indefinite" }, text);
  for (const text of ["", "abc", "1h abc", "999", "2400", "13pm", "until 2h", "for 5pm"]) {
    assert.equal(parseWhen(text, NOW), null, text);
  }
});

test("parseDuration keeps numbers and h:mm as durations", () => {
  assert.equal(parseDuration("120"), 120);
  assert.equal(parseDuration("1:30"), 90);
  assert.equal(parseDuration("∞"), INDEFINITE);
  assert.equal(parseDuration("5pm"), null);
});

test("parsePresets keeps order, drops junk and duplicates, and always has Indefinitely", () => {
  const kinds = (input: string) =>
    parsePresets(input, NOW).map((when) => (when.kind === "for" ? when.minutes : when.kind));
  assert.deepEqual(kinds("1h, 3hrs, until 11:59pm, ∞"), [60, 180, "until", "indefinite"]);
  assert.deepEqual(kinds("30, junk, 30m, 15"), [30, 15, "indefinite"]);
  assert.deepEqual(kinds("∞, 1h"), ["indefinite", 60]);
});

test("formatMinutes", () => {
  assert.deepEqual([INDEFINITE, 45, 60, 65, 1500].map(formatMinutes), ["∞", "45m", "1h", "1h 05m", "1d 1h"]);
});

test("batteryGuardAction ends once per discharge", () => {
  const low = "Now drawing from 'Battery Power'\n -InternalBattery-0\t18%; discharging";
  const charging = "Now drawing from 'AC Power'\n -InternalBattery-0\t18%; charging";
  assert.equal(batteryGuardAction("20%", low, true, false), "end");
  assert.equal(batteryGuardAction("20", low, true, true), "none", "already fired");
  assert.equal(batteryGuardAction("15", low, true, false), "none", "above the limit");
  assert.equal(batteryGuardAction("20", low, false, false), "none", "no session");
  assert.equal(batteryGuardAction("20", charging, true, true), "reset");
  assert.equal(batteryGuardAction("", low, true, false), "none", "turned off");
  assert.equal(batteryGuardAction("20", "Now drawing from 'AC Power'", true, false), "none", "desktop Mac");
});

import assert from "node:assert/strict";
import { test } from "node:test";
import {
  formatClockDay,
  formatMinutes,
  INDEFINITE,
  minutesUntil,
  parseClockTime,
  parseDuration,
  parsePresets,
  parseWhen,
  type When,
} from "../src/duration.ts";

test("parseDuration reads minutes, hours and mixed units", () => {
  assert.equal(parseDuration("45"), 45);
  assert.equal(parseDuration("90m"), 90);
  assert.equal(parseDuration("1h"), 60);
  assert.equal(parseDuration("1h30m"), 90);
  assert.equal(parseDuration("1h 30 min"), 90);
  assert.equal(parseDuration("1.5h"), 90);
  assert.equal(parseDuration("2 hours"), 120);
  assert.equal(parseDuration("1 hour and 15 minutes"), 75);
  assert.equal(parseDuration("for 20 mins"), 20);
  assert.equal(parseDuration("1:30"), 90);
  assert.equal(parseDuration("1d"), 1440);
  assert.equal(parseDuration("1h30"), 90);
  assert.equal(parseDuration("1 hr 30"), 90);
  assert.equal(parseDuration("2hrs 15"), 135);
  assert.equal(parseDuration("an hour"), 60);
  assert.equal(parseDuration("half an hour"), 30);
  assert.equal(parseDuration("a quarter hour"), 15);
});

test("parseDuration treats indefinite words as INDEFINITE", () => {
  for (const word of ["∞", "forever", "Indefinitely", "0", "inf"]) assert.equal(parseDuration(word), INDEFINITE);
});

test("parseDuration rejects non-durations", () => {
  for (const text of ["", "abc", "5pm", "17:30x", "1h abc", "-5", "1x", "30m 15", "1h 75"])
    assert.equal(parseDuration(text), null, text);
});

test("parseClockTime picks the next matching time", () => {
  const now = new Date(2026, 9, 23, 15, 0); // 3:00 PM
  const at = (text: string, bare = false) => parseClockTime(text, now, bare);
  assert.deepEqual(at("5pm"), new Date(2026, 9, 23, 17, 0));
  assert.deepEqual(at("5:30 PM"), new Date(2026, 9, 23, 17, 30));
  assert.deepEqual(at("17:30"), new Date(2026, 9, 23, 17, 30));
  assert.deepEqual(at("5:30"), new Date(2026, 9, 23, 17, 30), "no meridiem picks the next 5:30");
  assert.deepEqual(at("9am"), new Date(2026, 9, 24, 9, 0), "past times roll to tomorrow");
  assert.deepEqual(at("until noon"), new Date(2026, 9, 24, 12, 0));
  assert.deepEqual(at("midnight"), new Date(2026, 9, 24, 0, 0));
  assert.deepEqual(at("18"), new Date(2026, 9, 23, 18, 0));
  assert.equal(at("5"), null, "bare hour is a duration unless allowed");
  assert.deepEqual(at("5", true), new Date(2026, 9, 23, 17, 0));
  assert.deepEqual(at("1159pm"), new Date(2026, 9, 23, 23, 59));
  assert.deepEqual(at("0930"), new Date(2026, 9, 24, 9, 30), "leading zero is 24-hour");
  assert.equal(at("13pm"), null);
  assert.equal(at("45m"), null);
});

test("minutesUntil rounds up", () => {
  const now = new Date(2026, 9, 23, 15, 0, 30);
  assert.equal(minutesUntil(new Date(2026, 9, 23, 17, 0), now), 120);
});

test("formatMinutes", () => {
  assert.equal(formatMinutes(INDEFINITE), "∞");
  assert.equal(formatMinutes(45), "45m");
  assert.equal(formatMinutes(60), "1h");
  assert.equal(formatMinutes(65), "1h 05m");
  assert.equal(formatMinutes(1500), "1d 1h");
});

test("parsePresets keeps order, dedupes, skips junk and always ends with Indefinitely", () => {
  const now = new Date(2026, 10, 30, 15, 0);
  const keys = (input: string | undefined) => parsePresets(input, now).map((preset) => preset.key);
  assert.deepEqual(keys("1h, 15m, junk, 60, 30"), ["for:60", "for:15", "for:30", "indefinite"]);
  assert.deepEqual(keys(undefined), ["indefinite"]);
  assert.deepEqual(keys("∞, 1h"), ["indefinite", "for:60"], "Indefinitely stays where it's written");
  assert.deepEqual(keys("90, 1:30"), ["for:90", "indefinite"], "numbers and h:mm stay durations in presets");
});

test("parsePresets reads the default list", () => {
  const now = new Date(2026, 10, 30, 15, 0);
  const presets = parsePresets("1 Hr, 3hrs, Until 11:59PM, Indefinitely", now);
  assert.deepEqual(
    presets.map((preset) => preset.key),
    ["for:60", "for:180", "until:23:59", "indefinite"],
  );
  assert.deepEqual(presets[2].when, { kind: "until", at: new Date(2026, 10, 30, 23, 59) });
  assert.equal(presets[2].subtitle, "for 8h 59m");
  assert.match(presets[2].title, /^Until 11:59/);
  assert.equal(presets[3].title, "Indefinitely");
  assert.equal(parsePresets("until 5", now)[0].key, "until:17:0", "until allows a bare hour");
  assert.equal(parsePresets("5", now)[0].key, "for:5", "a bare number is minutes");
});

// Monday 30 Nov 2026, 3:00 PM.
const NOW = new Date(2026, 10, 30, 15, 0);
const today = (h: number, m = 0) => new Date(2026, 10, 30, h, m);
const tomorrow = (h: number, m = 0) => new Date(2026, 11, 1, h, m);
const forMin = (minutes: number): When => ({ kind: "for", minutes });
const until = (at: Date): When => ({ kind: "until", at });

test("parseWhen: units mean a duration", () => {
  const cases: [string, number][] = [
    ["10 mins", 10],
    ["10mins", 10],
    ["2hrs", 120],
    ["2 hrs", 120],
    ["2h", 120],
    ["2.5 hours", 150],
    ["1h30", 90],
    ["1 hr 30", 90],
    ["1h30m", 90],
    ["an hour", 60],
    ["half an hour", 30],
    ["1 hour and 15 minutes", 75],
  ];
  for (const [text, minutes] of cases) assert.deepEqual(parseWhen(text, NOW), forMin(minutes), text);
});

test("parseWhen: one or two digits are minutes", () => {
  assert.deepEqual(parseWhen("45", NOW), forMin(45));
  assert.deepEqual(parseWhen("90", NOW), forMin(90));
  assert.deepEqual(parseWhen("5", NOW), forMin(5));
});

test("parseWhen: three or four digits are the next clock time", () => {
  assert.deepEqual(parseWhen("1159", NOW), until(today(23, 59)), "next 11:59 is tonight");
  assert.deepEqual(parseWhen("930", NOW), until(today(21, 30)));
  assert.deepEqual(parseWhen("0930", NOW), until(tomorrow(9, 30)), "leading zero is 24-hour");
  assert.deepEqual(parseWhen("1730", NOW), until(today(17, 30)));
  assert.deepEqual(parseWhen("120", NOW), until(tomorrow(1, 20)));
  assert.deepEqual(parseWhen("1159", new Date(2026, 10, 30, 9, 0)), until(today(11, 59)), "morning picks 11:59 AM");
  for (const text of ["999", "1260", "2400"]) assert.equal(parseWhen(text, NOW), null, text);
});

test("parseWhen: time markers mean a clock time", () => {
  const cases: [string, Date][] = [
    ["1159pm", today(23, 59)],
    ["1159p", today(23, 59)],
    ["1159 pm", today(23, 59)],
    ["11:59 PM", today(23, 59)],
    ["11:59", today(23, 59)],
    ["11.59", today(23, 59)],
    ["1:30", tomorrow(1, 30)],
    ["5pm", today(17, 0)],
    ["5 p.m.", today(17, 0)],
    ["9am", tomorrow(9, 0)],
    ["noon", tomorrow(12, 0)],
    ["midnight", tomorrow(0, 0)],
    ["tomorrow 9am", tomorrow(9, 0)],
    ["9am tomorrow", tomorrow(9, 0)],
    ["tomorrow 5pm", tomorrow(17, 0)],
    ["tomorrow 9", tomorrow(9, 0)],
  ];
  for (const [text, at] of cases) assert.deepEqual(parseWhen(text, NOW), until(at), text);
});

test("parseWhen: prefixes force the reading", () => {
  assert.deepEqual(parseWhen("until 5", NOW), until(today(17, 0)), "bare hour is a time after until");
  assert.deepEqual(parseWhen("till 1159", NOW), until(today(23, 59)));
  assert.deepEqual(parseWhen("by 6", NOW), until(today(18, 0)));
  assert.deepEqual(parseWhen("at 1730", NOW), until(today(17, 30)));
  assert.deepEqual(parseWhen("for 1:30", NOW), forMin(90), "for keeps the old h:mm duration");
  assert.deepEqual(parseWhen("for 120", NOW), forMin(120), "for keeps big numbers as minutes");
});

test("parseWhen: indefinite and junk", () => {
  for (const text of ["∞", "forever", "0", "Indefinitely"])
    assert.deepEqual(parseWhen(text, NOW), { kind: "indefinite" });
  for (const text of ["", "abc", "1h abc", "25pm", "13pm", "for 5pm", "until 2h"]) {
    assert.equal(parseWhen(text, NOW), null, text);
  }
});

test("formatClockDay names tomorrow and later days", () => {
  assert.match(formatClockDay(tomorrow(9, 0), NOW), / tomorrow$/);
  assert.doesNotMatch(formatClockDay(today(17, 0), NOW), /tomorrow/);
  assert.match(formatClockDay(new Date(2026, 11, 3, 9, 0), NOW), /^Thu /);
});

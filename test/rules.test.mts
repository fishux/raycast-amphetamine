import assert from "node:assert/strict";
import { test } from "node:test";
import { batteryGuardAction, extendedMinutes, parseBattery, parseBatteryThreshold, pickDisplay } from "../src/rules.ts";

test("pickDisplay prefers the explicit choice, then the preference, then Amphetamine", async () => {
  const allows = async () => true;
  const prevents = async () => false;
  assert.equal(await pickDisplay("on", "sleep", allows), "on");
  assert.equal(await pickDisplay(undefined, "sleep", prevents), "sleep");
  assert.equal(await pickDisplay(undefined, "amphetamine", allows), "sleep");
  assert.equal(await pickDisplay("", "amphetamine", prevents), "on");
});

test("pickDisplay only asks Amphetamine when needed", async () => {
  let asked = false;
  await pickDisplay(undefined, "on", async () => ((asked = true), true));
  assert.equal(asked, false);
});

test("extendedMinutes rounds the remainder up", () => {
  assert.equal(extendedMinutes(61, 15), 17);
  assert.equal(extendedMinutes(3600, 60), 120);
  assert.equal(extendedMinutes(1, 30), 31);
  assert.equal(extendedMinutes(-5, 30), 30);
});

test("parseBatteryThreshold accepts percentages and rejects junk", () => {
  assert.equal(parseBatteryThreshold("20"), 20);
  assert.equal(parseBatteryThreshold(" 15 % "), 15);
  for (const text of [undefined, "", "  ", "abc", "0", "-5", "150"]) {
    assert.equal(parseBatteryThreshold(text), undefined, String(text));
  }
});

test("parseBattery reads pmset output", () => {
  const onBattery = "Now drawing from 'Battery Power'\n -InternalBattery-0 (id=123)\t18%; discharging; 1:05 remaining";
  const onAC = "Now drawing from 'AC Power'\n -InternalBattery-0 (id=123)\t95%; charging";
  assert.deepEqual(parseBattery(onBattery), { onBattery: true, percent: 18 });
  assert.deepEqual(parseBattery(onAC), { onBattery: false, percent: 95 });
  assert.equal(parseBattery("Now drawing from 'AC Power'"), undefined, "desktop Mac");
});

test("batteryGuardAction ends once per discharge", () => {
  const low = { onBattery: true, percent: 10 };
  const base = { limit: 20, battery: low, sessionActive: true, alreadyFired: false };
  assert.equal(batteryGuardAction(base), "end");
  assert.equal(batteryGuardAction({ ...base, alreadyFired: true }), "none");
  assert.equal(batteryGuardAction({ ...base, sessionActive: false }), "none");
  assert.equal(batteryGuardAction({ ...base, battery: { onBattery: true, percent: 20 } }), "end", "at the limit");
  assert.equal(batteryGuardAction({ ...base, battery: { onBattery: true, percent: 21 } }), "none");
  assert.equal(batteryGuardAction({ ...base, battery: { onBattery: false, percent: 10 } }), "reset");
  assert.equal(batteryGuardAction({ ...base, limit: undefined }), "none");
  assert.equal(batteryGuardAction({ ...base, battery: undefined }), "none");
});

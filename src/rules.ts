// Pure decision logic behind session.ts and the menu bar. No imports, so `npm test` can run it under plain Node.

export type DisplayChoice = "on" | "sleep";

/**
 * The display setting a new session should use: an explicit choice, else the extension preference,
 * else Amphetamine's own "Allow Display Sleep" setting.
 */
export function pickDisplay(
  choice: string | undefined,
  preference: string | undefined,
  amphetamineAllowsSleep: () => Promise<boolean>,
): Promise<DisplayChoice> {
  if (choice === "on" || choice === "sleep") return Promise.resolve(choice);
  if (preference === "on" || preference === "sleep") return Promise.resolve(preference);
  return amphetamineAllowsSleep().then((allows) => (allows ? "sleep" : "on"));
}

/** Total minutes for a restarted session: what's left, rounded up so no time is lost, plus what's added. */
export function extendedMinutes(secondsRemaining: number, add: number): number {
  return Math.ceil(Math.max(0, secondsRemaining) / 60) + add;
}

/** The low-battery threshold preference ("20" or "20%") as a percentage, or undefined when it's off or invalid. */
export function parseBatteryThreshold(text: string | undefined): number | undefined {
  const trimmed = text?.trim().replace(/\s*%$/, "");
  if (!trimmed) return undefined;
  const limit = Number(trimmed);
  return Number.isFinite(limit) && limit > 0 && limit <= 100 ? limit : undefined;
}

export interface Battery {
  onBattery: boolean;
  percent: number;
}

/** Reads `pmset -g batt` output. Undefined on a Mac without a battery. */
export function parseBattery(pmsetOutput: string): Battery | undefined {
  const percent = /(\d+)%/.exec(pmsetOutput);
  if (!percent) return undefined;
  return { onBattery: pmsetOutput.includes("'Battery Power'"), percent: Number(percent[1]) };
}

/**
 * What the low-battery guard should do. It ends a session once per discharge, so a session the user
 * restarts afterwards survives until the Mac has been back on power ("reset" clears the fired flag).
 */
export function batteryGuardAction(input: {
  limit: number | undefined;
  battery: Battery | undefined;
  sessionActive: boolean;
  alreadyFired: boolean;
}): "none" | "reset" | "end" {
  const { limit, battery, sessionActive, alreadyFired } = input;
  if (limit === undefined || !battery) return "none";
  if (!battery.onBattery) return "reset";
  if (!sessionActive || alreadyFired || battery.percent > limit) return "none";
  return "end";
}

import { parseClockTime } from "../duration";
import { startFor, startUntil } from "../session";

type Input = {
  /** How long to keep the Mac awake, in minutes. Use 0 for no time limit. Omit when `until` is given. */
  minutes?: number;
  /** A clock time to stay awake until, such as "17:30" or "5pm". Takes precedence over `minutes`. */
  until?: string;
  /** Omit to use the user's default (normally: display may sleep). False only if they ask to keep the screen on. */
  allowDisplaySleep?: boolean;
};

/** Starts an Amphetamine session that keeps the Mac awake, replacing any current session. */
export default async function tool(input: Input) {
  const display = input.allowDisplaySleep === undefined ? undefined : input.allowDisplaySleep ? "sleep" : "on";
  if (input.until) {
    const target = parseClockTime(input.until, new Date(), true);
    if (!target) throw new Error(`"${input.until}" isn't a clock time. Use a form like 17:30 or 5pm.`);
    return startUntil(target, display);
  }
  if (input.minutes === undefined) return startFor(undefined, display);
  // Reject rather than clamp: clamping a negative to 0 would silently mean "no time limit".
  if (!Number.isFinite(input.minutes) || input.minutes < 0) {
    throw new Error("minutes must be 0 (no time limit) or a positive number");
  }
  // Only an explicit 0 means indefinite; a fraction like 0.3 rounds up to 1 minute.
  const minutes = input.minutes === 0 ? 0 : Math.max(1, Math.round(input.minutes));
  return startFor(minutes, display);
}

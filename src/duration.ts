// Pure parsing and formatting helpers. No Raycast imports, so `npm test` can run them under plain Node.

/** Minutes value that means "no time limit" (Amphetamine's infinite session). */
export const INDEFINITE = 0;

const INDEFINITE_WORDS = new Set(["0", "∞", "inf", "infinite", "indefinite", "indefinitely", "forever", "always"]);

const UNIT_MINUTES: Record<string, number> = {
  m: 1,
  min: 1,
  mins: 1,
  minute: 1,
  minutes: 1,
  h: 60,
  hr: 60,
  hrs: 60,
  hour: 60,
  hours: 60,
  d: 1440,
  day: 1440,
  days: 1440,
};

const UNTIL = /^(?:until|till|til|by|at) /;

function normalize(input: string): string {
  return input.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Parses text that can only be a duration (Extend Session, Default Duration) into whole minutes:
 * "45", "1:30", "90m", "1h30", "2 hours", "an hour", or INDEFINITE (0) for "∞". Null if it isn't one.
 */
export function parseDuration(input: string): number | null {
  const text = normalize(input);
  if (INDEFINITE_WORDS.has(text)) return INDEFINITE;
  const clock = /^(\d+):([0-5]\d)$/.exec(text);
  if (clock) return positive(Number(clock[1]) * 60 + Number(clock[2]));
  if (/^\d+(\.\d+)?$/.test(text)) return positive(Math.round(Number(text)));
  return parseUnits(text);
}

/** Durations written with units: "2hrs", "1 hour and 15 minutes", "an hour", "half an hour", "1h30". */
function parseUnits(input: string): number | null {
  const text = input
    .replace(/\b(?:a |an )?half (?:an? )?(?:hour|hr)\b/g, "30m")
    .replace(/\b(?:a )?quarter (?:of an? )?(?:hour|hr)\b/g, "15m")
    .replace(/\b(?:an?|one) (?=[a-z])/g, "1 ");

  const token = /(\d+(?:\.\d+)?)\s*([a-z]+)\s*(?:and\s*|,\s*)?/g;
  let total = 0;
  let consumed = 0;
  let lastUnit = 0;
  let match: RegExpExecArray | null;
  while ((match = token.exec(text)) !== null) {
    if (match.index !== consumed) return null;
    const unit = UNIT_MINUTES[match[2]];
    if (unit === undefined) return null;
    total += Number(match[1]) * unit;
    lastUnit = unit;
    consumed = token.lastIndex;
  }
  if (consumed === 0) return null;
  // A trailing bare number after hours is minutes: "1h30", "2 hrs 15".
  const rest = text.slice(consumed);
  if (rest) {
    if (lastUnit !== 60 || !/^\d{1,2}$/.test(rest) || Number(rest) > 59) return null;
    total += Number(rest);
  }
  return positive(Math.round(total));
}

function positive(minutes: number): number | null {
  return Number.isFinite(minutes) && minutes > 0 ? minutes : null;
}

/**
 * Parses a clock time into the next Date at that time: "5pm", "1159pm", "11:59", "1159", "noon", with an
 * optional "tomorrow". Without am/pm it picks whichever of AM or PM comes next; a leading zero ("0930")
 * is 24-hour. A bare hour ("5") only counts with `allowBareHour`, since elsewhere it means minutes.
 */
export function parseClockTime(input: string, now: Date = new Date(), allowBareHour = false): Date | null {
  const day = /^(tomorrow (?:at )?)?(.+?)( tomorrow)?$/.exec(normalize(input).replace(UNTIL, ""));
  if (!day) return null;
  const tomorrow = Boolean(day[1] || day[3]);
  let text = day[2];
  text = text.replace(/([ap])\.m\.?$/, "$1m");

  let candidates: number[];
  let minutes = 0;
  if (text === "noon") {
    candidates = [12];
  } else if (text === "midnight") {
    candidates = [0];
  } else {
    // "5", "5:30", "5.30", "530", "1159" with an optional am/pm.
    const match = /^(?:(\d{1,2})(?:[:.](\d{2}))?|(\d{1,2})(\d{2}))\s*(am|pm|a|p)?$/.exec(text);
    if (!match) return null;
    const hourText = match[1] ?? match[3];
    const hours = Number(hourText);
    const minuteText = match[2] ?? match[4];
    minutes = minuteText ? Number(minuteText) : 0;
    const meridiem = match[5]?.[0];
    if (minutes > 59) return null;
    if (meridiem) {
      if (hours < 1 || hours > 12) return null;
      candidates = [(hours % 12) + (meridiem === "p" ? 12 : 0)];
    } else {
      if (hours > 23) return null;
      if (!minuteText && !allowBareHour && !tomorrow && hours < 13) return null;
      // A leading zero ("09:30", "0930") reads as 24-hour time, so it means the morning.
      const twentyFourHour = hourText.length === 2 && hourText.startsWith("0");
      candidates = hours >= 1 && hours <= 12 && !twentyFourHour ? [hours % 12, (hours % 12) + 12] : [hours];
    }
  }

  const next = candidates.map((hours) => {
    const target = new Date(now);
    if (tomorrow) target.setDate(target.getDate() + 1);
    target.setHours(hours, minutes, 0, 0);
    if (!tomorrow && target.getTime() <= now.getTime()) target.setDate(target.getDate() + 1);
    return target;
  });
  return next.reduce((a, b) => (a.getTime() <= b.getTime() ? a : b));
}

export type When = { kind: "for"; minutes: number } | { kind: "until"; at: Date } | { kind: "indefinite" };

/**
 * Decides whether typed text means "for" or "until". "for …" and "until …" force a reading; otherwise
 * forever words → indefinite, 1–2 digits → minutes, a unit → duration, anything else → clock time
 * (am/pm, noon, tomorrow, "11:59", or 3–4 digits like "1159"). Null when it's neither.
 */
export function parseWhen(input: string, now: Date = new Date()): When | null {
  const text = normalize(input);
  const forced = /^for (.+)$/.exec(text);
  if (forced) return durationWhen(parseDuration(forced[1]));
  if (UNTIL.test(text)) return untilWhen(parseClockTime(text, now, true));
  if (INDEFINITE_WORDS.has(text)) return { kind: "indefinite" };
  if (/^\d{1,2}$/.test(text)) return durationWhen(positive(Number(text)));
  const minutes = /[a-z]/.test(text) ? parseUnits(text) : null;
  return minutes !== null ? { kind: "for", minutes } : untilWhen(parseClockTime(text, now));
}

function durationWhen(minutes: number | null): When | null {
  if (minutes === null) return null;
  return minutes === INDEFINITE ? { kind: "indefinite" } : { kind: "for", minutes };
}

function untilWhen(at: Date | null): When | null {
  return at ? { kind: "until", at } : null;
}

/** Whole minutes from now until a future date, rounded up so the session never ends early. */
export function minutesUntil(target: Date, now: Date = new Date()): number {
  return Math.max(1, Math.ceil((target.getTime() - now.getTime()) / 60000));
}

/** "45m", "1h 05m", "2d 3h", or "∞" for INDEFINITE. */
export function formatMinutes(minutes: number): string {
  if (minutes === INDEFINITE) return "∞";
  if (minutes < 60) return `${minutes}m`;
  if (minutes < 1440) {
    const m = minutes % 60;
    return m ? `${Math.floor(minutes / 60)}h ${String(m).padStart(2, "0")}m` : `${minutes / 60}h`;
  }
  const h = Math.floor((minutes % 1440) / 60);
  return h ? `${Math.floor(minutes / 1440)}d ${h}h` : `${minutes / 1440}d`;
}

/** Formats Amphetamine's remaining seconds, rounding up so "0m" never shows for a live session. */
export function formatSeconds(seconds: number): string {
  return formatMinutes(Math.max(1, Math.ceil(seconds / 60)));
}

function formatClock(date: Date): string {
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

/** "5:30 PM", "9:00 AM tomorrow", or "Wed 9:00 AM" for anything further out. */
export function formatClockDay(date: Date, now: Date = new Date()): string {
  const days = Math.round((startOfDay(date) - startOfDay(now)) / 86400000);
  if (days === 0) return formatClock(date);
  if (days === 1) return `${formatClock(date)} tomorrow`;
  return `${date.toLocaleDateString([], { weekday: "short" })} ${formatClock(date)}`;
}

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/** A list row for a When: "2h" · "until 5:00 PM", "Until 11:59 PM" · "for 8h 59m", "Indefinitely". */
export function describeWhen(when: When, now: Date = new Date()): { title: string; subtitle: string } {
  if (when.kind === "indefinite") return { title: "Indefinitely", subtitle: "until you end it" };
  if (when.kind === "until") {
    return {
      title: `Until ${formatClockDay(when.at, now)}`,
      subtitle: `for ${formatMinutes(minutesUntil(when.at, now))}`,
    };
  }
  const ends = new Date(now.getTime() + when.minutes * 60000);
  return { title: formatMinutes(when.minutes), subtitle: `until ${formatClockDay(ends, now)}` };
}

/**
 * The comma-separated presets preference, read with the same rules as `awake`, in the order written.
 * Junk and duplicates are dropped, and Indefinitely is always included (at the end unless placed).
 */
export function parsePresets(input: string | undefined, now: Date = new Date()): When[] {
  const presets = new Map<string, When>();
  for (const part of `${input ?? ""},∞`.split(",")) {
    const when = parseWhen(part, now);
    if (when) presets.set(when.kind === "until" ? `until ${when.at.getTime()}` : JSON.stringify(when), when);
  }
  return [...presets.values()];
}

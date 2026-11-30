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

/** Lowercases, trims, and collapses whitespace. */
function normalize(input: string): string {
  return input.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Parses a human duration into whole minutes, for places where only a duration makes sense
 * (Extend Session, presets, the Default Duration preference).
 * Accepts "45", "90m", "1h30m", "1h30", "1 hr 30", "1.5h", "2 hours", "an hour", "half an hour", "1:30"
 * and indefinite words ("∞", "forever"). Returns INDEFINITE (0) for no time limit, or null when the
 * text isn't a duration. To read text that may be a duration or a clock time, use parseWhen.
 */
export function parseDuration(input: string): number | null {
  const text = normalize(input).replace(/^for /, "");
  if (!text) return null;
  if (INDEFINITE_WORDS.has(text)) return INDEFINITE;

  // "1:30" means hours:minutes.
  const clock = /^(\d+):([0-5]\d)$/.exec(text);
  if (clock) return positive(Number(clock[1]) * 60 + Number(clock[2]));

  // A bare number is minutes, matching the original Amphetamine script command.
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
 * Parses a clock time into the next Date at that time. Accepts "17:30", "5pm", "5:30 pm", "1159pm",
 * "1159", "0930", "11.59", "noon", "midnight", and a "tomorrow" or "today" before or after it.
 * Without am/pm, "5:30" or "1159" means whichever of AM or PM comes next, while a leading zero
 * ("09:30", "0930") is 24-hour time. A bare hour like "5" is only
 * accepted with `allowBareHour`, since elsewhere it reads as a duration in minutes.
 * Returns null when the text isn't a time.
 */
export function parseClockTime(input: string, now: Date = new Date(), allowBareHour = false): Date | null {
  let text = normalize(input).replace(/^(?:until|till|til|by|at) /, "");
  let tomorrow = false;
  const day = /^(today|tomorrow|tmrw|tmr) (?:at )?(.+)$/.exec(text) ?? /^(.+?) (today|tomorrow|tmrw|tmr)$/.exec(text);
  if (day) {
    const [word, rest] = day[1].match(/^(today|tomorrow|tmrw|tmr)$/) ? [day[1], day[2]] : [day[2], day[1]];
    tomorrow = word !== "today";
    text = rest;
  }
  text = text.replace(/([ap])\.m\.?$/, "$1m");

  let candidates: number[];
  let minutes = 0;
  if (text === "noon" || text === "midday") {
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

/** What a start command should do: stay awake for some minutes, until a time, or with no time limit. */
export type When = { kind: "for"; minutes: number } | { kind: "until"; at: Date } | { kind: "indefinite" };

/**
 * Reads what someone typed after "awake" and decides between "for" and "until":
 * 1. "for …" forces a duration and "until/till/by/at …" forces a clock time.
 * 2. Indefinite words ("∞", "forever", "0") mean no time limit.
 * 3. A unit means a duration: "10 mins", "2hrs", "1h30", "an hour".
 * 4. A time marker means a clock time: am/pm, noon, midnight, tomorrow, "11:59", "11.59".
 * 5. Three or four digits are a clock time: "1159", "930", "0930", "1730".
 * 6. One or two digits are minutes: "45", "90".
 * Returns null when the text is neither.
 */
export function parseWhen(input: string, now: Date = new Date()): When | null {
  const text = normalize(input);
  if (!text) return null;

  const forced = /^for (.+)$/.exec(text);
  if (forced) return durationWhen(parseDuration(forced[1]));
  if (/^(?:until|till|til|by|at) /.test(text)) return untilWhen(parseClockTime(text, now, true));

  if (INDEFINITE_WORDS.has(text)) return { kind: "indefinite" };
  if (/^\d{1,2}$/.test(text)) return durationWhen(positive(Number(text)));

  if (/[a-z]/.test(text)) {
    const minutes = parseUnits(text);
    if (minutes !== null) return { kind: "for", minutes };
  }
  return untilWhen(parseClockTime(text, now));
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

/** "5:30 PM" style, in the user's locale. */
export function formatClock(date: Date): string {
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

export interface Preset {
  key: string;
  title: string;
  subtitle: string;
  keywords: string[];
  when: When;
}

/**
 * Parses the comma-separated presets preference into list items, in the order written.
 * Each entry is a duration ("1h", "3hrs", "90"), a clock time ("until 11:59pm", "11:59pm", "noon"),
 * or "∞" for no time limit. Durations are tried first, so "90" and "1:30" stay durations here; write
 * times with am/pm or "until". Junk and duplicates are dropped, and Indefinitely is added at the end
 * when the list doesn't have it, so it's always there.
 */
export function parsePresets(input: string | undefined, now: Date = new Date()): Preset[] {
  const presets = new Map<string, Preset>();
  const add = (preset: Preset) => presets.has(preset.key) || presets.set(preset.key, preset);
  for (const part of (input ?? "").split(",")) {
    const text = part.trim();
    if (!text) continue;
    const minutes = parseDuration(text);
    if (minutes === INDEFINITE) {
      add(indefinitePreset());
    } else if (minutes !== null) {
      add({
        key: `for:${minutes}`,
        title: formatMinutes(minutes),
        subtitle: `until ${formatClockDay(new Date(now.getTime() + minutes * 60000), now)}`,
        keywords: [String(minutes), `${minutes}m`],
        when: { kind: "for", minutes },
      });
    } else {
      const at = parseClockTime(text, now, /^(?:until|till|til|by|at)\s/i.test(text));
      if (!at) continue;
      add({
        key: `until:${at.getHours()}:${at.getMinutes()}`,
        title: `Until ${formatClockDay(at, now)}`,
        subtitle: `for ${formatMinutes(minutesUntil(at, now))}`,
        keywords: ["until", text],
        when: { kind: "until", at },
      });
    }
  }
  add(indefinitePreset());
  return [...presets.values()];
}

function indefinitePreset(): Preset {
  return {
    key: "indefinite",
    title: "Indefinitely",
    subtitle: "until you end it",
    keywords: ["forever", "infinite", "∞"],
    when: { kind: "indefinite" },
  };
}

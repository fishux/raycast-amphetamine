// High-level session operations shared by commands, the menu bar, the list view and AI tools.
// Each returns a short sentence suitable for a HUD or an AI tool result.
import {
  getPreferenceValues,
  launchCommand,
  LaunchType,
  open,
  openExtensionPreferences,
  showHUD,
  showToast,
  Toast,
} from "@raycast/api";
import { showFailureToast } from "@raycast/utils";
import {
  AMPHETAMINE_STORE_URL,
  AmphetamineNotInstalledError,
  endSession,
  getStatus,
  Option,
  readDefaultDisplaySleep,
  setOption,
  startSession,
  Status,
} from "./amphetamine";
import {
  formatClockDay,
  formatMinutes,
  formatSeconds,
  INDEFINITE,
  minutesUntil,
  parseDuration,
  When,
} from "./duration";
import { clearAppWatch } from "./watcher";

export type DisplayChoice = "on" | "sleep";

export function preferences(): ExtensionPreferences {
  return getPreferenceValues<ExtensionPreferences>();
}

/** An explicit display choice, else the preference, else Amphetamine's own setting. */
export async function resolveDisplay(choice?: string): Promise<DisplayChoice> {
  for (const value of [choice, preferences().defaultDisplay]) if (value === "on" || value === "sleep") return value;
  return (await readDefaultDisplaySleep()) ? "sleep" : "on";
}

function displayLabel(display: DisplayChoice): string {
  return display === "sleep" ? "display may sleep" : "display on";
}

/** A preference that can't be read. Shown with a shortcut to the extension's preferences. */
class InvalidPreferenceError extends Error {}

/** The Default Duration preference in minutes, or undefined to use Amphetamine's own default. */
export function defaultMinutes(): number | undefined {
  const text = preferences().defaultDuration?.trim();
  if (!text) return undefined;
  const minutes = parseDuration(text);
  if (minutes === null) {
    throw new InvalidPreferenceError(`Default Duration "${text}" isn't a duration. Try 1h, 45, or ∞`);
  }
  return minutes;
}

export async function startFor(minutes: number | undefined, display?: string): Promise<string> {
  const choice = await resolveDisplay(display);
  await clearAppWatch();
  await startSession(minutes, choice === "sleep");
  await refreshMenuBar();
  if (minutes === undefined) return `☕ Session started · ${displayLabel(choice)}`;
  if (minutes === INDEFINITE) return `☕ Awake indefinitely · ${displayLabel(choice)}`;
  const ends = new Date(Date.now() + minutes * 60000);
  return `☕ Awake for ${formatMinutes(minutes)} (until ${formatClockDay(ends)}) · ${displayLabel(choice)}`;
}

export async function startUntil(target: Date, display?: string): Promise<string> {
  const choice = await resolveDisplay(display);
  await clearAppWatch();
  const minutes = minutesUntil(target);
  await startSession(minutes, choice === "sleep");
  await refreshMenuBar();
  return `☕ Awake until ${formatClockDay(target)} (${formatMinutes(minutes)}) · ${displayLabel(choice)}`;
}

/** Starts what parseWhen or a preset decided. */
export function startWhen(when: When, display?: string): Promise<string> {
  if (when.kind === "until") return startUntil(when.at, display);
  return startFor(when.kind === "for" ? when.minutes : INDEFINITE, display);
}

export async function stop(): Promise<string> {
  const status = await getStatus();
  await clearAppWatch();
  if (!status.active) return "No session to end";
  await endSession();
  await refreshMenuBar();
  return status.kind === "trigger"
    ? "💤 Session ended (its Trigger may start it again)"
    : "💤 Session ended · your Mac can sleep";
}

export async function toggle(): Promise<string> {
  const status = await getStatus();
  return status.active ? stop() : startFor(defaultMinutes());
}

/**
 * Amphetamine can't extend a session, so restart it with the remaining time plus `minutes`, keeping its
 * display and lid-closed settings. With no session running, starts one for `minutes`.
 */
export async function extend(minutes: number): Promise<string> {
  const status = await getStatus();
  if (!status.active) return startFor(minutes);
  switch (status.kind) {
    case "indefinite":
      return "Session already has no time limit";
    case "trigger":
      return "Can't extend a Trigger session. Start a timed one instead";
    case "app-or-date":
      return "Can't extend an app- or time-based session started in Amphetamine";
  }

  const total = Math.ceil(status.secondsRemaining / 60) + minutes;
  await startSession(total, status.displaySleep);
  // A new session takes the closed-display preference, so restore what the old one had.
  if ((await getStatus()).closedDisplay !== status.closedDisplay)
    await setOption("closedDisplay", status.closedDisplay);
  await refreshMenuBar();
  return `➕ Added ${formatMinutes(minutes)} · ${formatMinutes(total)} left`;
}

/** Titles for the UI, and HUD messages for turning each option on and off. */
export const OPTION_TEXT: Record<Option, { title: string; on: string; off: string }> = {
  displaySleep: { title: "Allow Display Sleep", on: "🌙 Display may sleep", off: "🖥️ Display stays on" },
  closedDisplay: {
    title: "Stay Awake with Lid Closed",
    on: "💻 Stays awake with the lid closed",
    off: "💻 Sleeps when the lid closes",
  },
  triggers: { title: "Triggers", on: "▶️ Triggers on", off: "⏸️ Triggers off" },
  driveAlive: { title: "Drive Alive", on: "💾 Drive Alive on", off: "💾 Drive Alive off" },
};

export async function toggleOption(option: Option): Promise<string> {
  const on = !(await getStatus())[option];
  await setOption(option, on);
  await refreshMenuBar();
  return OPTION_TEXT[option][on ? "on" : "off"];
}

/** One-line summary like "Awake · 42m left · display on". */
export function describe(status: Status): string {
  if (!status.running) return "Amphetamine isn't running";
  if (!status.active) return "No active session · your Mac can sleep";
  return `Awake · ${remainingLabel(status)} · ${displayLabel(status.displaySleep ? "sleep" : "on")}`;
}

export function remainingLabel(status: Status): string {
  switch (status.kind) {
    case "timed":
      return `${formatSeconds(status.secondsRemaining)} left`;
    case "indefinite":
      return "no time limit";
    case "trigger":
      return "started by a Trigger";
    case "app-or-date":
      return "until an app quits or a set time";
    default:
      return "idle";
  }
}

/** Re-renders the menu bar command if the user has it enabled. */
export async function refreshMenuBar(): Promise<void> {
  try {
    await launchCommand({ name: "menu-bar", type: LaunchType.Background });
  } catch {
    // The menu bar command is disabled; nothing to refresh.
  }
}

/** Shows the result as a HUD, or a toast when something fails. For no-view commands. */
export async function runWithHUD(action: () => Promise<string>): Promise<void> {
  try {
    await showHUD(await action());
  } catch (error) {
    await showError(error);
  }
}

export async function showError(error: unknown): Promise<void> {
  if (error instanceof AmphetamineNotInstalledError) {
    await showToast({
      style: Toast.Style.Failure,
      title: "Amphetamine isn't installed",
      message: "It's free on the Mac App Store",
      primaryAction: { title: "Open Mac App Store", onAction: () => open(AMPHETAMINE_STORE_URL) },
    });
    return;
  }
  if (error instanceof InvalidPreferenceError) {
    await showToast({
      style: Toast.Style.Failure,
      title: "Check your preferences",
      message: error.message,
      primaryAction: { title: "Open Extension Preferences", onAction: () => openExtensionPreferences() },
    });
    return;
  }
  await showFailureToast(error, { title: "Amphetamine didn't respond" });
}

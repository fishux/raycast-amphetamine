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
  readDefaultDisplaySleepAllowed,
  setClosedDisplayEnabled,
  setDisplaySleepAllowed,
  setDriveAliveEnabled,
  setTriggersEnabled,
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
  type When,
} from "./duration";
import { type DisplayChoice, extendedMinutes, pickDisplay } from "./rules";
import { clearAppWatch } from "./watcher";

export type { DisplayChoice } from "./rules";

export function preferences(): ExtensionPreferences {
  return getPreferenceValues<ExtensionPreferences>();
}

/**
 * The display choice to use: an explicit one, else the extension preference, which by default
 * follows Amphetamine's own "Allow Display Sleep" setting.
 */
export function resolveDisplay(choice?: string): Promise<DisplayChoice> {
  return pickDisplay(choice, preferences().defaultDisplay, readDefaultDisplaySleepAllowed);
}

function displayLabel(display: DisplayChoice): string {
  return display === "sleep" ? "display may sleep" : "display on";
}

/** A preference the user typed that can't be read. Shown with a shortcut to the extension's preferences. */
export class InvalidPreferenceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidPreferenceError";
  }
}

/**
 * The default duration preference in minutes, or undefined to defer to Amphetamine's own default.
 * Throws InvalidPreferenceError for text that isn't a duration, rather than silently ignoring it.
 */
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

/** Starts whatever parseWhen or a preset decided: for some minutes, until a time, or indefinitely. */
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
 * Adds time to a timed session by restarting it with the combined duration, keeping its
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

  const total = extendedMinutes(status.secondsRemaining, minutes);
  await startSession(total, status.displaySleepAllowed);
  // A new session takes the closed-display preference, so restore what the old one had.
  const after = await getStatus();
  if (after.closedDisplayEnabled !== status.closedDisplayEnabled) {
    await setClosedDisplayEnabled(status.closedDisplayEnabled);
  }
  await refreshMenuBar();
  return `➕ Added ${formatMinutes(minutes)} · ${formatMinutes(total)} left`;
}

export async function toggleDisplaySleep(): Promise<string> {
  const status = await getStatus();
  const allow = !status.displaySleepAllowed;
  await setDisplaySleepAllowed(allow);
  await refreshMenuBar();
  const scope = status.active ? "this session" : "future sessions";
  return allow ? `🌙 Display may sleep for ${scope}` : `🖥️ Display stays on for ${scope}`;
}

export async function toggleClosedDisplay(): Promise<string> {
  const status = await getStatus();
  const enable = !status.closedDisplayEnabled;
  await setClosedDisplayEnabled(enable);
  await refreshMenuBar();
  const scope = status.active ? "this session" : "future sessions";
  return enable ? `💻 Stays awake with the lid closed for ${scope}` : `💻 Sleeps when the lid closes for ${scope}`;
}

export async function toggleTriggers(): Promise<string> {
  const status = await getStatus();
  await setTriggersEnabled(!status.triggersEnabled);
  await refreshMenuBar();
  return status.triggersEnabled ? "⏸️ Triggers turned off" : "▶️ Triggers turned on";
}

export async function toggleDriveAlive(): Promise<string> {
  const status = await getStatus();
  await setDriveAliveEnabled(!status.driveAliveEnabled);
  await refreshMenuBar();
  return status.driveAliveEnabled ? "💾 Drive Alive turned off" : "💾 Drive Alive turned on";
}

/** One-line summary like "Awake · 42m left · display on". */
export function describe(status: Status): string {
  if (!status.running) return "Amphetamine isn't running";
  if (!status.active) return "No active session · your Mac can sleep";
  const display = status.displaySleepAllowed ? "display may sleep" : "display on";
  return `Awake · ${remainingLabel(status)} · ${display}`;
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

/** Shows `message` as a HUD, or a helpful toast when something fails. For no-view commands. */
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

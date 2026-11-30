// Thin wrapper over Amphetamine's AppleScript dictionary (Amphetamine 5.x).
import { getApplications } from "@raycast/api";
import { runAppleScript } from "@raycast/utils";
import { execFile } from "child_process";
import { promisify } from "util";
import { INDEFINITE } from "./duration";

export const AMPHETAMINE_BUNDLE_ID = "com.if.Amphetamine";
export const AMPHETAMINE_STORE_URL = "https://apps.apple.com/app/amphetamine/id937984704";

const TELL = `tell application id "${AMPHETAMINE_BUNDLE_ID}"`;

/** Session settings that can be switched on or off, with the AppleScript getter and on/off commands. */
const OPTION_SCRIPTS = {
  displaySleep: ["display sleep allowed", "allow display sleep", "prevent display sleep"],
  closedDisplay: ["closed display mode enabled", "enable closed display mode", "disable closed display mode"],
  triggers: ["Triggers are enabled", "enable Triggers", "disable Triggers"],
  driveAlive: ["Drive Alive is enabled", "enable Drive Alive", "disable Drive Alive"],
} as const;

export type Option = keyof typeof OPTION_SCRIPTS;
export const OPTIONS = Object.keys(OPTION_SCRIPTS) as Option[];

export type SessionKind = "none" | "timed" | "indefinite" | "trigger" | "app-or-date";

export interface Status extends Record<Option, boolean> {
  /** Amphetamine itself is running. When false, every other field is a default. */
  running: boolean;
  active: boolean;
  kind: SessionKind;
  /** Seconds left in a timed session, otherwise 0. */
  secondsRemaining: number;
}

const NOT_RUNNING: Status = {
  running: false,
  active: false,
  kind: "none",
  secondsRemaining: 0,
  displaySleep: false,
  closedDisplay: false,
  triggers: false,
  driveAlive: false,
};

export class AmphetamineNotInstalledError extends Error {
  constructor() {
    super("Amphetamine isn't installed. Get it free from the Mac App Store.");
  }
}

async function run(script: string): Promise<string> {
  try {
    return await runAppleScript(script);
  } catch (error) {
    const apps = await getApplications();
    if (!apps.some((app) => app.bundleId === AMPHETAMINE_BUNDLE_ID)) throw new AmphetamineNotInstalledError();
    throw error;
  }
}

/** `session time remaining` is seconds, or a code: 0 indefinite, -1 Trigger, -2 app or date, -3 none. */
function kindFor(active: boolean, remaining: number): SessionKind {
  if (!active || remaining === -3) return "none";
  if (remaining === 0) return "indefinite";
  if (remaining === -1) return "trigger";
  if (remaining === -2) return "app-or-date";
  return "timed";
}

/** Reads the whole state in one AppleScript call. Doesn't launch Amphetamine if it isn't running. */
export async function getStatus(): Promise<Status> {
  const getters = OPTIONS.map((option) => OPTION_SCRIPTS[option][0]).join(", ");
  const output = await run(`
    if application id "${AMPHETAMINE_BUNDLE_ID}" is not running then return "not-running"
    ${TELL} to set fields to {session is active, session time remaining, ${getters}}
    set AppleScript's text item delimiters to tab
    return fields as text
  `);
  if (output.trim() === "not-running") return NOT_RUNNING;

  const [active, remaining, ...options] = output.trim().split("\t");
  const kind = kindFor(active === "true", Number(remaining));
  const status: Status = { ...NOT_RUNNING, running: true, active: active === "true", kind };
  if (kind === "timed") status.secondsRemaining = Number(remaining);
  OPTIONS.forEach((option, i) => (status[option] = options[i] === "true"));
  return status;
}

/**
 * Starts a new session, replacing any current one. `minutes` undefined uses Amphetamine's default
 * duration; INDEFINITE (0) means no time limit.
 */
export async function startSession(minutes: number | undefined, displaySleep: boolean): Promise<void> {
  if (minutes === undefined) {
    await run(`${TELL}
      start new session
      ${OPTION_SCRIPTS.displaySleep[displaySleep ? 1 : 2]}
    end tell`);
    return;
  }
  const duration = minutes === INDEFINITE ? "duration:0, interval:0" : `duration:${minutes}, interval:minutes`;
  await run(`${TELL} to start new session with options {${duration}, displaySleepAllowed:${displaySleep}}`);
}

export async function endSession(): Promise<void> {
  await run(`${TELL} to end session`);
}

/** Enabling closed-display mode may show Amphetamine's one-time warning dialog. */
export async function setOption(option: Option, on: boolean): Promise<void> {
  await run(`${TELL} to ${OPTION_SCRIPTS[option][on ? 1 : 2]}`);
}

/**
 * Amphetamine's "Allow Display Sleep" preference. AppleScript only reports it while no session is
 * running, so read the preference file first.
 */
export async function readDefaultDisplaySleep(): Promise<boolean> {
  try {
    const { stdout } = await promisify(execFile)("/usr/bin/defaults", [
      "read",
      AMPHETAMINE_BUNDLE_ID,
      "Allow Display Sleep",
    ]);
    return stdout.trim() === "1";
  } catch {
    return (await run(`${TELL} to return {session is active, display sleep allowed}`)).trim() === "false, true";
  }
}

/** Opens (and if needed launches) Amphetamine, wherever it's installed. */
export async function openAmphetamine(): Promise<void> {
  try {
    await promisify(execFile)("/usr/bin/open", ["-b", AMPHETAMINE_BUNDLE_ID]);
  } catch {
    throw new AmphetamineNotInstalledError();
  }
}

import {
  Color,
  environment,
  getPreferenceValues,
  Icon,
  launchCommand,
  LaunchType,
  LocalStorage,
  MenuBarExtra,
  openCommandPreferences,
  showHUD,
  Keyboard,
} from "@raycast/api";
import { useCachedPromise } from "@raycast/utils";
import { execFile } from "child_process";
import { promisify } from "util";
import { endSession, getStatus, openAmphetamine, OPTIONS, Status } from "./amphetamine";
import { describeWhen, formatClockDay, formatSeconds, parsePresets } from "./duration";
import {
  describe,
  extend,
  preferences,
  remainingLabel,
  OPTION_TEXT,
  showError,
  startWhen,
  stop,
  toggleOption,
} from "./session";
import { batteryGuardAction } from "./battery";
import { AppWatch, clearAppWatch, getAppWatch, watchFor } from "./watcher";

const FIRED_KEY = "batteryGuardFired";

export default function Command() {
  const prefs = getPreferenceValues<Preferences.MenuBar>();
  const { data, isLoading, revalidate } = useCachedPromise(load, [prefs.lowBatteryThreshold], {
    keepPreviousData: true,
  });
  const status = data?.status;

  async function perform(action: () => Promise<string>) {
    try {
      await showHUD(await action());
    } catch (error) {
      await showError(error);
    }
    revalidate();
  }

  if (prefs.hideWhenIdle && !isLoading && !status?.active) return null;

  const presets = parsePresets(preferences().presets);

  return (
    <MenuBarExtra
      isLoading={isLoading}
      icon={status?.active ? { source: Icon.Pill } : { source: Icon.Moon, tintColor: Color.SecondaryText }}
      title={prefs.showCountdown && status ? countdown(status) : undefined}
      tooltip={status ? describe(status) : "Amphetamine"}
    >
      {status && <StatusSection status={status} watch={data?.watch} onStopWatching={() => perform(stopWatching)} />}

      {status?.running === false && (
        <MenuBarExtra.Item
          title="Launch Amphetamine"
          icon={Icon.Power}
          onAction={() => openAmphetamine().catch(showError)}
        />
      )}

      {status?.active && (
        <MenuBarExtra.Section>
          <MenuBarExtra.Item
            title="End Session"
            icon={Icon.Stop}
            shortcut={Keyboard.Shortcut.Common.Remove}
            onAction={() => perform(stop)}
          />
          {status.kind === "timed" && (
            <>
              <MenuBarExtra.Item title="Add 15 Minutes" icon={Icon.Plus} onAction={() => perform(() => extend(15))} />
              <MenuBarExtra.Item title="Add 1 Hour" icon={Icon.PlusCircle} onAction={() => perform(() => extend(60))} />
            </>
          )}
        </MenuBarExtra.Section>
      )}

      <MenuBarExtra.Section>
        <MenuBarExtra.Submenu title={status?.active ? "Replace Session" : "Start Session"} icon={Icon.Play}>
          {presets.map((when, i) => (
            <MenuBarExtra.Item key={i} {...describeWhen(when)} onAction={() => perform(() => startWhen(when))} />
          ))}
          <MenuBarExtra.Section>
            <MenuBarExtra.Item
              title="Custom Duration or Time…"
              onAction={() => launchCommand({ name: "manage-sessions", type: LaunchType.UserInitiated })}
            />
            <MenuBarExtra.Item
              title="While an App Runs…"
              onAction={() => launchCommand({ name: "keep-awake-while-app", type: LaunchType.UserInitiated })}
            />
          </MenuBarExtra.Section>
        </MenuBarExtra.Submenu>
      </MenuBarExtra.Section>

      {status?.running && (
        <MenuBarExtra.Section title="Options">
          {OPTIONS.map((option) => (
            <MenuBarExtra.Item
              key={option}
              title={OPTION_TEXT[option].title}
              icon={status[option] ? { source: Icon.CheckCircle, tintColor: Color.Green } : Icon.Circle}
              onAction={() => perform(() => toggleOption(option))}
            />
          ))}
        </MenuBarExtra.Section>
      )}

      <MenuBarExtra.Section>
        <MenuBarExtra.Item
          title="Open Amphetamine"
          icon={Icon.AppWindow}
          onAction={() => openAmphetamine().catch(showError)}
        />
        <MenuBarExtra.Item title="Configure Menu Bar…" icon={Icon.Gear} onAction={openCommandPreferences} />
      </MenuBarExtra.Section>
    </MenuBarExtra>
  );
}

function StatusSection(props: { status: Status; watch?: AppWatch; onStopWatching: () => void }) {
  const { status, watch } = props;
  const ends =
    status.kind === "timed" ? ` · ends ${formatClockDay(new Date(Date.now() + status.secondsRemaining * 1000))}` : "";
  return (
    <MenuBarExtra.Section>
      <MenuBarExtra.Item
        title={status.active ? `Awake · ${remainingLabel(status)}${ends}` : describe(status)}
        icon={status.active ? { source: Icon.Pill, tintColor: Color.Green } : Icon.Moon}
      />
      {watch && (
        <MenuBarExtra.Item
          title={`While ${watch.name} runs`}
          subtitle="Stop Watching"
          icon={Icon.Eye}
          onAction={props.onStopWatching}
        />
      )}
    </MenuBarExtra.Section>
  );
}

function countdown(status: Status): string | undefined {
  if (status.kind === "timed") return formatSeconds(status.secondsRemaining);
  return status.kind === "indefinite" ? "∞" : undefined;
}

async function stopWatching(): Promise<string> {
  await clearAppWatch();
  return "Stopped watching. The session keeps running";
}

async function load(lowBatteryThreshold: string | undefined) {
  let status = await getStatus();
  if (await applyBatteryGuard(status, lowBatteryThreshold)) status = await getStatus();
  return { status, watch: watchFor(status, await getAppWatch()) };
}

/** Ends the session on low battery (see batteryGuardAction). Returns true when it did. */
async function applyBatteryGuard(status: Status, threshold: string | undefined): Promise<boolean> {
  if (!threshold?.trim()) return false;
  const pmset = await promisify(execFile)("/usr/bin/pmset", ["-g", "batt"]).then(
    (result) => result.stdout,
    () => undefined,
  );
  const action = batteryGuardAction(threshold, pmset, status.active, Boolean(await LocalStorage.getItem(FIRED_KEY)));
  if (action === "reset") await LocalStorage.removeItem(FIRED_KEY);
  if (action !== "end") return false;

  await LocalStorage.setItem(FIRED_KEY, true);
  await clearAppWatch();
  await endSession();
  if (environment.launchType === LaunchType.Background) {
    await showHUD("🔋 Low battery. Amphetamine session ended").catch(() => undefined);
  }
  return true;
}

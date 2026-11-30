import { Action, ActionPanel, Color, Icon, Keyboard, List, showHUD, showToast } from "@raycast/api";
import { usePromise } from "@raycast/utils";
import { useState } from "react";
import {
  AMPHETAMINE_STORE_URL,
  AmphetamineNotInstalledError,
  getStatus,
  openAmphetamine,
  OPTIONS,
  Status,
} from "./amphetamine";
import { describeWhen, formatClockDay, parsePresets, parseWhen, When } from "./duration";
import {
  describe,
  extend,
  OPTION_TEXT,
  preferences,
  remainingLabel,
  resolveDisplay,
  showError,
  startFor,
  startWhen,
  stop,
  toggleOption,
} from "./session";
import { clearAppWatch, getAppWatch, watchFor } from "./watcher";

export default function Command() {
  const [searchText, setSearchText] = useState("");
  const { data, isLoading, revalidate, error } = usePromise(async () => {
    const [status, watch] = await Promise.all([getStatus(), getAppWatch()]);
    return { status, watch: watchFor(status, watch) };
  });
  const { data: defaultDisplay = "sleep" } = usePromise(resolveDisplay);
  const otherDisplay = defaultDisplay === "on" ? "sleep" : "on";
  const status = data?.status;
  const typed = parseWhen(searchText);

  /** Runs a change, then closes Raycast with a HUD, or stays open with a toast. */
  async function perform(action: () => Promise<string>, close = true) {
    try {
      const message = await action();
      if (close) return await showHUD(message);
      revalidate();
      await showToast({ title: message });
    } catch (err) {
      await showError(err);
    }
  }

  function startItem(when: When, key: string) {
    const label = (display: string) => (display === "on" ? "Start, Keep Display Awake" : "Start, Allow Display Sleep");
    return (
      <List.Item
        key={key}
        icon={when.kind === "until" ? Icon.Calendar : when.kind === "indefinite" ? Icon.Repeat : Icon.Clock}
        {...describeWhen(when)}
        actions={
          <ActionPanel>
            <Action
              title={label(defaultDisplay)}
              icon={Icon.Play}
              onAction={() => perform(() => startWhen(when, defaultDisplay))}
            />
            <Action
              title={label(otherDisplay)}
              icon={otherDisplay === "on" ? Icon.Desktop : Icon.Moon}
              shortcut={{ modifiers: ["cmd"], key: "return" }}
              onAction={() => perform(() => startWhen(when, otherDisplay))}
            />
            {status?.active && sessionActions(status)}
          </ActionPanel>
        }
      />
    );
  }

  function sessionActions(status: Status) {
    return (
      <ActionPanel.Section title="Current Session">
        <Action
          title="End Session"
          icon={Icon.Stop}
          style={Action.Style.Destructive}
          shortcut={Keyboard.Shortcut.Common.Remove}
          onAction={() => perform(stop)}
        />
        {status.kind === "timed" && (
          <>
            <Action
              title="Add 15 Minutes"
              icon={Icon.Plus}
              shortcut={{ modifiers: ["cmd"], key: "=" }}
              onAction={() => perform(() => extend(15), false)}
            />
            <Action
              title="Add 1 Hour"
              icon={Icon.PlusCircle}
              shortcut={{ modifiers: ["cmd", "shift"], key: "=" }}
              onAction={() => perform(() => extend(60), false)}
            />
          </>
        )}
      </ActionPanel.Section>
    );
  }

  if (error instanceof AmphetamineNotInstalledError) {
    return (
      <List>
        <List.EmptyView
          icon={Icon.Pill}
          title="Amphetamine isn't installed"
          description="It's free on the Mac App Store."
          actions={
            <ActionPanel>
              <Action.OpenInBrowser title="Open Mac App Store" url={AMPHETAMINE_STORE_URL} />
            </ActionPanel>
          }
        />
      </List>
    );
  }

  return (
    <List
      isLoading={isLoading}
      searchText={searchText}
      onSearchTextChange={setSearchText}
      filtering={!typed}
      searchBarPlaceholder="Pick a preset, or type 2hrs, 1h30, 1159pm, or 1159"
    >
      {typed ? (
        <List.Section title="Start">{startItem(typed, "typed")}</List.Section>
      ) : (
        <>
          {status && !searchText && (
            <List.Section title="Now">
              <List.Item
                icon={{
                  source: status.active ? Icon.Pill : Icon.Moon,
                  tintColor: status.active ? Color.Green : undefined,
                }}
                title={status.active ? "Awake" : describe(status)}
                subtitle={
                  data?.watch ? `while ${data.watch.name} runs` : status.active ? remainingLabel(status) : undefined
                }
                accessories={
                  status.kind === "timed"
                    ? [{ tag: `ends ${formatClockDay(new Date(Date.now() + status.secondsRemaining * 1000))}` }]
                    : []
                }
                actions={
                  <ActionPanel>
                    {status.active && sessionActions(status)}
                    {status.running && !status.active && (
                      <Action
                        title="Start Session"
                        icon={Icon.Play}
                        onAction={() => perform(() => startFor(undefined))}
                      />
                    )}
                    {!status.running && (
                      <Action
                        title="Launch Amphetamine"
                        icon={Icon.Power}
                        onAction={() => openAmphetamine().catch(showError)}
                      />
                    )}
                    {data?.watch && (
                      <Action
                        title={`Stop Watching ${data.watch.name}`}
                        icon={Icon.EyeDisabled}
                        onAction={() => perform(async () => (await clearAppWatch(), "Stopped watching"), false)}
                      />
                    )}
                  </ActionPanel>
                }
              />
            </List.Section>
          )}

          <List.Section title="Presets">
            {parsePresets(preferences().presets).map((when, i) => startItem(when, String(i)))}
          </List.Section>

          {status?.running && (
            <List.Section title="Options">
              {OPTIONS.map((option) => (
                <List.Item
                  key={option}
                  icon={status[option] ? { source: Icon.CheckCircle, tintColor: Color.Green } : Icon.Circle}
                  title={OPTION_TEXT[option].title}
                  actions={
                    <ActionPanel>
                      <Action
                        title="Toggle"
                        icon={Icon.Switch}
                        onAction={() => perform(() => toggleOption(option), false)}
                      />
                    </ActionPanel>
                  }
                />
              ))}
              <List.Item
                icon={Icon.Gear}
                title="Open Amphetamine"
                subtitle="Triggers, schedules, and notifications"
                actions={
                  <ActionPanel>
                    <Action
                      title="Open Amphetamine"
                      icon={Icon.AppWindow}
                      onAction={() => openAmphetamine().catch(showError)}
                    />
                  </ActionPanel>
                }
              />
            </List.Section>
          )}
        </>
      )}
    </List>
  );
}

# Amphetamine Sessions cheat sheet

Every way to start, change, or stop a session from Raycast. Examples assume it's **3:00 PM on a Monday**.

## Set up once

Raycast Settings (`⌘,`) → Extensions → **Amphetamine Sessions**. Click a command's Alias or Hotkey cell to set it.

| Command              | Suggested alias / hotkey | Why                                                                      |
| -------------------- | ------------------------ | ------------------------------------------------------------------------ |
| **Awake**            | alias `awake`            | The main trigger. Handles both "for" and "until".                        |
| **Keep Awake Until** | alias `until` (optional) | Only needed if you like typing `until 5`. `awake until 5` does the same. |
| **Extend Session**   | alias `extend` or `+`    | Add time without restarting from scratch.                                |
| **End Session**      | alias `sleep`            |                                                                          |
| **Toggle Session**   | hotkey, e.g. `⌥⌘A`       | On/off with your Default Duration.                                       |
| **Manage Sessions**  | alias `amph`             | Shows how your text will be read before you start.                       |
| **Session Menu Bar** | enable it                | Countdown, presets, and the low-battery auto-stop.                       |

Aliases belong to the command, not its title, so renaming **Start Session** to **Awake** kept any alias you'd already set.

## `awake …`: for or until?

Type the alias, a space, then the time. The extension decides **for** or **until** using these rules, first match wins:

| You type                                         | Read as                                                  | Rule                                                                      |
| ------------------------------------------------ | -------------------------------------------------------- | ------------------------------------------------------------------------- |
| _(nothing)_                                      | your Default Duration                                    | Blank uses the preference, or Amphetamine's own default.                  |
| `∞` `forever` `indefinitely` `0`                 | no time limit                                            | Words for forever                                                         |
| `for 120` `for 1:30`                             | for 2h · for 1h 30m                                      | **`for`** forces a duration                                               |
| `until 5` `till 1159` `by 6` `at 1730`           | until 5:00 PM · 11:59 PM · 6:00 PM · 5:30 PM             | **`until` / `till` / `by` / `at`** force a time. A bare hour counts here. |
| `45` `90` `5`                                    | for 45m · 90m · 5m                                       | **1–2 digits** are minutes                                                |
| `10 mins` `2hrs` `2 hrs` `2.5 hours`             | for 10m · 2h · 2h · 2h 30m                               | **A unit** means a duration                                               |
| `1h30` `1 hr 30` `1h30m` `1 hour and 15 minutes` | for 1h 30m · 1h 30m · 1h 30m · 1h 15m                    | A number after hours is minutes                                           |
| `an hour` `half an hour` `a quarter hour`        | for 1h · 30m · 15m                                       |                                                                           |
| `1159pm` `1159p` `11:59 pm` `5pm` `5 p.m.`       | until 11:59 PM · 11:59 PM · 11:59 PM · 5:00 PM · 5:00 PM | **am/pm** means a time                                                    |
| `1159` `930` `1730`                              | until 11:59 PM · 9:30 PM · 5:30 PM                       | **3–4 digits** are a clock time, the **next** one                         |
| `0930` `09:30`                                   | until 9:30 AM tomorrow                                   | A leading zero is 24-hour time                                            |
| `11:59` `11.59` `1:30`                           | until 11:59 PM · 11:59 PM · 1:30 AM tomorrow             | **A colon or dot** means a time                                           |
| `noon` `midnight`                                | until 12:00 PM tomorrow · 12:00 AM tomorrow              |                                                                           |
| `tomorrow 9am` `9am tomorrow` `tomorrow 9`       | until 9:00 AM tomorrow                                   | **tomorrow** before or after                                              |

**"The next one"** means whichever of AM or PM comes first. At 3 PM `1159` is 11:59 tonight. At 9 AM it's 11:59 this morning. A time that's already passed rolls over to tomorrow.

The HUD always says how it read your text, for example `☕ Awake until 11:59 PM (8h 59m) · display may sleep` or `☕ Awake for 2h (until 5:00 PM) · display may sleep`. If it guessed wrong, run it again with `for` or `until` in front.

**Display:** sessions let the display sleep by default. To keep the screen on, press `Tab` after the time to reach the second field and pick **Keep Display On**. **Awake** and **Keep Awake Until** both have this field. Everything else (hotkeys, presets, the menu bar, Raycast AI) uses the **Default Display Behavior** preference, which is Allow Display Sleep unless you change it.

### Changes from earlier versions

| You type             | Before                       | Now                       | To get the old behavior |
| -------------------- | ---------------------------- | ------------------------- | ----------------------- |
| `120`, `1159`, `930` | 120 / 1159 / 930 **minutes** | until 1:20 / 11:59 / 9:30 | `120m` or `for 120`     |
| `1:30`               | for 1h 30m                   | until 1:30                | `1h30` or `for 1:30`    |

## Other triggers

| Trigger                                                                  | What it takes                                                                                            | Examples                                                                     |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| **Keep Awake Until** (`until …`)                                         | A clock time, where a bare hour is a time. Durations work too.                                           | `until 5` → 5:00 PM, `until 1159`, `until noon`, `until 2h` → for 2h         |
| **Extend Session** (`extend …`)                                          | **Durations only**, so big numbers and `1:30` stay minutes here                                          | blank = +30m, `15`, `120` → +2h, `1:30` → +1h 30m, `1h`                      |
| **Manage Sessions**                                                      | Type in the search bar using the same rules as `awake`. A row previews the reading before you press `↵`. | `2hrs`, `1159pm`. `↵` uses the default display setting, `⌘↵` the other.      |
| **Session Menu Bar**                                                     | Click                                                                                                    | Presets, +15m / +1h on timed sessions, toggles, low-battery stop             |
| **Keep Awake While App Runs**                                            | Pick an app                                                                                              | Ends the session when that app quits. Starting any other session cancels it. |
| **Toggle / End / Status / Toggle Display Sleep / Lid Closed / Triggers** | Nothing                                                                                                  | Bind to hotkeys                                                              |

### Keys inside Manage Sessions

| Key          | Action                                             |
| ------------ | -------------------------------------------------- |
| `↵` / `⌘↵`   | Start with the default / the other display setting |
| `⌃X`         | End session                                        |
| `⌘=` / `⇧⌘=` | +15m / +1h (timed sessions only)                   |
| `⌘D`         | Toggle display sleep                               |

## Quicklinks and deeplinks

Make a one-key preset with Raycast's **Create Quicklink**. The `duration` value goes through the same rules as `awake`:

```
raycast://extensions/fishux/amphetamine-sessions/start-session?arguments=%7B%22duration%22%3A%222hrs%22%7D
raycast://extensions/fishux/amphetamine-sessions/start-session?arguments=%7B%22duration%22%3A%221159pm%22%7D
```

The URL keeps `start-session` even though the command is now called Awake.

## Raycast AI

`@amphetamine-sessions keep my Mac awake until 11:59 tonight`, `… for 90 minutes`, `… how long is left?`, `… let my Mac sleep`. The AI fills in structured minutes or a clock time, so these typing rules don't apply. Needs Raycast Pro.

## Things to know

- **Starting replaces.** Any start replaces the current session, including a Trigger session.
- **Default Duration is duration-only.** It reads `1:30` as 1h 30m and `120` as 120 minutes.
- **Presets take durations or times**, in the order you write them. The default is `1h, 3h, until 11:59pm, ∞`. Durations are tried first, so write times with am/pm or `until` (`until 11:59pm`, `5pm`). A plain `1:30` there is 1h 30m. Indefinitely is always shown, at the end unless you place `∞` yourself.
- **Unreadable input does nothing.** You get a `❓ Couldn't read …` HUD and no session starts. Inputs like `999`, `1260`, `25pm` and `until 2h` (after `awake`) aren't valid.

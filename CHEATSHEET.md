# Cheat sheet

Examples assume it's 3:00 PM.

## `awake …`

Type `awake`, a space, then a time. Press `Enter` to start, or `Tab` to reach the Display field first. Display sleep is allowed unless you pick **Keep Display On**.

| You type                             | Means                                | Rule                                       |
| ------------------------------------ | ------------------------------------ | ------------------------------------------ |
| _(nothing)_                          | your Default Duration                |                                            |
| `45`, `90`                           | for 45m, 90m                         | 1–2 digits are minutes                     |
| `10 mins`, `2hrs`, `1h30`, `an hour` | for 10m, 2h, 1h 30m, 1h              | a unit means a duration                    |
| `1159`, `930`, `1730`                | until 11:59 PM, 9:30 PM, 5:30 PM     | 3–4 digits are the **next** clock time     |
| `1159pm`, `5 pm`, `11:59`, `noon`    | until 11:59 PM, 5 PM, 11:59 PM, noon | am/pm, a colon, or a word means a time     |
| `0930`                               | until 9:30 AM                        | a leading zero is 24-hour                  |
| `tomorrow 9am`, `9am tomorrow`       | until 9:00 AM tomorrow               |                                            |
| `for 120`, `for 1:30`                | for 2h, 1h 30m                       | `for` forces a duration                    |
| `until 5`, `by 6`                    | until 5 PM, 6 PM                     | `until`, `till`, `by` or `at` force a time |
| `∞`, `forever`, `0`                  | no time limit                        |                                            |

"The next" clock time is whichever of AM or PM comes first. A time that has already passed rolls over to tomorrow. The HUD says how your text was read, for example `☕ Awake until 11:59 PM (8h 59m) · display may sleep`.

## Other commands

| Command                                                                         | Notes                                                                                                                                                                |
| ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Extend Session** (`extend 15`)                                                | Durations only, so `120` and `1:30` stay minutes. Blank adds 30m. With no session, it starts one.                                                                    |
| **Manage Sessions** (`amph`)                                                    | Type using the same rules, or pick a preset. `↵` starts with the default display setting, `⌘↵` with the other. `⌃X` ends the session, and `⌘=` / `⇧⌘=` add 15m / 1h. |
| **Session Menu Bar**                                                            | Countdown, presets, +15m / +1h, option toggles.                                                                                                                      |
| **Keep Awake While App Runs**                                                   | Pick an app. The session ends when it quits.                                                                                                                         |
| **Toggle Session**, **End Session**, **Session Status**                         | Good for hotkeys.                                                                                                                                                    |
| **Toggle Display Sleep**, **Toggle Awake with Lid Closed**, **Toggle Triggers** | Switch an Amphetamine setting.                                                                                                                                       |
| Raycast AI                                                                      | `@amphetamine-sessions keep my Mac awake until 11:59`. Needs Raycast Pro.                                                                                            |

## Preferences

- **Default Duration:** used by a blank `awake` and by Toggle Session. Durations only.
- **Default Display Behavior:** Allow Display Sleep unless changed. Used whenever you don't pick a display setting.
- **Presets:** read like `awake`, in the order written. The default is `1h, 3h, until 11:59pm, ∞`, and Indefinitely is always included.
- **Session Menu Bar:** show the countdown, hide the icon when idle, and set a low-battery auto-stop percentage.

## Quicklinks

Create one with Raycast's **Create Quicklink**. The `duration` value follows the `awake` rules:

```
raycast://extensions/fishux/amphetamine-sessions/start-session?arguments=%7B%22duration%22%3A%221159pm%22%7D
```

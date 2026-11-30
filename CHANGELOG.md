# Amphetamine Sessions Changelog

## [Natural Awake Times] - {PR_MERGE_DATE}

- Start Session is now called Awake and works out "for" or "until" from what you type: `2hrs`, `1h30`, `an hour`, `1159pm`, `1159`, `tomorrow 9am`
- Three or four digits are now a clock time (`1159` means the next 11:59, `0930` means 9:30 AM), and so is `1:30`. Use `for 120` or `120m` for minutes
- Start messages and end times say "tomorrow" when a session runs past midnight
- New sessions let the display sleep by default. Awake and Keep Awake Until have a display field prefilled with Allow Display Sleep, so you can switch to Keep Display On while starting
- Presets can be clock times as well as durations, and keep the order you write them. The new default is `1h, 3h, until 11:59pm, ∞`

## [Fixes] - {PR_MERGE_DATE}

- Manage Sessions only offers Add 15 Minutes and Add 1 Hour for timed sessions, and shows a toast for actions that keep the list open
- Keep Awake While App Runs no longer ends a session you replaced from Amphetamine itself
- An unreadable Default Duration preference now shows an error with a link to preferences instead of being ignored
- Open Amphetamine works wherever the app is installed
- The AI Start Session tool rejects negative durations instead of starting an indefinite session

## [Initial Version] - 2026-10-23

- Start, end, toggle, and extend Amphetamine sessions with natural durations and clock times
- Manage Sessions list with presets and live parsing of typed durations
- Keep the Mac awake while a chosen app runs
- Menu bar countdown with low-battery auto-stop
- Display sleep, lid-closed, Triggers, and Drive Alive toggles
- Raycast AI tools

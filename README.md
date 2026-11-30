# Amphetamine Sessions for Raycast

Control [Amphetamine](https://apps.apple.com/app/amphetamine/id937984704) from Raycast. Type `awake 2hrs` or `awake 1159pm` and your Mac stays awake. The [cheat sheet](CHEATSHEET.md) lists every trigger.

## Install

Needs macOS, [Raycast](https://www.raycast.com), Amphetamine (opened once), and Node.js 22.22+.

```bash
git clone https://github.com/fishux/raycast-amphetamine.git
cd raycast-amphetamine
npm install
npm run dev
```

When it prints `built extension successfully`, press `Ctrl+C`. The extension stays installed. To update, `git pull` and run `npm install && npm run dev` again.

The first command asks whether Raycast may control Amphetamine. Click **Allow**. If you clicked Don't Allow, turn it on in System Settings → Privacy & Security → Automation → Raycast.

## Set up

In Raycast Settings → Extensions → **Amphetamine Sessions**, click **Add Alias** on a row, type the alias, and press Enter:

- **Awake** → `awake`
- **Extend Session** → `extend`
- **End Session** → `sleep`
- **Manage Sessions** → `amph`
- **Toggle Session** → a hotkey, e.g. `⌥⌘A`

Enable **Session Menu Bar** for a countdown and the low-battery auto-stop.

## How it works

- Every start replaces the current session, including one started by a Trigger.
- Extending restarts the session with the remaining time plus the extra time, because Amphetamine has no extend command.
- **Keep Awake While App Runs** starts an indefinite session and a small background loop that ends it when the app quits. Starting another session cancels the watch.
- The low-battery auto-stop runs inside Session Menu Bar, once a minute, and fires once per discharge.
- For schedules like "weekdays 9–5", use Amphetamine's own Triggers.

## Development

```bash
npm run dev     # build, import into Raycast, rebuild on save
npm test        # unit tests
npm run lint    # Raycast lint and Prettier
```

`npm run lint` reports `Invalid author "fishux"` until `author` in `package.json` is a Raycast Store username. That only matters for publishing.

MIT licensed.

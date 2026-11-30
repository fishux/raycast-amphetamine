import { LaunchProps, showHUD } from "@raycast/api";
import { INDEFINITE, parseClockTime, parseWhen } from "./duration";
import { runWithHUD, startFor, startUntil } from "./session";

/** Like Awake, but a bare hour ("until 5") is a time here. Durations still work, so either alias forgives. */
export default async function Command(props: LaunchProps<{ arguments: Arguments.KeepAwakeUntil }>) {
  const text = props.arguments.time.trim();
  const at = parseClockTime(text, new Date(), true);
  if (at) return runWithHUD(() => startUntil(at));

  const when = parseWhen(text);
  if (!when) {
    await showHUD(`❓ Couldn't read "${text}" as a time. Try 5pm, 1159pm, 1159, or noon`);
    return;
  }
  if (when.kind === "until") return runWithHUD(() => startUntil(when.at));
  return runWithHUD(() => startFor(when.kind === "for" ? when.minutes : INDEFINITE));
}

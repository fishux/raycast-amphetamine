import { LaunchProps, showHUD } from "@raycast/api";
import { parseClockTime, parseWhen } from "./duration";
import { runWithHUD, startUntil, startWhen } from "./session";

/** Like Awake, but a bare hour ("until 5") is a time here. Durations still work, so either alias forgives. */
export default async function Command(props: LaunchProps<{ arguments: Arguments.KeepAwakeUntil }>) {
  const { display } = props.arguments;
  const text = props.arguments.time.trim();
  const at = parseClockTime(text, new Date(), true);
  if (at) return runWithHUD(() => startUntil(at, display));

  const when = parseWhen(text);
  if (!when) {
    await showHUD(`❓ Couldn't read "${text}" as a time. Try 5pm, 1159pm, 1159, or noon`);
    return;
  }
  return runWithHUD(() => startWhen(when, display));
}

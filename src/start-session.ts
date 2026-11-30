import { LaunchProps, showHUD } from "@raycast/api";
import { INDEFINITE, parseWhen } from "./duration";
import { defaultMinutes, runWithHUD, startFor, startUntil } from "./session";

/**
 * "awake 2hrs", "awake 1159pm", "awake 1159", "awake ∞": parseWhen decides between "for" and "until".
 * Blank uses the Default Duration preference.
 */
export default async function Command(props: LaunchProps<{ arguments: Arguments.StartSession }>) {
  const { duration = "", display } = props.arguments;
  const text = duration.trim();

  if (!text) return runWithHUD(() => startFor(defaultMinutes(), display));

  const when = parseWhen(text);
  if (!when) {
    await showHUD(`❓ Couldn't read "${text}". Try 45, 2hrs, 1159pm, 1159, or ∞`);
    return;
  }
  if (when.kind === "until") return runWithHUD(() => startUntil(when.at, display));
  return runWithHUD(() => startFor(when.kind === "for" ? when.minutes : INDEFINITE, display));
}

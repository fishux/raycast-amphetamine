import { runWithHUD, toggleOption } from "./session";

export default async function Command() {
  await runWithHUD(() => toggleOption("closedDisplay"));
}

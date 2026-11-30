// Low-battery auto-stop decision. No imports, so `npm test` can run it under plain Node.

/**
 * What the guard should do, given the threshold preference ("20" or "20%") and `pmset -g batt` output.
 * It ends a session once per discharge ("end"), so a session restarted afterwards survives until the Mac
 * has been back on power ("reset" clears the fired flag).
 */
export function batteryGuardAction(
  threshold: string | undefined,
  pmset: string | undefined,
  sessionActive: boolean,
  alreadyFired: boolean,
): "none" | "reset" | "end" {
  const limit = Number(threshold?.trim().replace(/\s*%$/, "") || NaN);
  const percent = /(\d+)%/.exec(pmset ?? "");
  if (!(limit > 0 && limit <= 100) || !percent) return "none";
  if (!pmset!.includes("'Battery Power'")) return "reset";
  return sessionActive && !alreadyFired && Number(percent[1]) <= limit ? "end" : "none";
}

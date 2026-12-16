import type { StatusPayload } from "~/lib/types";
import { getConfig } from "./config.server";
import { getKumaStatus } from "./kuma.server";
import { checkMonitors, startChecks } from "./checks.server";

/** Kuma's monitors plus the dashboard's own URL checks, as one list for the page. */
export async function getStatus(): Promise<StatusPayload> {
  const [kuma] = await Promise.all([getKumaStatus(), startChecks(getConfig().checks)]);
  return { ...kuma, monitors: [...kuma.monitors, ...checkMonitors()] };
}

import type { BeatStatus, MonitorView, Overall } from "./types";

/** Any monitor down -> down; else any pending -> pending; else any on standby -> standby. */
export function overallOf(statuses: readonly BeatStatus[]): Overall {
  if (statuses.some((s) => s === 0)) return "down";
  if (statuses.some((s) => s === 2)) return "pending";
  if (statuses.some((s) => s === 3)) return "standby";
  return "nominal";
}

export function summarise(monitors: readonly MonitorView[]) {
  const up = monitors.filter((m) => m.status === 1).length;
  const withUptime = monitors.filter((m) => m.uptime24 != null);
  const avgUptime = withUptime.length ? withUptime.reduce((a, m) => a + (m.uptime24 ?? 0), 0) / withUptime.length : null;
  let slowest: MonitorView | null = null;
  for (const m of monitors) if (m.ping != null && (!slowest || m.ping > (slowest.ping ?? 0))) slowest = m;
  return { total: monitors.length, up, avgUptime, slowest, overall: overallOf(monitors.map((m) => m.status)) };
}

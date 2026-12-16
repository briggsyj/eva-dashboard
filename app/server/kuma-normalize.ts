import type { BeatStatus, MonitorView, NoticeView } from "~/lib/types";

/**
 * Pure parsing of Uptime Kuma's public status-page JSON. Kept apart from the
 * fetching so it can be tested with fixtures and checked against a real
 * instance by scripts/check-kuma.mjs. Everything is read defensively because
 * the shapes come from Kuma's unofficial public endpoints.
 */

type Json = Record<string, unknown>;
const isObj = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown, d = "") => (typeof v === "string" ? v : d);
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

export const BEATS_SHOWN = 48;

function asStatus(v: unknown): BeatStatus {
  return v === 0 || v === 1 || v === 2 || v === 3 ? v : 2; // 3 = maintenance, shown as standby
}

/** A monitor whose last heartbeat is older than this reads as standby (paused, most likely). */
export const QUIET_MS = 10 * 60_000;

/** Kuma sends "YYYY-MM-DD HH:mm:ss" in UTC. */
export function parseKumaTime(t: unknown): string | undefined {
  if (typeof t !== "string") return undefined;
  const d = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(t) ? t : t.replace(" ", "T") + "Z");
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

export interface PageMonitor { id: number; name: string; group: string }

export interface ParsedPage {
  incident: NoticeView | null;
  monitors: PageMonitor[];
}

export function parsePage(raw: unknown): ParsedPage {
  if (!isObj(raw) || !Array.isArray(raw.publicGroupList)) {
    throw new Error("status page response has no publicGroupList (wrong slug, or the page is not published?)");
  }
  const monitors: PageMonitor[] = [];
  for (const g of raw.publicGroupList) {
    if (!isObj(g)) continue;
    const group = str(g.name, "MONITORS");
    for (const m of Array.isArray(g.monitorList) ? g.monitorList : []) {
      if (isObj(m) && num(m.id) != null) monitors.push({ id: m.id as number, name: str(m.name, `Monitor ${m.id}`), group });
    }
  }
  const inc = raw.incident;
  const incident = isObj(inc) ? { title: str(inc.title), content: str(inc.content), style: str(inc.style, "warning") } : null;
  return { incident, monitors };
}

/** `now` (ms) turns on the silence check; leave it out to read the beats as they are. */
export function parseHeartbeats(raw: unknown, monitors: readonly PageMonitor[], now?: number, quietMs = QUIET_MS): MonitorView[] {
  if (!isObj(raw) || !isObj(raw.heartbeatList)) throw new Error("heartbeat response has no heartbeatList");
  const uptime = isObj(raw.uptimeList) ? raw.uptimeList : {};
  return monitors.map((m) => {
    const list = raw.heartbeatList as Json;
    const beats = (Array.isArray(list[String(m.id)]) ? (list[String(m.id)] as unknown[]) : []).filter(isObj);
    const last = beats.at(-1);
    let since: string | undefined;
    if (last) {
      const s = asStatus(last.status);
      let i = beats.length - 1;
      while (i > 0 && asStatus(beats[i - 1].status) === s) i--;
      since = parseKumaTime(beats[i].time);
    }
    const shown = beats.slice(-BEATS_SHOWN);
    const lastAt = last ? parseKumaTime(last.time) : undefined;
    // silence means paused: a long gap, or (with the time known) no heartbeat at all
    const quiet = now != null && (lastAt == null || now - Date.parse(lastAt) > quietMs);
    return {
      id: m.id,
      ref: m.name,
      name: m.name,
      group: m.group,
      status: quiet ? 3 : last ? asStatus(last.status) : 2,
      ping: last ? num(last.ping) : null,
      uptime24: num(uptime[`${m.id}_24`]),
      beats: shown.map((b) => asStatus(b.status)),
      pings: shown.map((b) => num(b.ping)),
      message: quiet ? (lastAt ? `No heartbeat since ${lastAt.slice(11, 16)} UTC (paused?)${last ? ` · last: ${str(last.msg)}` : ""}` : "No heartbeats (paused?)") : last ? str(last.msg) : "No heartbeat yet",
      since: quiet ? lastAt : since,
      ...(quiet && last ? { lastBeat: asStatus(last.status) } : {}),
    };
  });
}

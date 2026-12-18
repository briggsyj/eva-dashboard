import { summarise } from "./status";
import type { BeatStatus, HostView, MonitorView, Overall, ServiceView, StatusPayload, SystemPayload } from "./types";

/** A service's state in 3D: a monitor state, no monitor wanted (`none`) or a named monitor that is not there (`missing`). */
export type SceneState = BeatStatus | "none" | "missing";

export interface SceneService {
  key: string;
  name: string;
  description: string;
  group: string;
  url: string | null;
  copy: string | null;
  iconPath: string | null;
  iconSrc: string | null;
  s: SceneState;
  /** latest response time, ms; null when down or unmonitored */
  ms: number | null;
  /** response time per recent check, oldest first; null where there was no reply */
  hist: (number | null)[];
  /** 24 h uptime in percent */
  up: number | null;
  /** epoch ms the current state began */
  since: number | null;
  /** on standby and its last check failed: planned downtime */
  plannedDown: boolean;
}

export interface SceneHost {
  name: string;
  /** lower-case kind, "" when none */
  kind: string;
  via: string[];
  glances: boolean;
  s: BeatStatus | "none";
  ms: number | null;
  /** 0..1 */
  cpu: number | null;
  mem: number | null;
  disk: number | null;
  /** bytes per second */
  rx: number | null;
  tx: number | null;
}

export interface SceneModel {
  title: string;
  site: string;
  groups: string[];
  services: SceneService[];
  hosts: SceneHost[];
  internet: { label: string; warnMs: number; ms: number | null; hist: (number | null)[]; s: BeatStatus | "none" } | null;
  stale: boolean;
  summary: {
    overall: Overall;
    up: number;
    total: number;
    /** percent */
    avgUptime: number | null;
    median: number | null;
  };
}

export interface PageInput {
  title: string;
  site: string;
  groups: string[];
  services: ServiceView[];
  hosts: HostView[];
  internet: { monitor: string; label: string; warnMs: number } | null;
}

export const UNLISTED = "UNLISTED";

/**
 * Live data -> the model both 3D scenes draw. Same rules as the Default page: services match monitors by `monitor`,
 * Kuma monitors no service, host or the internet panel uses appear under UNLISTED, a host without a monitor takes
 * its state from Glances answering.
 */
export function buildSceneModel(page: PageInput, status: StatusPayload, system: SystemPayload, stale: boolean): SceneModel {
  const byRef = new Map(status.monitors.map((m) => [m.ref, m]));
  const used = new Set<string>();
  const fromMonitor = (m: MonitorView) => ({
    ms: m.status === 1 || m.status === 2 ? m.ping : null,
    hist: m.pings.slice(-48),
    up: m.uptime24 == null ? null : Math.round(m.uptime24 * 10000) / 100,
    since: m.since ? Date.parse(m.since) : null,
    plannedDown: m.status === 3 && m.lastBeat === 0,
  });

  const services: SceneService[] = page.services.map((s) => {
    const m = s.monitor ? byRef.get(s.monitor) : undefined;
    if (m) used.add(m.ref);
    const base = { key: s.name, name: s.name, description: s.description, group: s.group, url: s.url, copy: s.copy, iconPath: s.iconPath, iconSrc: s.iconSrc };
    if (m) return { ...base, s: m.status, ...fromMonitor(m) };
    return { ...base, s: s.monitor && s.monitorExplicit ? "missing" : "none", ms: null, hist: [], up: null, since: null, plannedDown: false };
  });

  const net = page.internet ? byRef.get(page.internet.monitor) : undefined;
  if (net) used.add(net.ref);
  for (const h of page.hosts) if (h.monitor) used.add(h.monitor);
  const unlisted: SceneService[] = status.monitors
    .filter((m) => !used.has(m.ref) && !m.ref.startsWith("check:"))
    .map((m) => ({ key: `u-${m.id}`, name: m.name, description: m.group, group: UNLISTED, url: null, copy: null, iconPath: null, iconSrc: null, s: m.status, ...fromMonitor(m) }));

  const reading = new Map(system.hosts.map((r) => [r.name, r]));
  const pct = (v: number | null | undefined) => (v == null ? null : Math.max(0, Math.min(1, v / 100)));
  const bytes = (mbit: number | null | undefined) => (mbit == null ? null : (mbit * 1e6) / 8);
  const hosts: SceneHost[] = page.hosts.map((h) => {
    const m = h.monitor ? byRef.get(h.monitor) : undefined;
    const r = reading.get(h.name);
    const s: SceneHost["s"] = m ? m.status : h.hasGlances && r ? (r.metrics ? 1 : 0) : "none";
    const x = r?.metrics;
    return {
      name: h.name, kind: (h.kind ?? "").toLowerCase(), via: h.via, glances: h.hasGlances, s,
      ms: m && m.status !== 0 ? m.ping : null,
      cpu: pct(x?.cpu), mem: pct(x?.mem), disk: pct(x?.disk), rx: bytes(x?.rxMbit), tx: bytes(x?.txMbit),
    };
  });

  const all = [...services, ...unlisted];
  const sum = summarise(status.monitors);
  const pings = services.flatMap((v) => (v.s !== 0 && v.ms != null ? [v.ms] : [])).sort((a, b) => a - b);
  return {
    title: page.title,
    site: page.site,
    groups: unlisted.length ? [...page.groups, UNLISTED] : [...page.groups],
    services: all,
    hosts,
    internet: page.internet
      ? { label: page.internet.label, warnMs: page.internet.warnMs, ms: net && net.status !== 0 ? net.ping : null, hist: net ? net.pings.slice(-32) : [], s: net ? net.status : "none" }
      : null,
    stale,
    summary: {
      overall: sum.overall,
      up: sum.up,
      total: sum.total,
      avgUptime: sum.avgUptime == null ? null : Math.round(sum.avgUptime * 1000) / 10,
      median: pings.length ? Math.round(pings[Math.floor(pings.length / 2)]) : null,
    },
  };
}

/** Changes only when the scene's layout must be rebuilt: groups, services or hosts added, removed or rewired. */
export function structureKey(m: SceneModel): string {
  return JSON.stringify([m.groups, m.services.map((s) => [s.key, s.group, s.url, s.copy, s.iconPath ? 1 : 0, s.iconSrc]), m.hosts.map((h) => [h.name, h.kind, h.via, h.glances]), m.internet?.label ?? null]);
}

/** Worst state in a group, for frames and tabs: down > pending > up; standby and unmonitored count as fine. */
export function groupState(m: SceneModel, group: string): BeatStatus {
  const xs = m.services.filter((x) => x.group === group);
  return xs.some((x) => x.s === 0) ? 0 : xs.some((x) => x.s === 2) ? 2 : 1;
}

/** Host tree from `via`: the first entry is the parent, further entries are extra links; hosts without a parent are roots. */
export interface HostNode {
  h: SceneHost;
  kids: HostNode[];
  extra: HostNode[];
}
export function hostTree(hosts: SceneHost[]): { roots: HostNode[]; by: Map<string, HostNode> } {
  const by = new Map<string, HostNode>(hosts.map((h) => [h.name, { h, kids: [], extra: [] }]));
  const roots: HostNode[] = [];
  for (const n of by.values()) {
    const p = n.h.via[0] ? by.get(n.h.via[0]) : undefined;
    if (p) p.kids.push(n);
    else roots.push(n);
    for (const e of n.h.via.slice(1)) {
      const x = by.get(e);
      if (x) n.extra.push(x);
    }
  }
  return { roots, by };
}

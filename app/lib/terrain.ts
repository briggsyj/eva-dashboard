import type { MonitorView } from "./types";

/** median above this (ms) marks a hill as slow */
export const SLOW_MS = 300;
/** heartbeats with a reply that set a hill's height */
export const RECENT = 10;
/** the component's camera crops the plane's outer edge, so hills stay inside this half-width */
const SPAN = 0.62;
/** the far edge (-z) also needs room above it for markers and spikes */
const FAR = 0.42;

export type HillState = "up" | "slow" | "pending" | "standby" | "down";

export interface Hill {
  name: string;
  group: string;
  /** ms; 0 when down or no replies */
  height: number;
  state: HillState;
  /** normalised plane position, -1..1 */
  x: number;
  z: number;
}

/** Median of the last `RECENT` pings with a reply; null when there are none. */
export function recentMedian(pings: readonly (number | null)[], n = RECENT): number | null {
  const v = pings.filter((p): p is number => p != null).slice(-n).sort((a, b) => a - b);
  if (!v.length) return null;
  const mid = v.length >> 1;
  return Math.round(v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2);
}

function stateOf(m: MonitorView, height: number): HillState {
  if (m.status === 0) return "down";
  if (m.status === 2) return "pending";
  if (m.status === 3) return "standby";
  return height > SLOW_MS ? "slow" : "up";
}

/** cols x rows grid, near square, for n cells */
const gridFor = (n: number) => {
  const cols = Math.max(1, Math.ceil(Math.sqrt(n)));
  return { cols, rows: Math.max(1, Math.ceil(n / cols)) };
};

/**
 * One hill per service with a monitor, clustered by group: groups on a grid of regions, and each
 * group's services on a small grid inside its region. Groups keep their order of first appearance.
 */
export function buildHills(services: readonly { label: string; group: string; m: MonitorView }[]): Hill[] {
  const groups = [...new Set(services.map((s) => s.group))];
  const outer = gridFor(groups.length);
  const cellW = (2 * SPAN) / outer.cols;
  const cellD = (SPAN + FAR) / outer.rows;
  return groups.flatMap((g, gi) => {
    const members = services.filter((s) => s.group === g);
    const cx = -SPAN + cellW * (gi % outer.cols + 0.5);
    const cz = -FAR + cellD * (Math.floor(gi / outer.cols) + 0.5);
    const inner = gridFor(members.length);
    // leave a gap between regions so groups read as separate clusters
    const w = cellW * 0.62, d = cellD * 0.62;
    return members.map((s, i) => {
      const height = s.m.status === 0 ? 0 : (recentMedian(s.m.pings) ?? 0);
      const col = i % inner.cols, row = Math.floor(i / inner.cols);
      return {
        name: s.label,
        group: g,
        height,
        state: stateOf(s.m, height),
        x: inner.cols > 1 ? cx - w / 2 + (w * col) / (inner.cols - 1) : cx,
        z: inner.rows > 1 ? cz - d / 2 + (d * row) / (inner.rows - 1) : cz,
      };
    });
  });
}

/** Hill footprint (normalised); narrower when there are many hills so they stay apart. */
export const hillRadius = (n: number) => Math.max(0.035, Math.min(0.12, 0.5 / Math.sqrt(Math.max(1, n)) / 2.2));

/** Elevation at (x, z): the sum of one Gaussian bump per hill. */
export function sampleHills(hills: readonly Hill[], x: number, z: number, r = hillRadius(hills.length)): number {
  let h = 0;
  for (const p of hills) h += p.height * Math.exp(-((x - p.x) ** 2 + (z - p.z) ** 2) / (2 * r * r));
  return h;
}

/** Upper bound of the elevation scale: at least 500 ms so a calm fleet stays low. */
export const ceilingOf = (hills: readonly Hill[]) => Math.max(500, Math.ceil((Math.max(0, ...hills.map((h) => h.height)) * 1.15) / 50) * 50);

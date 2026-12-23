// Desktop extras for the Prism's group faces: library components fed with that group's own readings.
import { createElement, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { EvaAreaChart, type AreaTone } from "~/components/evangelion/area-chart";
import { CONNECTORS_ORDER, EvaConnectors } from "~/components/evangelion/connectors";
import { EvaStatTile } from "~/components/evangelion/sync/stat-tile";
import { EvaWaveform } from "~/components/evangelion/waveform";
import { EvaLevelBars } from "~/components/evangelion/level-bars";
import { EvaLineChart } from "~/components/evangelion/line-chart";
import type { SceneModel, SceneService } from "~/lib/scene-model";
import { monitored, box, type Piece } from "./ui";

export type Panel = Piece & { dispose(): void };

/** A React component as a Prism panel; re-rendered only when its props change. */
function panel(w: number, h: number, render: (m: SceneModel) => { key: string; node: ReactElement }): Panel {
  const el = box("rp", w, h, "");
  const root = createRoot(el);
  let last = "";
  return {
    el,
    update(m) {
      const { key, node } = render(m);
      if (key === last) return;
      last = key;
      root.render(node);
    },
    dispose: () => queueMicrotask(() => root.unmount()),
  };
}

const watched = (m: SceneModel, group: string) => m.services.filter((x) => x.group === group && monitored(x.s));
const TONES: AreaTone[] = ["amber", "mint", "blue", "grey"];
const POINTS = 40;

/** Recent response times, one line for each of the group's four slowest services. A missed reply reads as 0. */
export function responseChart(group: string, w: number, h: number): Panel {
  const mean = (x: SceneService) => x.hist.slice(-POINTS).reduce<number>((a, v) => a + (v ?? 0), 0) / Math.max(1, x.hist.length);
  return panel(w, h, (m) => {
    const xs = watched(m, group).sort((a, b) => mean(b) - mean(a)).slice(0, 4);
    const n = Math.min(POINTS, Math.max(2, ...xs.map((x) => x.hist.length)));
    const data = Array.from({ length: n }, (_, i) => ({ i, ...Object.fromEntries(xs.map((x) => [x.key, x.hist[x.hist.length - n + i] ?? 0])) }));
    const series = xs.map((x, k) => ({ key: x.key, label: x.name, tone: TONES[k] }));
    return {
      key: JSON.stringify([data, series]),
      node: createElement(EvaLineChart, { data, series, xKey: "i", title: "RESPONSE", titleJp: "応答", legend: true, ticks: 4, height: h - 92, formatX: () => "" }),
    };
  });
}

/** 24 h uptime per service; anything under 99 % turns red. */
export function uptimeBars(group: string, w: number, h: number): Panel {
  return panel(w, h, (m) => {
    const columns = watched(m, group).flatMap((x) => (x.up == null ? [] : [{ key: x.key, label: x.name.slice(0, 5).toUpperCase(), value: x.up }]));
    return {
      key: JSON.stringify(columns),
      node: createElement(EvaLevelBars, { columns, segments: 10, threshold: 99, label: "24H UPTIME 稼働率", thresholdLabel: "MIN 99%", box: true }),
    };
  });
}

const short = (x: SceneService) => x.name.slice(0, 5).toUpperCase();
const median = (xs: SceneService[]) => {
  const v = xs.flatMap((x) => (x.s !== 0 && x.ms != null ? [x.ms] : [])).sort((a, b) => a - b);
  return v.length ? Math.round(v[Math.floor(v.length / 2)]) : null;
};

/** Each service's latest response time as a stack of cells: amber past 300 ms, red past 1 s. */
export function latencyColumns(group: string, w: number, h: number): Panel {
  return panel(w, h, (m) => {
    const xs = watched(m, group);
    // full scale follows the typical service, so one slow one does not flatten the rest
    const top = Math.max(100, ...xs.map((x) => Math.round(x.ms ?? 0)));
    const max = Math.min(top, Math.max(100, 3 * (median(xs) ?? 0)));
    const columns = xs.map((x) => {
      const ms = Math.round(x.ms ?? 0);
      return { key: x.key, label: short(x), value: ms, tone: ms > 1000 || x.s === 0 ? ("red" as const) : ms > 300 ? ("amber" as const) : undefined };
    });
    return {
      key: JSON.stringify(columns),
      node: createElement(EvaLevelBars, { columns, max, segments: 14, label: "LATENCY 遅延", thresholdLabel: `FULL ${max < top ? "≥ " : ""}${max} ms`, box: true }),
    };
  });
}

/** One synapse connector per service; a service that is down pulls its connector. */
export function connectorWall(group: string, w: number, h: number): Panel {
  return panel(w, h, (m) => {
    const xs = watched(m, group);
    const N = CONNECTORS_ORDER.length;
    const slot = (i: number) => CONNECTORS_ORDER[Math.floor((i + 0.5) * (N / Math.max(1, xs.length)))] ?? CONNECTORS_ORDER[0];
    const out = new Set(xs.flatMap((x, i) => (x.s === 0 ? [slot(i)] : [])));
    const seated = CONNECTORS_ORDER.filter((id) => !out.has(id));
    return {
      key: seated.join(),
      node: createElement(EvaConnectors, { value: seated, interactive: false, sweepOnMount: true, labels: "codes", absoluteLines: false, borderLine: false }),
    };
  });
}

/** The group's carrier wave: the two tubes pull apart when a service is down or pending. */
export function carrierWave(group: string, w: number, h: number): Panel {
  return panel(w, h, (m) => {
    const xs = watched(m, group);
    const phase = xs.some((x) => x.s === 0) ? 38 : xs.some((x) => x.s === 2) ? 24 : 4;
    const ms = median(xs);
    return {
      key: `${phase}:${ms}`,
      node: createElement(EvaWaveform, { phase, title: "CARRIER", subtitle: "搬送波", readout: { label: "MEDIAN", value: ms ?? "—", unit: "ms" }, height: h - 110 }),
    };
  });
}

/** The group's average response time over the recent checks. */
export function loadArea(group: string, w: number, h: number): Panel {
  return panel(w, h, (m) => {
    const xs = watched(m, group);
    const n = Math.min(POINTS, Math.max(2, ...xs.map((x) => x.hist.length)));
    const data = Array.from({ length: n }, (_, i) => {
      const v = xs.flatMap((x) => x.hist[x.hist.length - n + i] ?? []);
      return { i, ms: v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : 0 };
    });
    return {
      key: JSON.stringify(data),
      node: createElement(EvaAreaChart, { data, xKey: "i", series: [{ key: "ms", label: "average ms", tone: "mint" }], axes: true, title: "AVERAGE RESPONSE", titleJp: "平均", height: h - 92, formatX: () => "" }),
    };
  });
}

/** Three figures for the group: how many answer, 24 h uptime and median response. */
export function statStack(group: string, w: number, h: number): Panel {
  return panel(w, h, (m) => {
    const xs = watched(m, group);
    const up = xs.filter((x) => x.s === 1).length;
    const ups = xs.flatMap((x) => (x.up == null ? [] : [x.up]));
    const avg = ups.length ? ups.reduce((a, b) => a + b, 0) / ups.length : null;
    const ms = median(xs);
    const tile = (props: Parameters<typeof EvaStatTile>[0]) => createElement(EvaStatTile, { key: String(props.label), ...props });
    return {
      key: `${up}/${xs.length}:${avg}:${ms}`,
      node: createElement("div", { className: "rp-stats" },
        tile({ label: "ONLINE", labelJp: "稼働", value: `${up}/${xs.length}`, tone: up === xs.length ? "ok" : "alert" }),
        tile({ label: "24H UPTIME", labelJp: "稼働率", value: avg == null ? "—" : avg.toFixed(1), unit: "%", tone: avg == null || avg > 99 ? "ok" : "warn" }),
        tile({ label: "RESPONSE", labelJp: "応答", value: ms ?? "—", unit: "ms" })),
    };
  });
}

/** Pairs of (wide, narrow) panels. Pages take them in turn, so neighbours never look alike. */
export const MIXES = [
  [responseChart, uptimeBars],
  [latencyColumns, connectorWall],
  [carrierWave, statStack],
  [loadArea, uptimeBars],
  [responseChart, connectorWall],
] as const;

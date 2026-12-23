// Desktop extras for the Prism's group faces: library components fed with that group's own readings.
import { createElement, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import type { AreaTone } from "~/components/evangelion/area-chart";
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

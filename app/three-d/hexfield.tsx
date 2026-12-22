import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { EvaHexField, type EvaHexFieldTag } from "~/components/evangelion/hex-field";
import type { SceneModel } from "~/lib/scene-model";
import { box, type Piece } from "./ui";

const TAG: Record<number, string> = { 0: "LOST", 2: "PENDING", 3: "STANDBY" };

/** The Default page's hex field as a Prism panel: calm when nominal, trouble spreading over it in proportion to what is affected. */
export function hexField(w = 640, h = 330): Piece & { dispose(): void } {
  const el = box("hexf", w, h, "");
  const root = createRoot(el);
  let last = "";
  return {
    el,
    update(m: SceneModel) {
      const by = (s: number) => m.services.filter((x) => x.s === s);
      const down = by(0), pending = by(2), standby = by(3);
      const troubled = [...down, ...pending];
      const affected = [...troubled, ...standby];
      const reach = m.summary.total ? troubled.length / m.summary.total : 0;
      const tags: EvaHexFieldTag[] = affected.slice(0, 3).map((x) => ({ code: TAG[x.s as number], label: x.name.toUpperCase() }));
      const props = {
        mode: (m.stale || !troubled.length ? "operation" : "spread") as "operation" | "spread",
        intensity: m.stale ? 30 : 74,
        spreadProgress: troubled.length ? Math.min(1, 0.22 + reach * 1.6) : undefined,
        nameplate: `A.T. FIELD · ${m.site}`,
        title: "",
        tags: m.stale ? [] : tags,
        alarm: m.stale ? { line: "断絶", word: "NO LINK" } : down.length ? { line: "警報", word: "ALERT" } : pending.length ? { line: "注意", word: "PENDING" } : null,
        interactive: false,
        ariaLabel: `${m.summary.up} of ${m.summary.total} services online`,
      };
      const key = JSON.stringify(props);
      if (key === last) return;
      last = key;
      root.render(createElement(EvaHexField, props));
    },
    dispose: () => queueMicrotask(() => root.unmount()),
  };
}

import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import type { EvaTopoMarker, EvaTopoSpike, TopoMarkerShape, TopoTone } from "~/components/evangelion/topo-map";
import { buildHills, ceilingOf, hillRadius, sampleHills, SLOW_MS, type HillState } from "~/lib/terrain";
import type { MonitorView, ServiceView } from "~/lib/types";

// three.js is large: load the map only in the browser, after the rest of the page
const EvaTopoMap = lazy(() => import("~/components/evangelion/topo-map").then((m) => ({ default: m.EvaTopoMap })));

const LOOK: Record<HillState, { tone: TopoTone; shape: TopoMarkerShape; word: string }> = {
  up: { tone: "mint", shape: "ring", word: "UP" },
  slow: { tone: "yellow", shape: "pin", word: "SLOW" },
  pending: { tone: "amber", shape: "pin", word: "PENDING" },
  standby: { tone: "blue", shape: "diamond", word: "STANDBY" },
  down: { tone: "red", shape: "octahedron", word: "DOWN" },
};
const HEIGHT = 520;

export function Terrain({ services, monitors, stale }: { services: ServiceView[]; monitors: MonitorView[]; stale: boolean }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const hills = useMemo(() => {
    const byName = new Map(monitors.map((m) => [m.name, m]));
    return buildHills(services.flatMap((s) => {
      const m = s.monitor ? byName.get(s.monitor) : undefined;
      return m ? [{ label: s.name, group: s.group, m }] : [];
    }));
  }, [services, monitors]);

  // the component rebuilds its surface when the sampler changes, so only change it when the heights do
  const key = hills.map((h) => `${h.name}:${h.height}`).join("|");
  const surface = useMemo(() => {
    const r = hillRadius(hills.length);
    return { type: "custom" as const, sample: (x: number, z: number) => sampleHills(hills, x, z, r), range: [0, ceilingOf(hills)] as [number, number] };
  }, [key]);

  const markers: EvaTopoMarker[] = hills.map((h) => ({
    id: h.name,
    label: h.name.toUpperCase(),
    detail: h.state === "down" ? "DOWN · no reply" : `${h.height} ms · ${LOOK[h.state].word}`,
    x: h.x, z: h.z, tone: LOOK[h.state].tone, shape: LOOK[h.state].shape,
  }));
  const spikes: EvaTopoSpike[] = hills.filter((h) => h.state === "down").slice(0, 6)
    .map((h) => ({ id: h.name, x: h.x, z: h.z, tone: "red", label: h.name.toUpperCase(), amplitude: 1.1, radius: 0.12 }));
  const down = hills.filter((h) => h.state === "down").length;
  const slow = hills.filter((h) => h.state === "slow").length;
  const badge = stale ? "LINK LOST" : down ? `${down} DOWN` : slow ? `${slow} SLOW` : "NOMINAL";

  if (!hills.length) return null;
  return (
    <section className="group terrain">
      <div className="group-head">
        <h2>SERVICE TERRAIN</h2>
        <span className="group-line" />
      </div>
      <div className="terrain-map" style={{ minHeight: HEIGHT + 56 }}>
        {mounted && (
          <Suspense fallback={null}>
            <EvaTopoMap
              surface={surface}
              unit="MS"
              step={50}
              markers={markers}
              spikes={spikes}
              height={HEIGHT}
              controls
              frame
              elevationRuler
              interactive
              ariaLabel={`Service terrain: ${hills.length} services, ${down} down, ${slow} slower than ${SLOW_MS} ms.`}
              header={{
                title: "RESPONSE TIME · ONE HILL PER SERVICE",
                jp: "応答地形",
                subtitle: `Height = median of the last 10 checks · clustered by group · hover a marker for details`,
                badge,
                badgeTone: stale ? "amber" : down ? "red" : slow ? "yellow" : "mint",
              }}
            />
          </Suspense>
        )}
      </div>
    </section>
  );
}

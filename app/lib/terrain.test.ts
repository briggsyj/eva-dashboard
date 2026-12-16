import { describe, expect, it } from "vitest";
import { buildHills, ceilingOf, recentMedian, sampleHills } from "./terrain";
import type { BeatStatus, MonitorView } from "./types";

const mon = (status: BeatStatus, pings: (number | null)[]): MonitorView => ({
  id: 0, ref: "x", name: "x", group: "G", status, ping: pings.at(-1) ?? null, uptime24: 1, beats: [], pings, message: "",
});

describe("recentMedian", () => {
  it("uses the last 10 replies only", () => expect(recentMedian([900, 900, 900, ...Array(10).fill(20)])).toBe(20));
  it("skips beats without a reply", () => expect(recentMedian([10, null, 30, null])).toBe(20));
  it("null without replies", () => expect(recentMedian([null, null])).toBeNull());
});

describe("status-dashboard: Service terrain", () => {
  it("One down, one slow", () => {
    const hills = buildHills([
      { label: "Immich", group: "Life", m: mon(0, [40, 40, null]) },
      { label: "Grafana", group: "Infra", m: mon(1, Array(10).fill(420)) },
      { label: "Gitea", group: "Infra", m: mon(1, [30, 32, 31]) },
    ]);
    const by = Object.fromEntries(hills.map((h) => [h.name, h]));
    expect(by.Immich).toMatchObject({ height: 0, state: "down" });
    expect(by.Grafana).toMatchObject({ height: 420, state: "slow" });
    expect(by.Gitea).toMatchObject({ height: 31, state: "up" });
  });

  it("maps pending and standby", () => {
    const [p, s] = buildHills([
      { label: "A", group: "G", m: mon(2, [50]) },
      { label: "B", group: "G", m: mon(3, [50]) },
    ]);
    expect([p.state, s.state]).toEqual(["pending", "standby"]);
  });

  it("keeps each group together and every hill inside the visible plane", () => {
    const svc = ["Life", "Life", "Life", "Home", "Home", "Infra"].map((group, i) => ({ label: `s${i}`, group, m: mon(1, [10]) }));
    const hills = buildHills(svc);
    for (const h of hills) expect(Math.max(Math.abs(h.x), Math.abs(h.z))).toBeLessThanOrEqual(0.62);
    const centre = (g: string) => {
      const m = hills.filter((h) => h.group === g);
      return [m.reduce((a, h) => a + h.x, 0) / m.length, m.reduce((a, h) => a + h.z, 0) / m.length];
    };
    const [lx, lz] = centre("Life"), [hx, hz] = centre("Home");
    expect(Math.hypot(lx - hx, lz - hz)).toBeGreaterThan(0.4);
  });

  it("the surface peaks at a hill's height", () => {
    const hills = buildHills([{ label: "A", group: "G", m: mon(1, [200]) }]);
    expect(Math.round(sampleHills(hills, hills[0].x, hills[0].z))).toBe(200);
    expect(sampleHills(hills, 0.95, 0.95)).toBeLessThan(1);
  });

  it("scale is at least 500 ms", () => {
    expect(ceilingOf([])).toBe(500);
    expect(ceilingOf(buildHills([{ label: "A", group: "G", m: mon(1, [880]) }]))).toBe(1050);
  });
});

import { describe, expect, it } from "vitest";
import { overallOf, summarise } from "./status";
import type { BeatStatus, MonitorView } from "./types";

const mon = (name: string, status: BeatStatus, o: Partial<MonitorView> = {}): MonitorView => ({
  id: 0, ref: name, name, group: "G", status, ping: 20, uptime24: 1, beats: [], pings: [], message: "", ...o,
});

describe("status-dashboard: Overall state", () => {
  it("One down, one pending: down", () => expect(overallOf([1, 0, 2])).toBe("down"));
  it("pending without down: pending", () => expect(overallOf([1, 2, 3])).toBe("pending"));
  it("standby only: standby", () => expect(overallOf([1, 3])).toBe("standby"));
  it("all up: nominal", () => expect(overallOf([1, 1])).toBe("nominal"));
  it("no monitors: nominal", () => expect(overallOf([])).toBe("nominal"));
});

describe("summary figures", () => {
  it("counts up monitors, averages known uptimes and finds the slowest", () => {
    const s = summarise([
      mon("Immich", 0, { ping: null, uptime24: 0.9 }),
      mon("Mealie", 2, { ping: 1840, uptime24: 1 }),
      mon("Frigate", 1, { ping: 12, uptime24: null }),
    ]);
    expect(s).toMatchObject({ total: 3, up: 1, avgUptime: 0.95, overall: "down" });
    expect(s.slowest?.name).toBe("Mealie");
  });

  it("no uptimes or pings: nulls", () => {
    expect(summarise([mon("A", 1, { ping: null, uptime24: null })])).toMatchObject({ avgUptime: null, slowest: null });
  });
});

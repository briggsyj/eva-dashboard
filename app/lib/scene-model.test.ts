import { describe, expect, it } from "vitest";
import { buildSceneModel, groupState, hostTree, structureKey, UNLISTED, type PageInput } from "./scene-model";
import type { MonitorView, ServiceView, StatusPayload, SystemPayload } from "./types";

const mon = (name: string, o: Partial<MonitorView> = {}): MonitorView => ({
  id: name.length, ref: name, name, group: "Kuma", status: 1, ping: 40, uptime24: 0.999, beats: [1, 1], message: "", pings: [30, 50], ...o,
});
const svc = (name: string, group: string, o: Partial<ServiceView> = {}): ServiceView => ({
  name, description: name, group, url: `http://${name}.lan`, copy: null, iconPath: null, iconSrc: null, monitor: name, monitorExplicit: false, internal: false, ...o,
});
const page = (o: Partial<PageInput> = {}): PageInput => ({
  title: "HOME // STATUS", site: "HOME LAB", groups: ["Life", "Infra"],
  services: [svc("Immich", "Life"), svc("Mealie", "Life"), svc("Grafana", "Infra", { monitor: null })],
  hosts: [
    { name: "switch", monitor: null, hasGlances: false, group: null, kind: "Switch", via: [] },
    { name: "pve-1", monitor: null, hasGlances: true, group: null, kind: "server", via: ["switch"] },
    { name: "pi", monitor: "pi", hasGlances: false, group: null, kind: null, via: ["switch", "pve-1"] },
  ],
  internet: { monitor: "1.1.1.1", label: "1.1.1.1", warnMs: 100 },
  ...o,
});
const status = (monitors: MonitorView[], ok = true): StatusPayload => ({ ok, lastOkAt: null, incident: null, monitors });
const system: SystemPayload = { hosts: [{ name: "pve-1", metrics: { cpu: 25, mem: 50, disk: 75, net: 1, rxMbit: 8, txMbit: 0.8 } }], history: [], sampleMs: 10000 };

describe("buildSceneModel", () => {
  const monitors = [mon("Immich", { status: 0, ping: null, since: "2026-12-18T00:00:00Z" }), mon("Mealie", { status: 2, ping: 900 }), mon("pi"), mon("1.1.1.1", { ping: 12 }), mon("Backups")];
  const m = buildSceneModel(page(), status(monitors), system, false);

  it("matches services to monitors and keeps unmonitored ones", () => {
    expect(m.services.map((s) => [s.name, s.s, s.ms])).toEqual([["Immich", 0, null], ["Mealie", 2, 900], ["Grafana", "none", null], ["Backups", 1, 40]]);
    expect(m.services[0].since).toBe(Date.parse("2026-12-18T00:00:00Z"));
    expect(m.services[1].up).toBe(99.9);
  });

  it("puts monitors nothing uses under UNLISTED, after the config's groups", () => {
    expect(m.groups).toEqual(["Life", "Infra", UNLISTED]);
    expect(m.services.at(-1)?.group).toBe(UNLISTED);
  });

  it("flags a named monitor that is missing", () => {
    const x = buildSceneModel(page({ services: [svc("Lidarr", "Media", { monitorExplicit: true })], groups: ["Media"] }), status([]), system, false);
    expect(x.services[0].s).toBe("missing");
  });

  it("host state: monitor first, then Glances answering, else none", () => {
    expect(m.hosts.map((h) => [h.name, h.s])).toEqual([["switch", "none"], ["pve-1", 1], ["pi", 1]]);
    const failed = buildSceneModel(page(), status(monitors), { ...system, hosts: [{ name: "pve-1", metrics: null, error: "timeout" }] }, false);
    expect(failed.hosts[1].s).toBe(0);
  });

  it("Glances readings as fractions and bytes per second; kind lower-cased", () => {
    expect(m.hosts[1]).toMatchObject({ cpu: 0.25, mem: 0.5, disk: 0.75, rx: 1e6, tx: 1e5 });
    expect(m.hosts[0].kind).toBe("switch");
  });

  it("internet latency and summary", () => {
    expect(m.internet).toMatchObject({ label: "1.1.1.1", ms: 12, warnMs: 100, s: 1 });
    expect(m.summary).toMatchObject({ overall: "down", total: 5, up: 3, median: 900 });
  });

  it("group state is the worst state", () => {
    expect(groupState(m, "Life")).toBe(0);
    expect(groupState(m, "Infra")).toBe(1);
  });

  it("structure key ignores status but not layout", () => {
    const again = buildSceneModel(page(), status(monitors.map((x) => ({ ...x, status: 1 as const }))), system, true);
    expect(structureKey(again)).toBe(structureKey(m));
    const moved = buildSceneModel(page({ groups: ["Life", "Infra"], services: [svc("Immich", "Infra")] }), status(monitors), system, false);
    expect(structureKey(moved)).not.toBe(structureKey(m));
  });
});

describe("hostTree", () => {
  it("first via is the parent, further vias are extra links", () => {
    const m = buildSceneModel(page(), status([]), system, false);
    const { roots, by } = hostTree(m.hosts);
    expect(roots.map((r) => r.h.name)).toEqual(["switch"]);
    expect(by.get("switch")?.kids.map((k) => k.h.name)).toEqual(["pve-1", "pi"]);
    expect(by.get("pi")?.extra.map((k) => k.h.name)).toEqual(["pve-1"]);
  });
});

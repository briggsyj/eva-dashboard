import { describe, expect, it } from "vitest";
import { BEATS_SHOWN, parseHeartbeats, parseKumaTime, parsePage } from "./kuma-normalize";
import page from "./__fixtures__/status-page.json";
import incident from "./__fixtures__/heartbeats-incident.json";
import nominal from "./__fixtures__/heartbeats-nominal.json";
import edge from "./__fixtures__/heartbeats-edge.json";

const byName = <T extends { name: string }>(list: T[], name: string) => list.find((m) => m.name === name)!;
const edgeMonitors = [
  { id: 1, name: "Maint", group: "G" },
  { id: 2, name: "Fresh", group: "G" },
  { id: 3, name: "Odd", group: "G" },
];

describe("status page (kuma-status: Monitors come from the status page)", () => {
  it("lists each monitor with id, name and group", () => {
    const { monitors } = parsePage(page);
    expect(monitors).toEqual([
      { id: 1, name: "Jellyfin", group: "Media" },
      { id: 3, name: "Radarr", group: "Media" },
      { id: 5, name: "Immich", group: "Media" },
    ]);
  });

  it("Page not published: fails with an error saying so", () => {
    expect(() => parsePage({})).toThrow(/no publicGroupList.*not published/);
    expect(() => parsePage({ msg: "Not Found" })).toThrow(/publicGroupList/);
  });

  it("Incident posted: reports title, content and style", () => {
    expect(parsePage(page).incident).toEqual({ title: "ISP outage", content: "Fibre down in the street; ETA 18:00.", style: "warning" });
    expect(parsePage({ ...page, incident: null }).incident).toBeNull();
  });
});

describe("heartbeats (kuma-status: Monitor state)", () => {
  const { monitors } = parsePage(page);

  it("maps 0 down, 1 up, 2 pending from the latest heartbeat", () => {
    const out = parseHeartbeats(incident, monitors);
    expect(byName(out, "Jellyfin").status).toBe(1);
    expect(byName(out, "Radarr").status).toBe(2);
    expect(byName(out, "Immich").status).toBe(0);
    expect(parseHeartbeats(nominal, monitors).every((m) => m.status === 1)).toBe(true);
  });

  it("Maintenance reads as up", () => {
    const m = byName(parseHeartbeats(edge, edgeMonitors), "Maint");
    expect(m.status).toBe(1);
    expect(m.beats).toEqual([1, 1, 1]);
  });

  it("No heartbeat yet: pending with that message", () => {
    const m = byName(parseHeartbeats(edge, edgeMonitors), "Fresh");
    expect(m).toMatchObject({ status: 2, ping: null, message: "No heartbeat yet", beats: [], since: undefined });
  });

  it("treats any other status value as pending", () => {
    expect(byName(parseHeartbeats(edge, edgeMonitors), "Odd").status).toBe(2);
  });

  it("fails when the answer has no heartbeat list", () => {
    expect(() => parseHeartbeats({}, monitors)).toThrow(/heartbeatList/);
  });
});

describe("heartbeats (kuma-status: Monitor details)", () => {
  const out = parseHeartbeats(incident, parsePage(page).monitors);

  it("Recent history: only the latest 48 of 100 beats, oldest first, with pings", () => {
    const raw = incident.heartbeatList["5"];
    expect(raw).toHaveLength(100);
    const immich = byName(out, "Immich");
    expect(BEATS_SHOWN).toBe(48);
    expect(immich.beats).toHaveLength(48);
    expect(immich.pings).toHaveLength(48);
    expect(immich.beats).toEqual(raw.slice(-48).map((b) => b.status));
    expect(immich.pings).toEqual(raw.slice(-48).map((b) => b.ping));
  });

  it("reports latest ping, 24h uptime and message", () => {
    expect(byName(out, "Immich")).toMatchObject({ ping: null, uptime24: 0.912, message: "connect ECONNREFUSED 10.0.0.12:2283" });
    expect(byName(out, "Radarr")).toMatchObject({ ping: 1840 });
    expect(byName(parseHeartbeats(edge, edgeMonitors), "Fresh").uptime24).toBeNull();
  });
});

describe("heartbeats (kuma-status: Current streak start)", () => {
  it("Down streak: begins at the first of the last eight down beats", () => {
    const raw = incident.heartbeatList["5"];
    expect(raw.slice(-9).map((b) => b.status)).toEqual([1, 0, 0, 0, 0, 0, 0, 0, 0]);
    const immich = byName(parseHeartbeats(incident, parsePage(page).monitors), "Immich");
    expect(immich.since).toBe(parseKumaTime(raw[raw.length - 8].time));
  });

  it("counts maintenance as part of an up streak", () => {
    expect(byName(parseHeartbeats(edge, edgeMonitors), "Maint").since).toBe("2026-12-11T03:00:00.000Z");
  });

  it("reads Kuma times as UTC", () => {
    expect(parseKumaTime("2026-12-11 03:38:00")).toBe("2026-12-11T03:38:00.000Z");
    expect(parseKumaTime("2026-12-11T03:38:00+01:00")).toBe("2026-12-11T02:38:00.000Z");
    expect(parseKumaTime("nonsense")).toBeUndefined();
    expect(parseKumaTime(42)).toBeUndefined();
  });
});

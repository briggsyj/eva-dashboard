import { describe, expect, it } from "vitest";
import { parseGlances } from "./glances-parse";

const quicklook = { cpu: 20.7, mem: 55.1, swap: 0, load: 3 };
const fs = [{ mnt_point: "/", percent: 31.2 }, { mnt_point: "/mnt/data", percent: 78 }];
const iface = (name: string, rxBytes: number, txBytes: number) => ({ interface_name: name, bytes_recv_rate_per_sec: rxBytes, bytes_sent_rate_per_sec: txBytes });
const mbit = (m: number) => (m * 1e6) / 8;
const network = [iface("lo", mbit(900), mbit(900)), iface("docker0", mbit(5), mbit(5)), iface("eth0", mbit(250), mbit(40))];
const opts = { disk: "/", iface: null, linkMbit: 1000 };

describe("host-metrics: Readings", () => {
  it("reports CPU, memory, disk and rates", () => {
    expect(parseGlances(quicklook, fs, network, opts)).toEqual({ cpu: 20.7, mem: 55.1, disk: 31.2, net: 25, rxMbit: 250, txMbit: 40 });
  });

  it("Disk mount not found: disk missing, the rest still reported", () => {
    const r = parseGlances(quicklook, [{ mnt_point: "/", percent: 31.2 }], network, { ...opts, disk: "/mnt/data" });
    expect(r.disk).toBeNull();
    expect(r).toMatchObject({ cpu: 20.7, mem: 55.1, rxMbit: 250 });
  });

  it("reads the configured disk", () => {
    expect(parseGlances(quicklook, fs, network, { ...opts, disk: "/mnt/data" }).disk).toBe(78);
  });

  it("treats missing or malformed answers as missing values, not errors", () => {
    expect(parseGlances(null, "oops", undefined, opts)).toEqual({ cpu: null, mem: null, disk: null, net: null, rxMbit: null, txMbit: null });
  });
});

describe("host-metrics: Network interface choice", () => {
  it("Busiest interface: eth0 over docker0, loopback ignored", () => {
    expect(parseGlances(quicklook, fs, network, opts)).toMatchObject({ rxMbit: 250, txMbit: 40 });
  });

  it("uses the named interface", () => {
    expect(parseGlances(quicklook, fs, network, { ...opts, iface: "docker0" })).toMatchObject({ rxMbit: 5, txMbit: 5 });
  });

  it("named interface missing: network missing", () => {
    expect(parseGlances(quicklook, fs, network, { ...opts, iface: "wlan0" })).toMatchObject({ net: null, rxMbit: null, txMbit: null });
  });
});

describe("host-metrics: Network load percent", () => {
  it("Gigabit link: 250 in / 40 out is 25%", () => {
    expect(parseGlances(quicklook, fs, network, opts).net).toBe(25);
  });

  it("uses the busier direction and caps at 100", () => {
    expect(parseGlances(quicklook, fs, [iface("eth0", mbit(10), mbit(60))], { ...opts, linkMbit: 100 }).net).toBe(60);
    expect(parseGlances(quicklook, fs, [iface("eth0", mbit(900), 0)], { ...opts, linkMbit: 100 }).net).toBe(100);
  });
});

describe("host-metrics: Glances API versions", () => {
  const v5 = [
    { interface_name: "lo", bytes_recv: mbit(900), bytes_sent: mbit(900) },
    { interface_name: "eth0", bytes_recv: mbit(250), bytes_sent: mbit(40), bytes_recv_cumul: 9e12, bytes_sent_cumul: 9e12 },
  ];

  it("v5: reads the per-second rates from bytes_recv/bytes_sent", () => {
    expect(parseGlances(quicklook, fs, v5, { ...opts, api: 5 })).toEqual({ cpu: 20.7, mem: 55.1, disk: 31.2, net: 25, rxMbit: 250, txMbit: 40 });
  });

  it("v4: ignores bytes_recv, which there counts bytes since the last refresh", () => {
    const v4 = [{ interface_name: "eth0", bytes_recv: 1, bytes_sent: 1, bytes_recv_rate_per_sec: mbit(250), bytes_sent_rate_per_sec: mbit(40) }];
    expect(parseGlances(quicklook, fs, v4, { ...opts, api: 4 })).toMatchObject({ rxMbit: 250, txMbit: 40 });
  });
});

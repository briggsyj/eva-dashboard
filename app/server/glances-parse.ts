import type { HostMetrics } from "~/lib/types";

/**
 * Reads Glances REST (API v4) answers. Field names follow the Glances docs
 * (quicklook.cpu/mem, fs[].mnt_point/percent, network[].bytes_*_rate_per_sec)
 * but are NOT yet checked against a real instance: `npm run check:kuma` will
 * grow a Glances check. Anything missing becomes null rather than an error.
 */
type Json = Record<string, unknown>;
const isObj = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const list = (v: unknown): Json[] => (Array.isArray(v) ? v.filter(isObj) : []);

export interface GlancesOpts { disk: string; iface: string | null; linkMbit: number }

export function parseGlances(quicklook: unknown, fs: unknown, network: unknown, o: GlancesOpts): HostMetrics {
  const q = isObj(quicklook) ? quicklook : {};
  const mounts = list(fs);
  const mount = mounts.find((m) => m.mnt_point === o.disk) ?? null;

  const nets = list(network).filter((n) => n.interface_name !== "lo");
  const rate = (n: Json, k: string) => num(n[k]) ?? 0;
  const iface = o.iface
    ? nets.find((n) => n.interface_name === o.iface)
    : [...nets].sort((a, b) => rate(b, "bytes_recv_rate_per_sec") + rate(b, "bytes_sent_rate_per_sec") - rate(a, "bytes_recv_rate_per_sec") - rate(a, "bytes_sent_rate_per_sec"))[0];
  const rx = iface ? num(iface.bytes_recv_rate_per_sec) : null;
  const tx = iface ? num(iface.bytes_sent_rate_per_sec) : null;
  const rxMbit = rx == null ? null : (rx * 8) / 1e6;
  const txMbit = tx == null ? null : (tx * 8) / 1e6;
  const peak = Math.max(rxMbit ?? 0, txMbit ?? 0);

  return {
    cpu: num(q.cpu),
    mem: num(q.mem),
    disk: mount ? num(mount.percent) : null,
    net: rxMbit == null && txMbit == null ? null : Math.min(100, (peak / o.linkMbit) * 100),
    rxMbit,
    txMbit,
  };
}

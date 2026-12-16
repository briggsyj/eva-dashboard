import type { HostMetrics } from "~/lib/types";

/**
 * Reads Glances REST answers, API v4 or v5. Both serve quicklook.cpu/mem and
 * fs[].mnt_point/percent. Network rates differ: v4 has bytes_*_rate_per_sec
 * (bytes_* there is bytes since the last refresh), v5 puts the per-second rate
 * in bytes_recv/bytes_sent. Anything missing becomes null rather than an error.
 */
type Json = Record<string, unknown>;
const isObj = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const list = (v: unknown): Json[] => (Array.isArray(v) ? v.filter(isObj) : []);

/** The Glances REST API versions the dashboard reads, newest first. */
export const GLANCES_APIS = [5, 4] as const;
export type GlancesApi = (typeof GLANCES_APIS)[number];

export interface GlancesOpts { disk: string; iface: string | null; linkMbit: number; api?: GlancesApi }

/** The network entry's receive and send rates in bytes per second, for the given API version. */
export function netRates(n: unknown, api: GlancesApi = 4): { rx: number | null; tx: number | null } {
  if (!isObj(n)) return { rx: null, tx: null };
  return api === 5 ? { rx: num(n.bytes_recv), tx: num(n.bytes_sent) } : { rx: num(n.bytes_recv_rate_per_sec), tx: num(n.bytes_sent_rate_per_sec) };
}

export function parseGlances(quicklook: unknown, fs: unknown, network: unknown, o: GlancesOpts): HostMetrics {
  const q = isObj(quicklook) ? quicklook : {};
  const mounts = list(fs);
  const mount = mounts.find((m) => m.mnt_point === o.disk) ?? null;

  const nets = list(network).filter((n) => n.interface_name !== "lo");
  const total = (n: Json) => {
    const r = netRates(n, o.api);
    return (r.rx ?? 0) + (r.tx ?? 0);
  };
  const iface = o.iface ? nets.find((n) => n.interface_name === o.iface) : [...nets].sort((a, b) => total(b) - total(a))[0];
  const { rx, tx } = netRates(iface, o.api);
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

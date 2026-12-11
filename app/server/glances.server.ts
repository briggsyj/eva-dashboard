import type { HostReading } from "~/lib/types";
import type { HostConfig } from "./config.server";
import { parseGlances } from "./glances-parse";

const SAMPLE_MS = Number(process.env.SYSTEM_SAMPLE_MS ?? 10_000);
const MAX_POINTS = 60;
const TTL = Math.min(5_000, SAMPLE_MS / 2);
const TIMEOUT = 4_000;
const cache = new Map<string, { at: number; value: Promise<HostReading> }>();

async function get(base: string, path: string): Promise<unknown> {
  const res = await fetch(`${base}/api/4/${path}`, { signal: AbortSignal.timeout(TIMEOUT), headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`${path} answered HTTP ${res.status}`);
  return res.json();
}

async function read(h: HostConfig): Promise<HostReading> {
  if (!h.glances) return { name: h.name, metrics: null };
  try {
    const [q, fs, net] = await Promise.all([get(h.glances, "quicklook"), get(h.glances, "fs"), get(h.glances, "network")]);
    return { name: h.name, metrics: parseGlances(q, fs, net, h) };
  } catch (e) {
    const msg = e instanceof Error ? (e.cause instanceof Error ? `${e.message}: ${e.cause.message}` : e.message) : String(e);
    console.warn(`[glances] ${h.name}: ${msg}`);
    return { name: h.name, metrics: null, error: msg };
  }
}

/** One reading per host, cached briefly so many open tabs cost one request. */
export function readHosts(hosts: readonly HostConfig[]): Promise<HostReading[]> {
  return Promise.all(
    hosts.map((h) => {
      const hit = cache.get(h.name);
      if (hit && Date.now() - hit.at < TTL) return hit.value;
      const value = read(h);
      cache.set(h.name, { at: Date.now(), value });
      return value;
    }),
  );
}

const history: Record<string, number | null>[] = [];
let sampler: ReturnType<typeof setInterval> | null = null;

/** Records CPU per host every SAMPLE_MS from the first request on, so the chart has a past to draw. */
export function startSampling(hosts: readonly HostConfig[]) {
  if (sampler || !hosts.some((h) => h.glances)) return;
  const tick = async () => {
    const readings = await readHosts(hosts);
    history.push(Object.fromEntries(readings.map((r) => [r.name, r.metrics?.cpu ?? null])));
    if (history.length > MAX_POINTS) history.shift();
  };
  void tick();
  sampler = setInterval(() => void tick(), SAMPLE_MS);
  sampler.unref();
}

export async function getSystem(hosts: readonly HostConfig[]) {
  startSampling(hosts);
  return { hosts: await readHosts(hosts), history: [...history], sampleMs: SAMPLE_MS };
}

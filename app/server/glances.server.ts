import type { HostReading } from "~/lib/types";
import type { HostConfig } from "./config.server";
import { GLANCES_APIS, type GlancesApi, parseGlances } from "./glances-parse";

const SAMPLE_MS = Number(process.env.SYSTEM_SAMPLE_MS ?? 10_000);
const MAX_POINTS = 60;
const TTL = Math.min(5_000, SAMPLE_MS / 2);
const TIMEOUT = 4_000;
const cache = new Map<string, { at: number; value: Promise<HostReading> }>();

/** The API version each Glances address answered last; forgotten when that version stops answering. */
const apis = new Map<string, GlancesApi>();

class NotFound extends Error {}

async function get(base: string, auth: string | null, api: GlancesApi, path: string): Promise<unknown> {
  const headers: Record<string, string> = { accept: "application/json" };
  if (auth) headers.authorization = auth;
  const res = await fetch(`${base}/api/${api}/${path}`, { signal: AbortSignal.timeout(TIMEOUT), headers });
  if (res.status === 404) throw new NotFound(`${path} answered HTTP 404 on /api/${api}`);
  if (res.status === 401) throw new Error(auth ? `${path} answered HTTP 401: Glances refused the user name or password` : `${path} answered HTTP 401: Glances wants a login; set glances_password_env for this machine`);
  if (!res.ok) throw new Error(`${path} answered HTTP ${res.status}`);
  return res.json();
}

const fetchAll = (base: string, auth: string | null, api: GlancesApi) => Promise.all([get(base, auth, api, "quicklook"), get(base, auth, api, "fs"), get(base, auth, api, "network")]);

/** Reads with the version that answered last; on a 404, tries each version, newest first, and keeps the first that answers. */
async function readAny(base: string, auth: string | null): Promise<{ api: GlancesApi; answers: unknown[] }> {
  const known = apis.get(base);
  const order = known ? [known, ...GLANCES_APIS.filter((v) => v !== known)] : [...GLANCES_APIS];
  let last: unknown;
  for (const api of order) {
    try {
      const answers = await fetchAll(base, auth, api);
      apis.set(base, api);
      return { api, answers };
    } catch (e) {
      if (!(e instanceof NotFound)) throw e;
      apis.delete(base);
      last = e;
    }
  }
  throw new Error(`no Glances API v${GLANCES_APIS.join(" or v")} here (${last instanceof Error ? last.message : String(last)})`);
}

async function read(h: HostConfig): Promise<HostReading> {
  if (!h.glances) return { name: h.name, metrics: null };
  try {
    const { api, answers: [q, fs, net] } = await readAny(h.glances, h.glancesAuth);
    return { name: h.name, metrics: parseGlances(q, fs, net, { ...h, api }) };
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

/** After a config reload: sample the new machine list (CPU history is kept for machines that remain). */
export function restartSampling(hosts: readonly HostConfig[]) {
  if (sampler) clearInterval(sampler);
  sampler = null;
  cache.clear();
  startSampling(hosts);
}

export async function getSystem(hosts: readonly HostConfig[]) {
  startSampling(hosts);
  return { hosts: await readHosts(hosts), history: [...history], sampleMs: SAMPLE_MS };
}

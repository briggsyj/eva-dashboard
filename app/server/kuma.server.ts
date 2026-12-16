import type { StatusPayload } from "~/lib/types";
import { parseHeartbeats, parsePage, type ParsedPage } from "./kuma-normalize";

/** empty = no Kuma: status comes from URL checks alone */
const KUMA_URL = (process.env.KUMA_URL ?? "").trim().replace(/\/+$/, "");
const SLUG = process.env.STATUS_SLUG ?? "home";
const PAGE_TTL = Number(process.env.POLL_PAGE_MS ?? 300_000);
const BEAT_TTL = 10_000; // browsers poll every ~30s; this only shields Kuma from many tabs
const TIMEOUT = 8_000;

async function getJson(path: string): Promise<unknown> {
  const res = await fetch(`${KUMA_URL}${path}`, { signal: AbortSignal.timeout(TIMEOUT), headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`${path} answered HTTP ${res.status}`);
  return res.json();
}

let page: { at: number; data: ParsedPage } | null = null;
let last: StatusPayload = { ok: false, error: "no data yet", lastOkAt: null, incident: null, monitors: [] };
let lastAt = 0;
let inflight: Promise<StatusPayload> | null = null;

async function refresh(): Promise<StatusPayload> {
  if (!KUMA_URL) {
    last = { ok: true, lastOkAt: new Date().toISOString(), incident: null, monitors: [] };
    lastAt = Date.now();
    return last;
  }
  try {
    if (!page || Date.now() - page.at > PAGE_TTL) {
      page = { at: Date.now(), data: parsePage(await getJson(`/api/status-page/${encodeURIComponent(SLUG)}`)) };
    }
    const monitors = parseHeartbeats(await getJson(`/api/status-page/heartbeat/${encodeURIComponent(SLUG)}`), page.data.monitors, Date.now());
    last = { ok: true, lastOkAt: new Date().toISOString(), incident: page.data.incident, monitors };
  } catch (e) {
    const msg = e instanceof Error ? (e.cause instanceof Error ? `${e.message}: ${e.cause.message}` : e.message) : String(e);
    console.warn(`[kuma] ${msg}`);
    page = null; // re-read the page on recovery in case it changed
    last = { ...last, ok: false, error: msg }; // keep the last good monitors
  }
  lastAt = Date.now();
  return last;
}

/** Latest Kuma status, coalescing concurrent callers and serving a short-lived cache. */
export function getKumaStatus(): Promise<StatusPayload> {
  if (Date.now() - lastAt < BEAT_TTL) return Promise.resolve(last);
  inflight ??= refresh().finally(() => (inflight = null));
  return inflight;
}

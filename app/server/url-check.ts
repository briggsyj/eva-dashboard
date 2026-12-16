import http from "node:http";
import https from "node:https";
import type { BeatStatus, MonitorView } from "~/lib/types";

/**
 * URL checks: the dashboard asks a URL itself, for entries that have no Kuma monitor.
 * Pure parts (probe, results -> MonitorView) live here so the setup check can load them too;
 * the schedule is in checks.server.ts.
 */

export const CHECK_TIMEOUT = 8_000;
export const CHECK_HISTORY = 100;
const BEATS_SHOWN = 48; // as kuma-normalize

/** Something to check: `ref` is the look-up key the config gives the entry as its `monitor`. */
export interface CheckTarget {
  ref: string;
  /** shown on the page: the service or host name, or the internet label */
  name: string;
  group: string;
  url: string;
}

export interface CheckResult {
  /** ms since epoch */
  at: number;
  ok: boolean;
  /** time to the response headers, ms; null on failure */
  ping: number | null;
  message: string;
}

/** One GET, no redirects, certificates not verified: only reachability is wanted. Up = any answer below 500. */
export function probe(url: string, timeout = CHECK_TIMEOUT): Promise<CheckResult> {
  const started = Date.now();
  return new Promise((resolve) => {
    let done = false;
    const finish = (r: Omit<CheckResult, "at">) => {
      if (done) return;
      done = true;
      resolve({ at: started, ...r });
    };
    let req: http.ClientRequest;
    try {
      const u = new URL(url);
      const lib = u.protocol === "https:" ? https : http;
      req = lib.request(u, { method: "GET", headers: { "user-agent": "eva-dashboard", accept: "*/*" }, rejectUnauthorized: false, timeout }, (res) => {
        const code = res.statusCode ?? 0;
        res.resume();
        res.destroy();
        finish(code > 0 && code < 500 ? { ok: true, ping: Date.now() - started, message: `HTTP ${code}` } : { ok: false, ping: null, message: `HTTP ${code}` });
      });
    } catch (e) {
      return finish({ ok: false, ping: null, message: e instanceof Error ? e.message : String(e) });
    }
    req.on("timeout", () => req.destroy(new Error(`no answer within ${timeout % 1000 ? `${timeout} ms` : `${timeout / 1000} s`}`)));
    req.on("error", (e: NodeJS.ErrnoException) => finish({ ok: false, ping: null, message: e.code && !e.message.includes(e.code) ? `${e.code}: ${e.message}` : e.message }));
    req.end();
  });
}

/** State after each result: up; one failure after up (or first) = pending; two or more in a row = down. */
export function beatStates(results: readonly CheckResult[]): BeatStatus[] {
  let fails = 0;
  return results.map((r) => {
    fails = r.ok ? 0 : fails + 1;
    return r.ok ? 1 : fails === 1 ? 2 : 0;
  });
}

/** A check's results (oldest first) as the status a Kuma monitor would have. */
export function checkView(t: CheckTarget, id: number, results: readonly CheckResult[]): MonitorView {
  const base = { id, ref: t.ref, name: t.name, group: t.group };
  const last = results.at(-1);
  if (!last) return { ...base, status: 2, ping: null, uptime24: null, beats: [], pings: [], message: "Not checked yet" };
  const states = beatStates(results);
  const status = states.at(-1)!;
  let i = states.length - 1;
  while (i > 0 && states[i - 1] === status) i--;
  const shown = results.slice(-BEATS_SHOWN);
  return {
    ...base,
    status,
    ping: last.ping,
    uptime24: results.filter((r) => r.ok).length / results.length,
    beats: states.slice(-BEATS_SHOWN),
    pings: shown.map((r) => r.ping),
    message: last.message,
    since: new Date(results[i].at).toISOString(),
  };
}

import type { MonitorView } from "~/lib/types";
import { CHECK_HISTORY, checkView, probe, type CheckTarget, type CheckResult } from "./url-check";

const INTERVAL = Number(process.env.CHECK_INTERVAL_MS ?? 60_000);

let targets: CheckTarget[] = [];
let key = "";
const history = new Map<string, CheckResult[]>();
let ready: Promise<void> = Promise.resolve();
let timer: ReturnType<typeof setInterval> | null = null;

async function round(list: CheckTarget[]) {
  await Promise.all(
    list.map(async (t) => {
      const r = await probe(t.url);
      const kept = history.get(t.ref) ?? [];
      kept.push(r);
      if (kept.length > CHECK_HISTORY) kept.splice(0, kept.length - CHECK_HISTORY);
      history.set(t.ref, kept);
    }),
  );
}

/**
 * Runs the given checks now and then every CHECK_INTERVAL_MS. Called on every status read with the
 * current config: nothing happens unless the list changed (a config reload), in which case history is
 * kept for checks whose ref and URL are unchanged. Resolves when the first round of this list is in.
 */
export function startChecks(list: CheckTarget[]): Promise<void> {
  const k = JSON.stringify(list);
  if (k === key) return ready;
  const before = new Map(targets.map((t) => [t.ref, t.url]));
  for (const ref of history.keys()) if (!list.some((t) => t.ref === ref && before.get(ref) === t.url)) history.delete(ref);
  key = k;
  targets = list;
  if (timer) clearInterval(timer);
  timer = null;
  if (!list.length) return (ready = Promise.resolve());
  ready = round(list);
  timer = setInterval(() => void round(targets), INTERVAL);
  timer.unref();
  return ready;
}

export function checkMonitors(): MonitorView[] {
  return targets.map((t, i) => checkView(t, 900 + i, history.get(t.ref) ?? []));
}

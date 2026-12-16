import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRevalidator } from "react-router";
import type { Route } from "./+types/home";
import { EvaShell } from "~/components/evangelion/shell";
import { EvaConnectors, CONNECTORS_ORDER } from "~/components/evangelion/connectors";
import { EvaStatusPlate, type EvaStatusTone } from "~/components/evangelion/sync/status-plate";
import { EvaHexField, type EvaHexFieldTag } from "~/components/evangelion/hex-field";
import { EvaAlertFlash } from "~/components/evangelion/alert-flash";
import { Outage } from "~/components/Outage";
import { EvaStatTile } from "~/components/evangelion/sync/stat-tile";
import { Icon } from "~/components/Icon";
import { summarise } from "~/lib/status";
import type { BeatStatus, MonitorView, NoticeView, Overall, ServiceView, StatusPayload, SystemPayload } from "~/lib/types";
import { configStatus, getConfig } from "~/server/config.server";
import { getStatus } from "~/server/status.server";
import { getSystem } from "~/server/glances.server";
import { warmIcons } from "~/server/icons.server";
import { SystemSection } from "~/components/SystemSection";
import { Terrain } from "~/components/Terrain";

export async function loader() {
  const cfg = getConfig();
  warmIcons(cfg.services.map((s) => s.iconSrc));
  return {
    title: cfg.title,
    services: cfg.services,
    internet: cfg.internet,
    network: cfg.network,
    site: cfg.site,
    hosts: cfg.hosts.map(({ name, monitor, hasGlances, group, kind, via }) => ({ name, monitor, hasGlances, group, kind, via })),
    system: (await getSystem(cfg.hosts)) as SystemPayload,
    systemMs: Number(process.env.POLL_SYSTEM_MS ?? 10_000),
    groups: cfg.groups,
    status: await getStatus(),
    pollMs: Number(process.env.POLL_HEARTBEAT_MS ?? 30_000),
    configVersion: configStatus().version,
    configError: configStatus().error,
  };
}

export const meta: Route.MetaFunction = ({ data }) => [{ title: data?.title ?? "HOME // STATUS" }];

const WORD: Record<BeatStatus, string> = { 0: "DOWN", 1: "NOMINAL", 2: "PENDING", 3: "STANDBY" };
const TAG: Record<BeatStatus, string> = { 0: "LOST", 1: "UP", 2: "PENDING", 3: "STANDBY" };
/** a standby monitor whose last check failed is planned downtime: say so without raising the alarm */
const tagOf = (m: MonitorView) => (m.status === 3 && m.lastBeat === 0 ? "STANDBY·DOWN" : TAG[m.status]);
/** header plate per overall state; ALL NOMINAL, ALERT and LINK LOST are unchanged */
const PLATE = {
  down: { tone: "alert", label: "ALERT", jp: "非常" },
  pending: { tone: "warn", label: "PENDING", jp: "保留" },
  standby: { tone: "neutral", label: "STANDBY", jp: "待機" },
  nominal: { tone: "ok", label: "NOMINAL", jp: "正常" },
} satisfies Record<Overall, { tone: EvaStatusTone; label: string; jp: string }>;
const pad = (n: number) => String(n).padStart(2, "0");
const pct = (v: number | null) => (v == null ? "—" : (v * 100).toFixed(v >= 0.9995 ? 2 : 1));
const hhmm = (iso?: string | null) => (iso ? new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "");

/** True after hydration; times are formatted in the viewer's zone, so only then. */
function useMounted() {
  const [m, setM] = useState(false);
  useEffect(() => setM(true), []);
  return m;
}

/** Polls /api/status; pauses while the tab is hidden and refreshes when it comes back. */
function usePoll<T>(url: string, initial: T, intervalMs: number, onResponse?: (res: Response) => void) {
  const [data, setData] = useState(initial);
  const [failed, setFailed] = useState(false);
  const [nextAt, setNextAt] = useState<number | null>(null);
  const lastLoad = useRef(Date.now());

  const load = useCallback(async () => {
    lastLoad.current = Date.now();
    try {
      const res = await fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(10_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      onResponse?.(res);
      setData((await res.json()) as T);
      setFailed(false);
    } catch {
      setFailed(true); // keep showing the last good data
    }
    setNextAt(Date.now() + intervalMs);
  }, [url, intervalMs, onResponse]);

  useEffect(() => {
    setNextAt(Date.now() + intervalMs);
    const tick = setInterval(() => !document.hidden && void load(), intervalMs);
    const wake = () => !document.hidden && Date.now() - lastLoad.current > 5_000 && void load();
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("focus", wake);
    return () => {
      clearInterval(tick);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("focus", wake);
    };
  }, [load, intervalMs]);

  return { data, failed, nextAt };
}

/**
 * Live reload: the status poll says which services.yaml version the server runs. When it differs from the one
 * this page was drawn with, reload the page's data (tiles, map, title) in place. Also tracks an error in the
 * file on disk, shown while the server keeps the last good config.
 */
function useConfigReload(version: number, initialError: string | null) {
  const revalidator = useRevalidator();
  const [error, setError] = useState(initialError);
  const latest = useRef({ version, revalidator });
  latest.current = { version, revalidator };
  const onResponse = useCallback((res: Response) => {
    const raw = res.headers.get("x-config-error");
    setError(raw ? decodeURIComponent(raw) : null);
    const v = Number(res.headers.get("x-config-version"));
    const { version: shown, revalidator: r } = latest.current;
    if (v && v !== shown && r.state === "idle") void r.revalidate();
  }, []);
  useEffect(() => setError(initialError), [initialError]);
  return { error, onResponse };
}

function Clock({ nextAt }: { nextAt: number | null }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const d = now == null ? null : new Date(now);
  const left = now == null || nextAt == null ? null : Math.max(0, Math.round((nextAt - now) / 1000));
  return (
    <>
      <span>SYNC <b>{left == null ? "--:--" : `${pad(Math.floor(left / 60))}:${pad(left % 60)}`}</b></span>
      <span>{d ? `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}` : "--:--:--"}</span>
    </>
  );
}

function Notice({ n, variant }: { n: NoticeView; variant: "nominal" | "warning" | "emergency" }) {
  return (
    <div className="eu-alert" data-variant={variant} role={variant === "nominal" ? "status" : "alert"}>
      <div className="eu-alert-rail" aria-hidden />
      <div className="eu-alert-body">
        <div className="eu-alert-head"><span className="eu-alert-title">{n.title.toUpperCase()}</span></div>
        {n.content && <p className="eu-alert-desc" style={{ whiteSpace: "pre-line" }}>{n.content}</p>}
      </div>
    </div>
  );
}

type Item = { key: string; name: string; description: string; url: string | null; copy?: string | null; iconPath: string | null; iconSrc: string | null; group: string; state: BeatStatus | "none" | "missing"; plannedDown?: boolean };

/** Copies text; the async clipboard API needs https, so plain-http LAN pages fall back to execCommand. */
async function copyText(text: string): Promise<boolean> {
  try {
    if (window.isSecureContext && navigator.clipboard) return await navigator.clipboard.writeText(text).then(() => true);
  } catch { /* fall through */ }
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.cssText = "position:fixed;top:0;left:0;opacity:0";
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand("copy"); } catch { ok = false; }
  ta.remove();
  return ok;
}

function Quicklink({ it }: { it: Item }) {
  const [copied, setCopied] = useState<null | "ok" | "fail">(null);
  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(null), 2000);
    return () => clearTimeout(id);
  }, [copied]);
  const body = (
    <>
      <span className="ql-icon"><Icon path={it.iconPath} src={it.iconSrc} size={28} /></span>
      <span className="ql-text">
        <b>{it.name}</b>
        <small>{copied === "fail" ? it.copy : it.description}</small>
      </span>
      {copied && <span className="ql-tag ql-copied">{copied === "ok" ? "COPIED" : "COPY FAILED"}</span>}
      {!copied && typeof it.state === "number" && it.state !== 1 && <span className="ql-tag">{it.plannedDown ? "STANDBY · DOWN" : WORD[it.state]}</span>}
      {it.state === "missing" && <span className="ql-tag">NO MONITOR</span>}
      <span className="lamp" data-s={it.state} aria-label={typeof it.state === "number" ? WORD[it.state] : undefined} role={typeof it.state === "number" ? "img" : undefined} />
    </>
  );
  if (it.copy) {
    const text = it.copy;
    return (
      <button type="button" className="ql ql-copy" data-state={it.state} title={`Copy ${text}`} aria-label={`${it.name}: copy ${text}`} onClick={() => copyText(text).then((ok) => setCopied(ok ? "ok" : "fail"))}>
        {body}
      </button>
    );
  }
  return it.url ? (
    <a className="ql" href={it.url} data-state={it.state}>{body}</a>
  ) : (
    <div className="ql ql-static" data-state={it.state}>{body}</div>
  );
}

export default function Home({ loaderData }: Route.ComponentProps) {
  const { title, network, site, services, groups, internet, hosts, system: systemInitial, systemMs, status: initial, pollMs } = loaderData;
  const configError = useConfigReload(loaderData.configVersion, loaderData.configError);
  const { data: status, failed, nextAt } = usePoll<StatusPayload>("/api/status", initial, pollMs, configError.onResponse);
  const { data: system } = usePoll<SystemPayload>("/api/system", systemInitial, systemMs);
  const mounted = useMounted();
  const stale = !status.ok || failed;

  const byName = useMemo(() => new Map(status.monitors.map((m) => [m.ref, m])), [status.monitors]);
  const matched = new Set<string>();
  const items: Item[] = services.map((s: ServiceView) => {
    const m = s.monitor ? byName.get(s.monitor) : undefined;
    if (m) matched.add(m.ref);
    return {
      key: s.name, name: s.name, description: s.description, url: s.url, copy: s.copy, iconPath: s.iconPath, iconSrc: s.iconSrc, group: s.group,
      state: m ? m.status : s.monitor && s.monitorExplicit ? "missing" : "none",
      plannedDown: m?.status === 3 && m.lastBeat === 0,
    } as Item;
  });
  const serviceMonitors = services.flatMap((s) => {
    const m = s.monitor ? byName.get(s.monitor) : undefined;
    return m ? [{ label: s.name, m }] : [];
  });
  const net = internet ? byName.get(internet.monitor) : undefined;
  if (net) matched.add(net.ref); // shown in the internet panel, not as an unlisted service
  for (const h of hosts) if (h.monitor) matched.add(h.monitor); // shown on the system map
  const unlisted: Item[] = status.monitors
    .filter((m: MonitorView) => !matched.has(m.ref) && !m.ref.startsWith("check:"))
    .map((m) => ({ key: `u-${m.id}`, name: m.name, description: m.group, url: null, iconPath: null, iconSrc: null, group: "UNLISTED", state: m.status, plannedDown: m.status === 3 && m.lastBeat === 0 }));
  const all = [...items, ...unlisted];
  const allGroups = unlisted.length ? [...groups, "UNLISTED"] : groups;

  const sum = summarise(status.monitors);
  const down = status.monitors.filter((m) => m.status === 0);
  const pending = status.monitors.filter((m) => m.status === 2);
  const standby = status.monitors.filter((m) => m.status === 3);
  // unexpected trouble spreads over the hex field; standby is expected, so it is listed but stays calm
  const troubled = [...down, ...pending];
  const affected = [...troubled, ...standby];
  const plate = PLATE[sum.overall];

  useEffect(() => {
    document.title = down.length ? `(${down.length} DOWN) ${title}` : title;
  }, [down.length, title]);

  // one connector per item, spread along the wall; the spare bars stay seated as scenery
  const N = CONNECTORS_ORDER.length;
  const slotOf = (i: number) => CONNECTORS_ORDER[Math.floor(((i % N) + 0.5) * (N / Math.min(all.length || 1, N)))] ?? CONNECTORS_ORDER[0];
  const severed = new Set(all.flatMap((it, i) => (it.state === 0 ? [slotOf(i)] : [])));
  const seated = CONNECTORS_ORDER.filter((id) => !severed.has(id));

  const headline = stale
    ? "STATUS UNKNOWN"
    : sum.overall === "down"
      ? `${down.length} SERVICE${down.length > 1 ? "S" : ""} DOWN`
      : sum.overall === "pending"
        ? `${pending.length} PENDING`
        : sum.overall === "standby"
          ? `${standby.length} ON STANDBY`
          : "ALL NOMINAL";
  const sub = stale
    ? "Kuma offline · last known state"
    : sum.overall === "nominal"
      ? `${sum.total} monitors responding`
      : `${sum.up} of ${sum.total} monitors responding`;

  // the hex field is the fleet: calm when nominal, an incident spreading over it in proportion to what is affected
  const reach = sum.total ? troubled.length / sum.total : 0;
  const tags: EvaHexFieldTag[] = affected.slice(0, 4).map((m) => ({ code: `${tagOf(m)}·${String(m.id).padStart(2, "0")}`, label: m.name.toUpperCase() }));
  const pings = serviceMonitors.flatMap(({ m }) => (m.status !== 0 && m.ping != null ? [m.ping] : [])).sort((a, b) => a - b);
  const median = pings.length ? Math.round(pings[Math.floor(pings.length / 2)]) : null;

  return (
    <EvaShell theme="original">
      <div className="page" data-stale={stale ? "" : undefined}>
        <header className="bar">
          <div className="bar-title">
            <span className="bar-jp">状態</span>
            <h1>{title.split("//").map((p, i) => (i ? <span key={i}><em> // </em>{p.trim()}</span> : p.trim()))}</h1>
          </div>
          <div className="bar-meta">
            <Clock nextAt={nextAt} />
            <EvaStatusPlate
              tone={stale ? "warn" : plate.tone}
              label={stale ? "LINK LOST" : plate.label}
              labelJp={stale ? "断絶" : plate.jp}
            />
          </div>
        </header>

        {configError.error && (
          <Notice
            variant="warning"
            n={{ title: "services.yaml has errors · running the last good config", content: configError.error, style: "warning" }}
          />
        )}
        {stale && (
          <Notice
            variant="warning"
            n={{
              title: failed ? "Dashboard backend unreachable" : "Uptime Kuma unreachable",
              content: `${mounted && status.lastOkAt ? `Last good data from ${hhmm(status.lastOkAt)}. ` : ""}Retrying automatically. Service links still work.${status.error && !failed ? ` (${status.error})` : ""}`,
              style: "warning",
            }}
          />
        )}
        {!stale && down.length > 0 && (
          <div className="flash">
            <EvaAlertFlash contained variant="emergency" word={`${down.map((m) => m.name.toUpperCase()).join(" · ")} DOWN`} jp="非常事態" speed={0.25} rate={1} />
          </div>
        )}
        {status.incident && <Notice variant={status.incident.style === "danger" ? "emergency" : status.incident.style === "info" || status.incident.style === "primary" ? "nominal" : "warning"} n={status.incident} />}

        <section className="hero">
          <div className="hero-field">
            <EvaHexField
              mode={stale ? "operation" : troubled.length ? "spread" : "operation"}
              intensity={stale ? 30 : 74}
              spreadProgress={troubled.length ? Math.min(1, 0.22 + reach * 1.6) : undefined}
              nameplate={`総合監視 · ${site}`}
              eyebrow={headline}
              title={sub}
              tags={stale ? [] : tags}
              alarm={stale ? { line: "断絶", word: "NO LINK" } : down.length ? { line: "警報", word: "ALERT" } : pending.length ? { line: "注意", word: "PENDING" } : standby.length ? { line: "待機", word: "STANDBY" } : null}
              interactive={false}
              ariaLabel={`${headline}. ${sub}.`}
            />
            <div className="tiles">
              <EvaStatTile label="ONLINE" labelJp="稼働" value={`${sum.up}/${sum.total}`} tone={down.length ? "alert" : "ok"} caption="MONITORS UP" />
              <EvaStatTile label="24H UPTIME" labelJp="稼働率" value={pct(sum.avgUptime)} unit="%" tone={(sum.avgUptime ?? 1) > 0.99 ? "ok" : "warn"} caption="AVERAGE" />
              <EvaStatTile label="RESPONSE" labelJp="応答" value={median ?? "—"} unit="ms" tone="default" caption="MEDIAN SERVICE" />
            </div>
          </div>
          <div className="hero-wall">
            <EvaConnectors value={seated} interactive={false} sweepOnMount labels="codes" absoluteLines={false} borderLine={false} />
            <div className="wall-cap"><span>SYNAPSE CONNECTORS · ONE PER SERVICE</span><span>{seated.length}/{N} SEATED</span></div>
          </div>
        </section>

        {/* timers are for unexpected trouble only: standby can last weeks and shows on its tile instead */}
        {!stale && troubled.length > 0 && (
          <section className="readouts" aria-label="Affected services">
            {troubled.map((m) => <Outage key={m.id} m={m} />)}
          </section>
        )}

        {allGroups.map((g) => {
          const list = all.filter((it) => it.group === g);
          if (!list.length) return null;
          return (
            <section className="group" key={g}>
              <div className="group-head">
                <h2>{g}</h2>
                <span className="group-line" />
              </div>
              <div className="ql-grid">{list.map((it) => <Quicklink key={it.key} it={it} />)}</div>
            </section>
          );
        })}

        {(internet || hosts.length > 0) && (
          <section className="group system">
            <div className="group-head">
              <h2>SYSTEM</h2>
              <span className="group-line" />
            </div>
            <SystemSection
              network={network}
              hosts={hosts}
              system={system}
              monitors={status.monitors}
              services={serviceMonitors}
              internet={internet ? { monitor: net, label: internet.label, warnMs: internet.warnMs } : null}
            />
          </section>
        )}

        <Terrain services={services} monitors={status.monitors} stale={stale} />

        <footer className="foot">
          <span>SOURCE · UPTIME KUMA · GLANCES</span>
          <span>EDIT services.yaml · APPLIES LIVE</span>
        </footer>
      </div>
    </EvaShell>
  );
}

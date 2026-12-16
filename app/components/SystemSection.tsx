import { EvaLevelBars } from "~/components/evangelion/level-bars";
import { EvaLineChart } from "~/components/evangelion/line-chart";
import type { AreaTone } from "~/components/evangelion/area-chart";
import { EvaStatTile } from "~/components/evangelion/sync/stat-tile";
import { EvaWaveform } from "~/components/evangelion/waveform";
import { EvaBarChart } from "~/components/evangelion/bar-chart";
import { EvaSystemMap, type SystemMapNode, type SystemMapLink, type SystemMapStatus } from "~/components/evangelion/system-map";
import type { BeatStatus, HostView, MonitorView, SystemPayload } from "~/lib/types";

const mapStatus = (s?: BeatStatus): SystemMapStatus => (s === 0 ? "fail" : s === 2 ? "warn" : s === 1 ? "ok" : s === 3 ? "offline" : "idle");
const loadTone = (v: number | null) => (v == null ? "default" : v < 70 ? "ok" : v < 90 ? "warn" : "alert") as "default" | "ok" | "warn" | "alert";
const SERIES_TONES: AreaTone[] = ["amber", "mint", "blue"];
const MIN_FREE = 15;

/**
 * Arranged by metric, not by machine, so each reading gets the component that suits it
 * and a new machine is another series, column and tile rather than another panel:
 * waveform = internet latency against its limit, bar chart = each service's response time,
 * map = which machines are reachable, line chart = CPU over time, level bars = free disk,
 * stat tiles = RAM and network.
 */
export function SystemSection({
  network, hosts, system, monitors, services, internet,
}: {
  /** label of the centre node */
  network: string;
  hosts: HostView[];
  system: SystemPayload;
  monitors: MonitorView[];
  /** services with a Kuma monitor, in dashboard order */
  services: { label: string; m: MonitorView }[];
  internet: { monitor: MonitorView | undefined; label: string; warnMs: number } | null;
}) {
  const byName = new Map(monitors.map((m) => [m.name, m]));
  const reading = new Map(system.hosts.map((r) => [r.name, r]));
  // a machine's Kuma monitor decides its state; without one on the status page, Glances answering (or not) does
  const hostStatus = (h: HostView): BeatStatus | undefined => {
    const kuma = h.monitor ? byName.get(h.monitor)?.status : undefined;
    if (kuma != null || !h.hasGlances) return kuma;
    const r = reading.get(h.name);
    return r == null ? undefined : r.metrics ? 1 : 0;
  };
  const net = internet?.monitor;

  // clusters follow each host's first via: a host others reach that way is a hub holding all it reaches; otherwise hosts sharing a group
  const byHost = new Map(hosts.map((h) => [h.name, h]));
  const rootOf = (h: HostView): HostView => {
    let r = h;
    for (let i = 0; r.via[0] && byHost.has(r.via[0]) && i < hosts.length; i++) r = byHost.get(r.via[0])!;
    return r;
  };
  const viaHubs = new Set(hosts.filter((h) => h.via.length).map((h) => rootOf(h).name));
  const clusterOf = (h: HostView): string | undefined => {
    const r = rootOf(h);
    if (viaHubs.has(r.name)) return r.group ?? r.name;
    return h.group ?? undefined;
  };
  // each cluster's hub: its via hub, else its first host
  const hubOf = new Map<string, string>();
  for (const h of hosts) if (viaHubs.has(h.name)) hubOf.set(clusterOf(h)!, h.name);
  for (const h of hosts) {
    const c = clusterOf(h);
    if (c && !hubOf.has(c)) hubOf.set(c, h.name);
  }

  const nodes: SystemMapNode[] = [
    { id: "net", label: network.toUpperCase(), kind: "network", status: net ? mapStatus(net.status) : "idle", value: net?.ping != null && net.status !== 0 ? `${Math.round(net.ping)}MS` : undefined },
    ...hosts.map((h): SystemMapNode => {
      const cpu = reading.get(h.name)?.metrics?.cpu;
      const m = reading.get(h.name)?.metrics;
      const meta = m ? [`CPU ${Math.round(m.cpu ?? 0)}%`, `RAM ${Math.round(m.mem ?? 0)}%`, `DISK ${Math.round(m.disk ?? 0)}%`] : undefined;
      const group = clusterOf(h);
      return {
        id: `h:${h.name}`, label: h.name.toUpperCase(), kind: h.kind ?? "machine", group, hub: group != null && hubOf.get(group) === h.name,
        status: mapStatus(hostStatus(h)), value: cpu != null ? `CPU ${Math.round(cpu)}%` : undefined, meta,
      };
    }),
  ];
  // via links to each device named; a grouped host links through its cluster's hub; the rest link to the network
  const links: SystemMapLink[] = hosts.flatMap((h): SystemMapLink[] => {
    const via = h.via.filter((v) => byHost.has(v));
    if (via.length) return via.map((v) => ({ from: `h:${v}`, to: `h:${h.name}`, weight: 2 }));
    const c = clusterOf(h);
    const hub = c ? hubOf.get(c) : undefined;
    return [hub && hub !== h.name ? { from: `h:${hub}`, to: `h:${h.name}`, weight: 2 } : { from: "net", to: `h:${h.name}`, weight: 3 }];
  });
  const lost = hosts.filter((h) => hostStatus(h) === 0);
  const result = lost.length
    ? { label: `${lost.map((h) => h.name.toUpperCase()).join(" · ")} LOST`, tone: "fail" as const }
    : { label: "ALL REACHABLE", tone: "ok" as const };

  // internet: the offset tube drifts with latency and crosses its tolerance exactly at warn_ms
  const WF_TOL = 22;
  const lat = net && net.status !== 0 ? net.ping : null;
  const netDown = net?.status === 0;
  const slow = internet != null && lat != null && lat > internet.warnMs;
  const phase = netDown ? 50 : lat == null || !internet ? 0 : Math.min(50, (lat / internet.warnMs) * WF_TOL);
  const recent = (net?.pings ?? []).filter((p): p is number => p != null);
  const peak = recent.length ? Math.round(Math.max(...recent)) : null;

  // response time per service from Kuma's last check; a down service has no reply to plot
  // log scale: a 1.8 s timeout and a 9 ms reply both stay readable on one plot
  const resp = services.map(({ label, m }) => ({ name: label.toUpperCase(), ms: m.status === 0 || m.ping == null ? 0 : Math.log10(Math.max(1, m.ping)) }));
  const slowest = services.reduce<{ label: string; m: MonitorView } | null>((a, b) => (b.m.status !== 0 && (b.m.ping ?? 0) > (a?.m.ping ?? -1) ? b : a), null);
  const downSvc = services.filter(({ m }) => m.status === 0);

  // CPU rows for the line chart; a missed sample repeats the previous value
  const metered = hosts.filter((h) => h.hasGlances);
  const last: Record<string, number> = {};
  const n = system.history.length;
  const rows = system.history.map((row, i) => {
    const ago = Math.round(((n - 1 - i) * system.sampleMs) / 60_000);
    const out: Record<string, number | string> = { t: i === n - 1 ? "NOW" : `-${ago}M` };
    for (const h of metered) {
      const v = row[h.name];
      if (v != null) last[h.name] = v;
      out[h.name] = Math.round(last[h.name] ?? 0);
    }
    return out;
  });

  const diskCols = metered.flatMap((h) => {
    const used = reading.get(h.name)?.metrics?.disk;
    return used == null ? [] : [{ key: h.name, label: h.name.toUpperCase(), value: Math.round(100 - used), max: 100 }];
  });

  return (
    // past two machines the map and the per-machine tiles each get a full row
    <div className="system-grid" data-many={hosts.length > 2 || undefined}>
      <div className="system-resp">
        <EvaBarChart
          data={resp}
          xKey="name"
          series={[{ key: "ms", label: "RESPONSE MS", tone: "amber" }]}
          title="RESPONSE TIME"
          titleJp="応答"
          description="Last check per service · ms, log scale"
          warn={Math.log10(500)}
          alert={Math.log10(1500)}
          status={[
            { label: "SLOWEST", value: slowest ? `${slowest.label.toUpperCase()} ${Math.round(slowest.m.ping ?? 0)}MS` : "—", tone: (slowest?.m.ping ?? 0) >= 1500 ? "red" : (slowest?.m.ping ?? 0) >= 500 ? "amber" : "mint" },
            { label: "NO REPLY", value: downSvc.length ? downSvc.map((d) => d.label.toUpperCase()).join(" · ") : "NONE", tone: downSvc.length ? "red" : "mint" },
          ]}
          height={170}
          formatX={(v) => String(v).slice(0, 11)}
          formatY={(v) => (v <= 0 ? "0" : `${Math.round(10 ** v)}`)}
        />
      </div>

      {internet && (
        <div className="system-net" data-tone={netDown ? "alert" : slow ? "warn" : "ok"}>
          <EvaWaveform
            title={`INTERNET · ${internet.label}`}
            subtitle={netDown ? "NO REPLY" : slow ? `SLOW · OVER ${internet.warnMs} MS` : `CLEAR · LIMIT ${internet.warnMs} MS${peak != null ? ` · PEAK ${peak} MS` : ""}`}
            readout={{ label: "PING", value: netDown || lat == null ? "—" : Math.round(lat), unit: "ms" }}
            phase={phase}
            tolerance={WF_TOL}
            speed={netDown ? 0 : 0.6}
            axis={false}
            ariaLabel={`Internet latency ${lat == null ? "unknown" : `${Math.round(lat)} ms`}`}
          />
        </div>
      )}

      <div className="system-cpu">
        {rows.length > 1 ? (
          <EvaLineChart
            data={rows}
            xKey="t"
            series={metered.map((h, i) => ({ key: h.name, label: h.name.toUpperCase(), tone: SERIES_TONES[i % SERIES_TONES.length] }))}
            title="CPU LOAD"
            titleJp="負荷"
            description={`Last ${Math.max(1, Math.round((system.sampleMs * Math.max(n - 1, 1)) / 60_000))} min, percent`}
            curve="linear"
            max={100}
            ticks={4}
            limit={90}
            alarm={["HIGH LOAD"]}
            legend
            height={230}
            formatY={(v) => `${v}%`}
          />
        ) : (
          <div className="host-none host-box cpu-wait">{metered.length ? "WAITING FOR CPU SAMPLES…" : "CPU // NO GLANCES DATA"}</div>
        )}
      </div>

      <div className="system-map">
        <EvaSystemMap
          nodes={nodes}
          links={links}
          center={hubOf.size ? "net" : undefined}
          plate={{ code: "SYS-01", lines: [`MACHINES : ${hosts.length}`, `UPLINK : ${internet?.label ?? "—"}`], title: "系統図", result }}
          aria-label={`System map of the machines on ${network}`}
          minScale={0.4}
        />
      </div>

      <div className="system-res">
      <div className="system-disk">
        {diskCols.length > 0 ? (
          <EvaLevelBars label="DISK // FREE SPACE" thresholdLabel={`MIN ${MIN_FREE}%`} threshold={MIN_FREE} columns={diskCols} segments={10} box />
        ) : (
          <div className="host-none host-box">DISK // NO GLANCES DATA</div>
        )}
      </div>

      <div className="system-tiles">
        {metered.map((h) => {
          const m = reading.get(h.name)?.metrics;
          const f = (v: number | null | undefined) => (v == null ? "—" : v >= 100 ? Math.round(v).toString() : v.toFixed(1));
          return (
            <div className="system-row" key={h.name}>
              <EvaStatTile label={`${h.name.toUpperCase()} · RAM`} value={m?.mem == null ? "—" : Math.round(m.mem)} unit="%" tone={loadTone(m?.mem ?? null)} caption="IN USE" />
              <EvaStatTile label={`${h.name.toUpperCase()} · DOWN`} value={f(m?.rxMbit)} unit="mbit" tone={loadTone(m?.net ?? null)} caption="NETWORK IN" />
              <EvaStatTile label={`${h.name.toUpperCase()} · UP`} value={f(m?.txMbit)} unit="mbit" tone={loadTone(m?.net ?? null)} caption="NETWORK OUT" />
            </div>
          );
        })}
      </div>
      </div>
    </div>
  );
}

/**
 * Monitor state: 0 down, 1 up, 2 pending (Kuma retrying, or no heartbeat yet), 3 standby: Kuma's
 * maintenance, or a monitor with no heartbeat for a while, which is how a paused monitor looks on
 * the public status page (it has no paused flag).
 */
export type BeatStatus = 0 | 1 | 2 | 3;

/** Precedence: down > pending > standby > nominal. */
export type Overall = "nominal" | "standby" | "pending" | "down";

/** One service from services.yaml, resolved and safe to send to the browser. */
export interface ServiceView {
  name: string;
  description: string;
  group: string;
  /** link opened by the tile; null when the tile copies text instead */
  url: string | null;
  /** text the tile copies to the clipboard (e.g. a game server's address); null for link tiles */
  copy: string | null;
  /** SVG path (24x24) for bundled icons; null when the icon is fetched (iconSrc) */
  iconPath: string | null;
  /** same-origin URL of a fetched icon, e.g. /icons/hl/prowlarr; null for bundled icons */
  iconSrc: string | null;
  /** status key to look up (a Kuma monitor name, or a URL check's ref); null when there is no status lamp. */
  monitor: string | null;
  /** true when the YAML names the monitor itself, so a miss is worth flagging. */
  monitorExplicit: boolean;
}

/** A machine from `hosts:` as the browser sees it (no Glances URL). */
export interface HostView {
  name: string;
  /** status key (Kuma ping/TCP monitor name, or a URL check's ref) that tells whether the machine is reachable */
  monitor: string | null;
  hasGlances: boolean;
  /** hosts with the same group are drawn as one cluster on the map */
  group: string | null;
  /** free-text device type shown on the map: router, switch, server … */
  kind: string | null;
  /** names of the hosts this one connects through; the first decides its cluster */
  via: string[];
}

export interface HostMetrics {
  /** percent 0..100 */
  cpu: number | null;
  mem: number | null;
  disk: number | null;
  /** busiest direction as a percent of the link speed */
  net: number | null;
  rxMbit: number | null;
  txMbit: number | null;
}

export interface HostReading {
  name: string;
  metrics: HostMetrics | null;
  error?: string;
}

export interface SystemPayload {
  hosts: HostReading[];
  /** CPU % per host, oldest first, one row per sample */
  history: Record<string, number | null>[];
  sampleMs: number;
}

export interface MonitorView {
  id: number;
  /** look-up key: a Kuma monitor's name, or check:<kind>:<name> for a URL check (see url-check.ts) */
  ref: string;
  name: string;
  group: string;
  status: BeatStatus;
  ping: number | null;
  /** 0..1 */
  uptime24: number | null;
  /** oldest first */
  beats: BeatStatus[];
  message: string;
  /** ping per beat, oldest first, aligned with beats; null where there was no reply */
  pings: (number | null)[];
  /** on standby because the monitor went quiet: the last heartbeat's own state (none if it never had one) */
  lastBeat?: BeatStatus;
  /** ISO time the current status streak began (how long it has been down, degraded or up) */
  since?: string;
}

export interface NoticeView {
  title: string;
  content: string;
  /** Kuma incident style: info, warning, danger, primary, light, dark */
  style: string;
}

export interface StatusPayload {
  /** false while Kuma is unreachable; the monitors are then the last good copy */
  ok: boolean;
  error?: string;
  /** ISO time of the last successful read of the heartbeats; null if never */
  lastOkAt: string | null;
  incident: NoticeView | null;
  monitors: MonitorView[];
}

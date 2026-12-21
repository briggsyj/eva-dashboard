import fs from "node:fs";
import path from "node:path";
import { parse } from "yaml";
import * as simpleIcons from "simple-icons";
import * as mdiIcons from "@mdi/js";
import type { HostView, ServiceView } from "~/lib/types";
import type { CheckTarget } from "./url-check";

export interface InternetConfig {
  /** status key: a Kuma monitor on the status page (a ping monitor to 1.1.1.1, say), or the URL check's ref */
  monitor: string;
  /** short caption, e.g. "1.1.1.1" */
  label: string;
  /** latency above this reads as slow */
  warnMs: number;
}

export interface HostConfig extends HostView {
  /** Glances REST base URL, e.g. http://server-1.lan:61208 */
  glances: string | null;
  /** filesystem mount point to report, default "/" */
  disk: string;
  /** network interface to report; default: the busiest non-loopback one */
  iface: string | null;
  /** link speed used to turn throughput into a percentage */
  linkMbit: number;
  /** HTTP Basic `Authorization` value for Glances, built from the environment; never sent to the browser */
  glancesAuth: string | null;
}

export interface DashboardConfig {
  hosts: HostConfig[];
  title: string;
  /** label of the map's centre node */
  network: string;
  /** name on the hero nameplate, default the title */
  site: string;
  /** browser-tab and home-screen icon: an image file (path relative to services.yaml's folder), an http(s) URL or a data:image URL; null = the built-in icon */
  favicon: string | null;
  internet: InternetConfig | null;
  services: ServiceView[];
  /** URL checks the server runs itself (`check:` on services, hosts and internet) */
  checks: CheckTarget[];
  /** group names in order of first appearance in the YAML */
  groups: string[];
  /** `internal_groups` names Unlisted: the UNLISTED fallback group is shown only to the admin */
  unlistedInternal: boolean;
  /** view `/` opens for a browser that has not picked one: the Default page or a 3D scene */
  view: StartView;
}

export type StartView = "default" | "prism" | "geofront";
const VIEWS: Record<string, StartView> = { default: "default", "3d": "prism", prism: "prism", geofront: "geofront" };

type SimpleIcon = { slug: string; path: string };
let iconIndex: Map<string, string> | null = null;
function simpleIconPath(slug: string): string | undefined {
  iconIndex ??= new Map(
    Object.values(simpleIcons as Record<string, unknown>)
      .filter((v): v is SimpleIcon => typeof v === "object" && v !== null && "slug" in v && "path" in v)
      .map((i) => [i.slug, i.path]),
  );
  return iconIndex.get(slug);
}

/** mdi-puzzle-outline -> mdiPuzzleOutline in @mdi/js */
function mdiPath(name: string): string | undefined {
  const key = "mdi" + name.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join("");
  const v = (mdiIcons as Record<string, unknown>)[key];
  return typeof v === "string" ? v : undefined;
}

/** Icon sets fetched by the server (see icons.server.ts) and served from /icons/<set>/<name>. */
export const REMOTE_ICON_SETS = { hl: "Dashboard Icons", sh: "selfh.st icons" } as const;
export type RemoteIconSet = keyof typeof REMOTE_ICON_SETS;
export const ICON_NAME = /^[a-z0-9][a-z0-9._-]{0,99}$/;

/** Shown when an icon cannot be found: a plain rounded square with a dot. */
export const FALLBACK_ICON = "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm7 5a4 4 0 1 0 0 8 4 4 0 0 0 0-8z";

/**
 * Resolves `icon:` as Dashy does: no prefix or si- = Simple Icons, mdi- = Material Design Icons,
 * hl- = Dashboard Icons, sh- = selfh.st. Returns an SVG path or a same-origin URL, or a warning.
 */
export function resolveIcon(raw: string): { iconPath: string | null; iconSrc: string | null; problem?: string } {
  const icon = raw.trim().toLowerCase();
  const m = /^(si|mdi|hl|sh)-(.+)$/.exec(icon);
  const set = m ? m[1] : "si";
  const name = m ? m[2] : icon;
  if (set === "hl" || set === "sh") {
    if (!ICON_NAME.test(name)) return { iconPath: FALLBACK_ICON, iconSrc: null, problem: `icon "${raw}" is not a valid ${REMOTE_ICON_SETS[set]} name` };
    return { iconPath: null, iconSrc: `/icons/${set}/${name}` };
  }
  if (set === "mdi") {
    const path = mdiPath(name);
    return path ? { iconPath: path, iconSrc: null } : { iconPath: FALLBACK_ICON, iconSrc: null, problem: `icon "${raw}" is not a Material Design icon (see pictogrammers.com/library/mdi); using a placeholder` };
  }
  const path = simpleIconPath(name);
  return path
    ? { iconPath: path, iconSrc: null }
    : { iconPath: FALLBACK_ICON, iconSrc: null, problem: `icon "${raw}" is not a SimpleIcons slug (see simpleicons.org; or use an hl-, sh- or mdi- icon); using a placeholder` };
}

const asText = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** An absolute http(s) URL, or null. */
function httpUrl(v: string): string | null {
  try {
    const u = new URL(v);
    return u.protocol === "http:" || u.protocol === "https:" ? v : null;
  } catch {
    return null;
  }
}

/** Turns the YAML text into a config, or throws one error listing every problem. */
export function parseConfig(text: string, warn: (m: string) => void = console.warn, env: Record<string, string | undefined> = process.env): DashboardConfig {
  const doc = parse(text) as unknown;
  const errors: string[] = [];
  if (typeof doc !== "object" || doc === null || !Array.isArray((doc as { services?: unknown }).services)) {
    throw new Error("services.yaml must contain a top-level `services:` list");
  }
  const root = doc as { title?: unknown; view?: unknown; site?: unknown; favicon?: unknown; network?: unknown; internal_groups?: unknown; internet?: unknown; hosts?: unknown; services: unknown[] };
  const services: ServiceView[] = [];
  const checks: CheckTarget[] = [];
  const seen = new Set<string>();

  const hosts: HostConfig[] = [];
  (Array.isArray(root.hosts) ? root.hosts : []).forEach((raw, i) => {
    const h = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
    const name = asText(h.name);
    if (!name) return void errors.push(`hosts[${i}]: missing name`);
    const glances = asText(h.glances).replace(/\/+$/, "") || null;
    if (glances && !/^https?:\/\//.test(glances)) return void errors.push(`hosts[${i}] (${name}): glances must be an http(s) URL`);
    const linkMbit = h.link_mbit == null ? 1000 : Number(h.link_mbit);
    if (!(linkMbit > 0)) return void errors.push(`hosts[${i}] (${name}): link_mbit must be a positive number`);
    // Glances login: the password lives in the environment (.env), services.yaml only names the variable
    let glancesAuth: string | null = null;
    const passwordEnv = asText(h.glances_password_env);
    if (passwordEnv) {
      if (!glances) return void errors.push(`hosts[${i}] (${name}): glances_password_env needs a glances URL`);
      const password = env[passwordEnv];
      if (!password) return void errors.push(`hosts[${i}] (${name}): glances_password_env names ${passwordEnv}, which is not set in the environment (.env)`);
      glancesAuth = `Basic ${Buffer.from(`${asText(h.glances_user) || "glances"}:${password}`, "utf8").toString("base64")}`;
    } else if (asText(h.glances_user)) warn(`[config] hosts[${i}] (${name}): glances_user is ignored without glances_password_env`);
    // check: "<url>" = the dashboard checks that URL itself instead of a Kuma monitor
    let monitor: string | null = h.monitor === false ? null : asText(h.monitor) || name;
    if (h.check != null) {
      if (h.monitor != null) return void errors.push(`hosts[${i}] (${name}): set monitor or check, not both`);
      const url = httpUrl(asText(h.check));
      if (!url) return void errors.push(`hosts[${i}] (${name}): check must be an absolute http(s) URL, e.g. "https://192.168.1.1"`);
      monitor = `check:host:${name}`;
      checks.push({ ref: monitor, name, group: "MACHINES", url });
    }
    hosts.push({
      name, glances, linkMbit, glancesAuth, disk: asText(h.disk) || "/", iface: asText(h.interface) || null,
      monitor, hasGlances: glances != null,
      group: asText(h.group) || null, kind: asText(h.kind) || null,
      via: (Array.isArray(h.via) ? h.via : [h.via]).map(asText).filter(Boolean),
    });
  });
  // every via entry must name another host, once, and no chain of via links may loop
  const hostByName = new Map(hosts.map((h) => [h.name, h]));
  const loops = (start: string): boolean => {
    const stack = new Set<string>();
    const visit = (n: string): boolean => {
      if (stack.has(n)) return true;
      stack.add(n);
      const hit = (hostByName.get(n)?.via ?? []).some(visit);
      stack.delete(n);
      return hit;
    };
    return visit(start);
  };
  hosts.forEach((h) => {
    if (!h.via.length) return;
    const at = `hosts[${(root.hosts as unknown[]).findIndex((r) => asText((r as Record<string, unknown> | null)?.name) === h.name)}] (${h.name})`;
    if (h.via.includes(h.name)) return void errors.push(`${at}: via cannot name the host itself`);
    const unknown = h.via.find((v) => !hostByName.has(v));
    if (unknown) return void errors.push(`${at}: via names no host called "${unknown}"`);
    if (new Set(h.via).size !== h.via.length) return void errors.push(`${at}: via names a host twice`);
    if (loops(h.name)) return void errors.push(`${at}: via forms a loop`);
  });

  root.services.forEach((raw, i) => {
    const at = `services[${i}]`;
    if (typeof raw !== "object" || raw === null) return void errors.push(`${at}: must be a mapping`);
    const s = raw as Record<string, unknown>;
    const name = asText(s.name);
    const missing = ["name", "icon", "description", "group"].filter((k) => !asText(s[k]));
    const url = asText(s.url) || null;
    const copy = asText(s.copy) || null;
    if (!url && !copy) missing.push("url or copy");
    if (missing.length) return void errors.push(`${at}${name ? ` (${name})` : ""}: missing ${missing.join(", ")}`);
    if (url && copy) return void errors.push(`${at} (${name}): set url or copy, not both`);
    if (url) {
      try {
        const u = new URL(url);
        if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error();
      } catch {
        return void errors.push(`${at} (${name}): url must be an absolute http(s) URL, got "${url}"`);
      }
    }
    if (seen.has(name.toLowerCase())) return void errors.push(`${at}: duplicate service name "${name}"`);
    seen.add(name.toLowerCase());

    const icon = resolveIcon(asText(s.icon));
    if (icon.problem) warn(`[config] ${name}: ${icon.problem}`);
    // monitor: "Exact Kuma name" | false (not monitored) | omitted (same as the service name)
    // check: url (the tile's own url) | "<url>": the dashboard checks it itself, instead of Kuma
    let monitor: string | null = name;
    let monitorExplicit = false;
    if (s.check != null) {
      if (s.monitor != null) return void errors.push(`${at} (${name}): set monitor or check, not both`);
      const raw = asText(s.check);
      const target = raw === "url" ? url : httpUrl(raw);
      if (!target) return void errors.push(raw === "url" ? `${at} (${name}): check: url needs a url; a copy tile needs a check URL, e.g. check: "https://…"` : `${at} (${name}): check must be \`url\` or an absolute http(s) URL`);
      monitor = `check:service:${name}`;
      checks.push({ ref: monitor, name, group: asText(s.group).toUpperCase(), url: target });
    } else if (s.monitor === false) monitor = null;
    else if (asText(s.monitor)) (monitor = asText(s.monitor)), (monitorExplicit = true);
    if (s.internal != null && typeof s.internal !== "boolean") return void errors.push(`${at} (${name}): internal must be true or false`);
    services.push({ name, description: asText(s.description), group: asText(s.group).toUpperCase(), url, copy, iconPath: icon.iconPath, iconSrc: icon.iconSrc, monitor, monitorExplicit, internal: s.internal === true });
  });

  let unlistedInternal = false;
  // internal_groups: every service in these groups is internal (names match case-insensitively)
  if (root.internal_groups != null && !Array.isArray(root.internal_groups)) errors.push("internal_groups must be a list of group names");
  else {
    const present = new Set(services.map((s) => s.group));
    for (const g of (root.internal_groups as unknown[] | undefined) ?? []) {
      const name = asText(g).toUpperCase();
      if (!name) continue;
      if (name === "UNLISTED") unlistedInternal = true; // the fallback group for Kuma monitors no entry uses
      else if (!present.has(name)) warn(`[config] internal_groups: no service is in group "${asText(g)}"`);
      for (const s of services) if (s.group === name) s.internal = true;
    }
  }

  let internet: InternetConfig | null = null;
  if (root.internet != null) {
    const i = root.internet as Record<string, unknown>;
    const warnMs = i.warn_ms == null ? 100 : Number(i.warn_ms);
    const label = asText(i?.label) || "INTERNET";
    if (typeof i !== "object" || (!asText(i.monitor) && i.check == null)) errors.push("internet: needs a `monitor:` (the Kuma monitor name) or a `check:` URL");
    else if (asText(i.monitor) && i.check != null) errors.push("internet: set monitor or check, not both");
    else if (!(warnMs > 0)) errors.push("internet: warn_ms must be a positive number");
    else if (i.check != null) {
      const url = httpUrl(asText(i.check));
      if (!url) errors.push(`internet: check must be an absolute http(s) URL, e.g. "https://1.1.1.1"`);
      else {
        internet = { monitor: "check:internet", label, warnMs };
        checks.push({ ref: "check:internet", name: label, group: "NETWORK", url });
      }
    } else internet = { monitor: asText(i.monitor), label, warnMs };
  }

  const favicon = asText(root.favicon) || null;
  if (favicon && !faviconKind(favicon)) errors.push(`favicon must be an image file path, an http(s) URL or a data:image URL, got "${favicon.slice(0, 60)}"`);

  const viewText = asText(root.view).toLowerCase() || "default";
  const view = VIEWS[viewText];
  if (!view) errors.push(`view must be one of default, 3d, prism or geofront, got "${asText(root.view).slice(0, 40)}"`);

  if (errors.length) throw new Error(`services.yaml has ${errors.length} problem${errors.length > 1 ? "s" : ""}:\n  - ${errors.join("\n  - ")}`);
  const title = asText(root.title) || "HOME // STATUS";
  return { title, site: asText(root.site) || title, favicon, network: asText(root.network) || "HOME-NET", internet, hosts, services, checks, groups: [...new Set(services.map((s) => s.group))], unlistedInternal, view: view ?? "default" };
}

/** What a `favicon:` value is: a data:image URL, an http(s) URL, a file path, or null when it is none of these. */
export function faviconKind(v: string): "data" | "url" | "file" | null {
  if (/^data:/i.test(v)) return /^data:image\/[a-z0-9.+-]+[;,]/i.test(v) ? "data" : null;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(v)) {
    try {
      const u = new URL(v);
      return u.protocol === "http:" || u.protocol === "https:" ? "url" : null;
    } catch {
      return null;
    }
  }
  return /\.(svg|png|jpe?g|ico)$/i.test(v) ? "file" : null;
}

/** Path of services.yaml: CONFIG_PATH, or ./services.yaml. */
export const configPath = () => process.env.CONFIG_PATH ?? "./services.yaml";

/** The running config (last good one), its version (bumped on every successful load) and the latest load error. */
const state: { config: DashboardConfig | null; version: number; error: string | null } = { config: null, version: 0, error: null };
const listeners = new Set<(c: DashboardConfig) => void>();

/** Run fn with every newly loaded config (also the first). Returns a function that removes it. */
export function onConfigChange(fn: (c: DashboardConfig) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/**
 * Read and validate services.yaml. A valid file replaces the running config; an invalid one is logged
 * and the last good config stays in use. Returns whether the file was valid.
 */
export function reloadConfig(): boolean {
  const file = configPath();
  let next: DashboardConfig;
  try {
    let text: string;
    try {
      text = fs.readFileSync(file, "utf8");
    } catch (e) {
      throw new Error(`cannot read ${file}: ${e instanceof Error ? e.message : e}`);
    }
    next = parseConfig(text);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (msg !== state.error) console.error(`[config] ${msg}${state.config ? "\n[config] keeping the last good config" : ""}`);
    state.error = msg;
    return false;
  }
  const reloaded = state.config !== null;
  state.config = next;
  state.error = null;
  state.version++;
  console.log(`[config] ${reloaded ? "reloaded: " : ""}${next.services.length} services in ${next.groups.length} groups from ${file}`);
  for (const fn of listeners) {
    try {
      fn(next);
    } catch (e) {
      console.error(`[config] ${e instanceof Error ? e.message : e}`);
    }
  }
  return true;
}

/** The running config. Until a valid file has been read, each call tries again and throws the error. */
export function getConfig(): DashboardConfig {
  if (!state.config) reloadConfig();
  if (state.config) return state.config;
  throw new Error(state.error ?? "services.yaml not loaded");
}

/** Version of the running config (0 = none yet) and the error in the file on disk, if any. */
export function configStatus(): { version: number; error: string | null } {
  return { version: state.version, error: state.error };
}

/** The files a reload depends on: services.yaml and a favicon file next to it. */
function watchedFiles(): string[] {
  const files = [configPath()];
  const favicon = state.config?.favicon;
  if (favicon && faviconKind(favicon) === "file") files.push(path.resolve(path.dirname(configPath()), favicon));
  return files;
}

function fingerprint(files: string[]): string {
  return files
    .map((f) => {
      try {
        const s = fs.statSync(f);
        return `${f}:${s.ino}:${s.size}:${s.mtimeMs}`;
      } catch {
        return `${f}:missing`;
      }
    })
    .join("|");
}

let watcher: ReturnType<typeof setInterval> | null = null;

/**
 * Live reload, like Caddy's --watch: check services.yaml and the favicon file every intervalMs (stat polling
 * works on bind mounts and network shares where file events go missing), and reload once a change has held
 * still for one more check, so a half-written file is not read.
 */
export function watchConfig(intervalMs = Number(process.env.CONFIG_WATCH_MS ?? 2_000)): () => void {
  if (watcher) return stopWatching;
  let seen = fingerprint(watchedFiles());
  let pending: string | null = null;
  watcher = setInterval(() => {
    const now = fingerprint(watchedFiles());
    if (now === seen) {
      pending = null;
      return;
    }
    if (now !== pending) {
      pending = now; // changed; wait one more check for it to settle
      return;
    }
    pending = null;
    reloadConfig();
    seen = fingerprint(watchedFiles()); // the favicon file may have changed with the config
  }, intervalMs);
  watcher.unref();
  return stopWatching;
}

function stopWatching() {
  if (watcher) clearInterval(watcher);
  watcher = null;
}

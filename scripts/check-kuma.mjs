#!/usr/bin/env node
// One-shot setup check: services.yaml, the Uptime Kuma status page, URL checks and each machine's Glances,
// read with the app's own parsers. Only GET requests; nothing is changed.
//   npm run check                                   (from a checkout on the LAN)
//   docker compose exec dashboard npm run check     (inside the container; `check:kuma` is the old name)
// Exit status: 0 when nothing FAILs, 1 otherwise.
import fs from "node:fs";

const [major, minor] = process.versions.node.split(".").map(Number);
if (major < 22 || (major === 22 && minor < 18)) {
  console.error(`FAIL  Node ${process.versions.node}: the check needs Node 22.18 or newer (it loads the app's TypeScript parsers directly)`);
  process.exit(1);
}

const { parseConfig } = await import("../app/server/config.server.ts");
const { parsePage, parseHeartbeats } = await import("../app/server/kuma-normalize.ts");
const { parseGlances, netRates, GLANCES_APIS } = await import("../app/server/glances-parse.ts");
const { probe } = await import("../app/server/url-check.ts");

const CONFIG_PATH = process.env.CONFIG_PATH ?? "./services.yaml";
const KUMA_URL = (process.env.KUMA_URL ?? "").trim().replace(/\/+$/, ""); // empty = no Kuma, as the app
const SLUG = process.env.STATUS_SLUG ?? "home";
const KUMA_TIMEOUT = 8_000; // as the app
const GLANCES_TIMEOUT = 4_000; // as the app

const fails = [];
const ok = (m) => console.log(`OK    ${m}`);
const warn = (m) => console.log(`WARN  ${m}`);
const fail = (m) => (fails.push(m), console.log(`FAIL  ${m}`));
const info = (m) => console.log(`      ${m}`);
const head = (m) => console.log(`\n== ${m}`);
const errText = (e) => (e?.cause?.message ? `${e.message}: ${e.cause.message}` : (e?.message ?? String(e)));

async function getJson(url, timeout, auth = null) {
  const headers = { accept: "application/json" };
  if (auth) headers.authorization = auth;
  const res = await fetch(url, { signal: AbortSignal.timeout(timeout), headers });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`answer is not JSON (starts "${text.slice(0, 40).replace(/\s+/g, " ")}")`);
  }
}

/** Levenshtein distance, case-insensitive; good enough for "did you mean". */
function distance(a, b) {
  a = a.toLowerCase();
  b = b.toLowerCase();
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
function closest(name, candidates) {
  let best = null;
  for (const c of candidates) {
    const d = distance(name, c);
    if (!best || d < best.d) best = { c, d };
  }
  return best && best.d <= Math.max(2, Math.floor(name.length / 3)) ? best.c : null;
}

// ---- 1. config ----
head(`Config  ${CONFIG_PATH}`);
let config = null;
try {
  const text = fs.readFileSync(CONFIG_PATH, "utf8");
  config = parseConfig(text, (m) => warn(m.replace(/^\[config\] /, "")));
  ok(`${config.services.length} services in ${config.groups.length} groups, ${config.hosts.length} machines, ${config.checks.length} URL checks${config.internet && !config.internet.monitor.startsWith("check:") ? `, internet monitor "${config.internet.monitor}"` : ""}`);
} catch (e) {
  fail(e.code ? `cannot read ${CONFIG_PATH}: ${e.message}` : e.message);
}

// ---- 2. Kuma status page ----
const pageUrl = `${KUMA_URL}/api/status-page/${encodeURIComponent(SLUG)}`;
const beatUrl = `${KUMA_URL}/api/status-page/heartbeat/${encodeURIComponent(SLUG)}`;
let monitors = null;
if (!KUMA_URL) {
  head("Uptime Kuma");
  info("KUMA_URL is not set: no Kuma, status comes from URL checks only");
} else try {
  head(`Uptime Kuma  ${pageUrl}`);
  let page;
  try {
    page = parsePage(await getJson(pageUrl, KUMA_TIMEOUT));
  } catch (e) {
    const hint = /HTTP 404/.test(errText(e)) ? ` (no status page "${SLUG}": wrong STATUS_SLUG, or the page is not published?)` : "";
    throw new Error(`${pageUrl}: ${errText(e)}${hint}`);
  }
  let beats;
  try {
    beats = parseHeartbeats(await getJson(beatUrl, KUMA_TIMEOUT), page.monitors);
  } catch (e) {
    throw new Error(`${beatUrl}: ${errText(e)}`);
  }
  monitors = beats;
  ok(`status page "${SLUG}" has ${monitors.length} monitors${page.incident ? `; incident posted: "${page.incident.title}"` : ""}`);
  const word = { 0: "DOWN", 1: "up", 2: "PENDING", 3: "STANDBY" };
  const w = Math.max(...monitors.map((m) => m.name.length), 4);
  for (const m of monitors) info(`${m.name.padEnd(w)}  ${m.group.padEnd(12)}  ${word[m.status].padEnd(7)}  ${m.ping == null ? "no ping" : `${m.ping} ms`}`);
} catch (e) {
  fail(e.message);
}

// ---- admin login ----
if ((config?.services.some((s) => s.internal) || config?.unlistedInternal) && !process.env.ADMIN_PASSWORD) {
  head("Admin login");
  warn("some services are internal but ADMIN_PASSWORD is not set, so everyone sees them (set ADMIN_PASSWORD, and optionally ADMIN_USER, in .env)");
}

// ---- 3. monitor names ----
if (config && monitors) {
  head("Monitor names (services.yaml vs status page)");
  const onPage = new Set(monitors.map((m) => m.name));
  const names = monitors.map((m) => m.name);
  const referenced = new Set();
  const want = [
    ...config.services.filter((s) => s.monitor && !s.monitor.startsWith("check:")).map((s) => ({ what: `service "${s.name}"`, monitor: s.monitor, hint: s.monitorExplicit ? "" : " (set `monitor:` to its Kuma name, or `monitor: false` if it is not monitored)" })),
    ...config.hosts.filter((h) => h.monitor && !h.monitor.startsWith("check:")).map((h) => ({ what: `machine "${h.name}"`, monitor: h.monitor, hint: " (set `monitor:` to its Kuma name, or `monitor: false`)" })),
    ...(config.internet && !config.internet.monitor.startsWith("check:") ? [{ what: "internet", monitor: config.internet.monitor, hint: "" }] : []),
  ];
  let missing = 0;
  for (const x of want) {
    referenced.add(x.monitor);
    if (onPage.has(x.monitor)) continue;
    missing++;
    const near = closest(x.monitor, names);
    fail(`${x.what}: no monitor named "${x.monitor}" on the status page${near ? `; did you mean "${near}"?` : ""}${x.hint}`);
  }
  if (!missing) ok(`all ${want.length} monitor names are on the status page`);
  for (const m of monitors) if (!referenced.has(m.name)) warn(`"${m.name}" (${m.group}) is not in services.yaml: the dashboard shows it under UNLISTED${config?.unlistedInternal ? " (admin only)" : ""}`);
}

// ---- 4. URL checks ----
if (config?.checks.length) {
  head("URL checks (checked by the dashboard itself)");
  const results = await Promise.all(config.checks.map((c) => probe(c.url)));
  config.checks.forEach((c, i) => {
    const r = results[i];
    const line = `${c.name}  ${c.url}: ${r.message}${r.ping != null ? `, ${r.ping} ms` : ""}`;
    r.ok ? ok(line) : fail(`${line} (counts as down)`);
  });
}

// ---- 5. Glances ----
if (config) {
  for (const h of config.hosts) {
    if (!h.glances) {
      head(`Glances  ${h.name}`);
      info("no glances address: no metrics for this machine");
      continue;
    }
    head(`Glances  ${h.name}  ${h.glances}`);
    const raw = {};
    let reachable = true;
    let api = null;
    // Find the API version the way the app does: newest first, next one on a 404.
    for (const v of GLANCES_APIS) {
      const url = `${h.glances}/api/${v}/quicklook`;
      try {
        raw.quicklook = await getJson(url, GLANCES_TIMEOUT, h.glancesAuth);
        api = v;
        break;
      } catch (e) {
        if (errText(e) === "HTTP 404") continue;
        const login = errText(e) !== "HTTP 401" ? "" : h.glancesAuth ? " (Glances refused the user name or password)" : " (Glances wants a login: set glances_password_env for this machine and the password in .env)";
        fail(`${h.name}: ${url}: ${errText(e)}${login}`);
        reachable = false;
        break;
      }
    }
    if (reachable && api == null) {
      fail(`${h.name}: no Glances REST API v${GLANCES_APIS.join(" or v")} at ${h.glances} (every /api/<version>/quicklook answered 404)`);
      reachable = false;
    }
    if (reachable) info(`Glances REST API v${api}${h.glancesAuth ? ", logged in" : ""}`);
    for (const ep of reachable ? ["fs", "network"] : []) {
      const url = `${h.glances}/api/${api}/${ep}`;
      try {
        raw[ep] = await getJson(url, GLANCES_TIMEOUT, h.glancesAuth);
      } catch (e) {
        fail(`${h.name}: ${url}: ${errText(e)}`);
        reachable = false;
        break; // one unreachable machine is one problem, not three
      }
    }
    if (!reachable) continue;
    const before = fails.length;
    const isNum = (v) => typeof v === "number" && Number.isFinite(v);

    const q = raw.quicklook;
    for (const f of ["cpu", "mem"]) if (!q || typeof q !== "object" || !isNum(q[f])) fail(`${h.name}: /api/${api}/quicklook has no numeric "${f}"`);

    const mounts = Array.isArray(raw.fs) ? raw.fs : [];
    if (!Array.isArray(raw.fs)) fail(`${h.name}: /api/${api}/fs is not a list`);
    else if (!mounts.every((m) => typeof m?.mnt_point === "string" && isNum(m?.percent))) fail(`${h.name}: /api/${api}/fs entries lack "mnt_point" or numeric "percent"`);
    else if (!mounts.some((m) => m.mnt_point === h.disk)) fail(`${h.name}: disk "${h.disk}" is not a mount point Glances reports; it reports: ${mounts.map((m) => m.mnt_point).join(", ") || "none"}`);

    const nets = Array.isArray(raw.network) ? raw.network : [];
    const netFields = api === 5 ? ["interface_name", "bytes_recv", "bytes_sent"] : ["interface_name", "bytes_recv_rate_per_sec", "bytes_sent_rate_per_sec"];
    if (!Array.isArray(raw.network)) fail(`${h.name}: /api/${api}/network is not a list`);
    else {
      for (const f of netFields) if (!nets.some((n) => n && f in n)) fail(`${h.name}: /api/${api}/network entries have no "${f}"`);
      const names = nets.map((n) => n?.interface_name).filter(Boolean);
      if (h.iface && !names.includes(h.iface)) fail(`${h.name}: interface "${h.iface}" not found; Glances reports: ${names.join(", ") || "none"}`);
    }

    const r = parseGlances(raw.quicklook, raw.fs, raw.network, { disk: h.disk, iface: h.iface, linkMbit: h.linkMbit, api });
    const f1 = (v, unit = "%") => (v == null ? "—" : `${v.toFixed(1)}${unit}`);
    if (fails.length === before) ok(`${h.name}: all fields present`);
    info(`CPU ${f1(r.cpu)}  RAM ${f1(r.mem)}  DISK ${h.disk} ${f1(r.disk)}  DOWN ${f1(r.rxMbit, " Mbit/s")}  UP ${f1(r.txMbit, " Mbit/s")}  NET ${f1(r.net)} of ${h.linkMbit} Mbit`);
    if (!h.iface) {
      const total = (n) => {
        const r = netRates(n, api);
        return (r.rx ?? 0) + (r.tx ?? 0);
      };
      const busiest = [...nets].filter((n) => n?.interface_name !== "lo").sort((a, b) => total(b) - total(a))[0];
      if (busiest?.interface_name) info(`network: busiest interface right now is ${busiest.interface_name}; set \`interface:\` to pin it`);
    }
  }
}

// ---- summary ----
console.log("");
if (fails.length) {
  console.log(`${fails.length} problem${fails.length > 1 ? "s" : ""} found:`);
  for (const f of fails) console.log(`  - ${f}`);
  process.exit(1);
}
console.log("Setup OK: the dashboard can read everything it needs.");

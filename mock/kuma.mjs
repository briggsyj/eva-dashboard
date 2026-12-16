// Stand-in for Uptime Kuma's public status-page endpoints, for building and testing without a real Kuma.
// Shapes follow Kuma's documented/observed responses: verify against yours with `npm run check:kuma`.
// Switch live:  curl 'localhost:3399/__scenario?name=incident'   (nominal | incident | offline)
import http from "node:http";
import { readFileSync } from "node:fs";
import { parse } from "yaml";

const PORT = Number(process.env.PORT ?? 3399);
const SLUG = process.env.STATUS_SLUG ?? "home";
let scenario = process.env.SCENARIO ?? "nominal";

const cfg = parse(readFileSync(process.env.CONFIG_PATH ?? "./mock/services.yaml", "utf8"));
// entries with `check:` are checked by the dashboard itself, not by Kuma
const svc = cfg.services.filter((s) => s.monitor !== false && s.check == null);
const monitors = svc.map((s, i) => ({ id: i + 1, name: s.name, group: s.group }));
for (const h of cfg.hosts ?? []) if (h.monitor !== false && h.check == null) monitors.push({ id: monitors.length + 1, name: h.monitor ?? h.name, group: "MACHINES", host: true });
const hostMonitors = monitors.filter((m) => m.host);
const lastHost = hostMonitors.at(-1)?.name; // the "incident" scenario loses this machine
if (cfg.internet?.monitor) monitors.push({ id: monitors.length + 1, name: cfg.internet.monitor, group: "NETWORK", net: true });

const rng = (seed) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const utc = (ms) => new Date(ms).toISOString().slice(0, 19).replace("T", " ");

function beatsFor(m) {
  const r = rng(100 + m.id);
  const now = Date.now();
  const list = [];
  for (let i = 0; i < 100; i++) list.push({ status: r() < 0.02 ? 0 : r() < 0.03 ? 2 : 1, ping: m.net ? Math.round(17 + 6 * Math.sin(i / 6) + r() * 7 + (i > 66 && i < 72 ? 48 : 0)) : 8 + ((m.id * 37) % 70) + Math.round(r() * 6), msg: "200 - OK" });
  for (let i = 90; i < 100; i++) list[i].status = 1; // recent beats healthy unless a scenario says otherwise
  const tail = (statuses, patch) => statuses.forEach((s, k) => Object.assign(list[100 - statuses.length + k], { status: s, ...patch(s) }));
  if (scenario === "incident") {
    if (m.name === "Immich") tail([1, 1, 0, 0, 0, 0, 0, 0, 0, 0], (s) => (s === 0 ? { ping: null, msg: "connect ECONNREFUSED 10.0.0.12:2283" } : {}));
    if (m.name === lastHost) tail([1, 1, 1, 0, 0, 0, 0, 0], (s) => (s === 0 ? { ping: null, msg: "No heartbeat in the time window" } : {}));
    if (m.name === "Paperless-ngx") tail([1, 1, 3, 3, 3, 3], (s) => (s === 3 ? { msg: "Under maintenance" } : {}));
    if (m.name === "Mealie") tail([1, 1, 1, 2, 2, 1, 2, 2], (s) => (s === 2 ? { ping: 1840, msg: "timeout of 48000ms exceeded (retrying)" } : {}));
  }
  if (scenario === "incident" && m.name === "Nextcloud") tail([1, 0, 0], (s) => (s === 0 ? { ping: null, msg: "container stopped" } : {}));
  // a paused monitor stops sending heartbeats: Nextcloud's last one is 30 minutes old
  const quiet = scenario === "incident" && m.name === "Nextcloud" ? 30 * 60_000 : 0;
  return list.map((b, i) => ({ ...b, time: utc(now - quiet - (99 - i) * 60_000) }));
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  const send = (code, body) => (res.writeHead(code, { "content-type": "application/json" }), res.end(JSON.stringify(body)));
  if (url.pathname === "/__scenario") {
    scenario = url.searchParams.get("name") ?? scenario;
    return send(200, { scenario });
  }
  // "offline": Kuma stops answering while the mock Glances servers keep running
  if (scenario === "offline") return req.socket.destroy();
  if (url.pathname === `/api/status-page/${SLUG}`) {
    const groups = [...new Set(monitors.map((m) => m.group))].map((g, gi) => ({
      id: gi + 1, name: g, weight: gi + 1,
      monitorList: monitors.filter((m) => m.group === g).map((m) => ({ id: m.id, name: m.name, sendUrl: 0, type: "http" })),
    }));
    return send(200, {
      config: { slug: SLUG, title: "Home", published: true },
      incident: null,
      publicGroupList: groups,
      maintenanceList: [],
    });
  }
  if (url.pathname === `/api/status-page/heartbeat/${SLUG}`) {
    const heartbeatList = {}, uptimeList = {};
    for (const m of monitors) {
      const beats = beatsFor(m);
      heartbeatList[m.id] = beats;
      uptimeList[`${m.id}_24`] = m.name === "Immich" && scenario === "incident" ? 0.912 : 0.9985 - ((m.id * 7) % 11) / 10000;
    }
    return send(200, { heartbeatList, uptimeList });
  }
  send(404, { msg: "not found" });
});
// ---- mock Glances for each host that names a local address ----
// The host with `disk:` set serves API v5 (rates in bytes_recv/bytes_sent), the others v4, so both paths get exercised.
const wave = (base, amp, period) => Math.max(1, Math.min(99, base + amp * Math.sin(Date.now() / period)));
// stable, distinct load for any host name: a hash of the name seeds the levels
const profile = (name) => {
  let h = 2166136261;
  for (const c of name) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const r = rng(h);
  return { cpu: [8 + r() * 30, 4 + r() * 10], mem: [30 + r() * 40, 1 + r() * 3], disk: Math.round(30 + r() * 60), rx: (2 + r() * 40) * 1e6, tx: (1 + r() * 8) * 1e6 };
};
for (const h of cfg.hosts ?? []) {
  if (!h.glances) continue;
  const u = new URL(h.glances);
  if (!["127.0.0.1", "localhost"].includes(u.hostname)) continue;
  const pr = profile(h.name);
  const api = h.disk ? 5 : 4;
  const nic = (name, rx, tx) => (api === 5 ? { interface_name: name, bytes_recv: rx, bytes_sent: tx } : { interface_name: name, bytes_recv_rate_per_sec: rx, bytes_sent_rate_per_sec: tx });
  // a host with glances_password_env wants HTTP Basic, as Glances started with a password does
  const login = h.glances_password_env ? `Basic ${Buffer.from(`${h.glances_user ?? "glances"}:${process.env[h.glances_password_env] ?? ""}`).toString("base64")}` : null;
  http.createServer((req, res) => {
    const path = new URL(req.url, "http://x").pathname;
    if (login && req.headers.authorization !== login) return res.writeHead(401, { "www-authenticate": 'Basic realm="Glances"' }).end();
    const send = (b) => (res.writeHead(200, { "content-type": "application/json" }), res.end(JSON.stringify(b)));
    if (path === `/api/${api}/quicklook`) return send({ cpu: wave(...pr.cpu, 4000), mem: wave(...pr.mem, 20000), swap: 0, load: 3 });
    if (path === `/api/${api}/fs`) return send([{ mnt_point: "/", percent: 31.2 }, { mnt_point: h.disk ?? "/", percent: pr.disk }]);
    if (path === `/api/${api}/network`) return send([nic("lo", 900, 900), nic("eth0", Math.max(1, pr.rx + (pr.rx / 3) * Math.sin(Date.now() / 3000)), pr.tx)]);
    res.writeHead(404, { "content-type": "application/json" }).end('{"detail":"Not Found"}');
  }).listen(Number(u.port), "127.0.0.1", () => console.log(`mock glances (API v${api}${login ? ", login" : ""}) for ${h.name} on :${u.port}`));
}

server.listen(PORT, () => console.log(`mock kuma on :${PORT} slug=${SLUG} scenario=${scenario}`));

// ---- targets for URL checks (check: "http://127.0.0.1:3398/<name>") ----
// Answers 200, except /down-in-incident, which answers 503 in the "incident" scenario.
const CHECK_PORT = Number(process.env.MOCK_CHECK_PORT ?? 3398);
http.createServer((req, res) => {
  const bad = scenario === "incident" && req.url?.startsWith("/down-in-incident");
  setTimeout(() => res.writeHead(bad ? 503 : 200, { "content-type": "text/plain" }).end(bad ? "unavailable" : "ok"), 5 + Math.random() * 30);
}).listen(CHECK_PORT, "127.0.0.1", () => console.log(`mock URL-check targets on :${CHECK_PORT}`));

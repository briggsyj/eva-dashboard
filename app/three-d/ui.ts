// HTML pieces made for 3D: small, single-purpose elements that each become their own surface in the scene
// (tiles, plates, chips, tags, a callout), instead of whole dashboard panels pasted onto a plane.
import { mdiChip, mdiDesktopTower, mdiNas, mdiRouterWireless, mdiSwitch, mdiVpn, mdiWeb } from "@mdi/js";
import { copyText } from "~/lib/copy";
import type { SceneHost, SceneModel, SceneService, SceneState } from "~/lib/scene-model";

export const TAG: Record<string, string> = { 1: "UP", 0: "LOST", 2: "PENDING", 3: "STANDBY", missing: "NO MONITOR", none: "" };
export const tagOf = (x: SceneService) => TAG[String(x.s)];
export const monitored = (s: SceneState) => s !== "none" && s !== "missing";
export const rate = (b: number | null) => (b == null ? "—" : b >= 1e6 ? (b / 1e6).toFixed(1) + " MB/s" : (b / 1e3).toFixed(0) + " KB/s");
export const pctText = (v: number | null) => (v == null ? "—" : Math.round(v * 100) + "%");
export const dur = (ms: number) => {
  const t = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(t / 3600)}:${String(Math.floor((t % 3600) / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
};

export const esc = (v: unknown) => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const pathUrl = (d: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${d}"/></svg>`)}`;
/** the service's icon as a one-colour mask, like the Default page's fetched icons */
export const icon = (x: { iconPath: string | null; iconSrc: string | null }) => {
  const url = x.iconSrc ?? pathUrl(x.iconPath ?? mdiWeb);
  return `<i class="ic" style="--ic:url('${esc(url)}')" aria-hidden="true"></i>`;
};
const KIND_ICON: Record<string, string> = { router: mdiRouterWireless, ap: mdiRouterWireless, gateway: mdiRouterWireless, modem: mdiRouterWireless, firewall: mdiRouterWireless, switch: mdiSwitch, vpn: mdiVpn, nas: mdiNas, storage: mdiNas, sbc: mdiChip };
export const hostIcon = (kind: string) => icon({ iconPath: KIND_ICON[kind] ?? mdiDesktopTower, iconSrc: null });

export const svc = (m: SceneModel, key: string) => m.services.find((v) => v.key === key);
export const hostOf = (m: SceneModel, name: string) => m.hosts.find((v) => v.name === name);

export interface Piece {
  el: HTMLElement;
  update(m: SceneModel): void;
}

export function box(cls: string, w: number, h: number | null, html: string) {
  const d = document.createElement("div");
  d.className = "u3 " + cls;
  d.style.width = w + "px";
  if (h) d.style.height = h + "px";
  d.innerHTML = html;
  return d;
}

/** set text (or an attribute) only when it changed, so HTML-in-Canvas repaints only what moved */
export const put = (root: Element, sel: string | null, v: unknown, attr?: string) => {
  const n = sel ? root.querySelector(sel) : root;
  if (!n) return;
  if (attr) {
    if (n.getAttribute(attr) !== String(v)) n.setAttribute(attr, String(v));
  } else if (n.textContent !== String(v)) n.textContent = String(v);
};

function wireCopy(root: HTMLElement, done: (ok: boolean, b: HTMLElement) => void) {
  for (const b of root.querySelectorAll<HTMLElement>("[data-copy]")) {
    b.addEventListener("click", () => void copyText(b.dataset.copy!).then((ok) => done(ok, b)));
  }
}

/** one service tile: a link, a copy button for `copy:` entries, or plain text */
export function tile(x: SceneService, w = 300): Piece {
  const el = box("tile", w, 84, "");
  const inner = `${icon(x)}<span class="tl-t"><b>${esc(x.name)}</b><small>${esc(x.copy ? "Copy " + x.copy : x.description)}</small></span><em class="tl-v"></em>`;
  el.innerHTML = x.copy
    ? `<button class="tl" type="button" data-copy="${esc(x.copy)}" aria-label="${esc(`${x.name}: copy ${x.copy}`)}">${inner}</button>`
    : x.url
      ? `<a class="tl" href="${esc(x.url)}">${inner}</a>`
      : `<div class="tl tl-static">${inner}</div>`;
  wireCopy(el, (ok, b) => {
    const sm = b.querySelector("small")!;
    sm.textContent = ok ? "Copied ✓" : "Copy failed";
    setTimeout(() => (sm.textContent = "Copy " + b.dataset.copy), 1600);
  });
  return {
    el,
    update(m) {
      const y = svc(m, x.key);
      if (!y) return;
      put(el, null, y.s, "data-s");
      put(el, ".tl-v", y.s === 1 ? (y.ms != null ? Math.round(y.ms) + " ms" : "UP") : tagOf(y));
    },
  };
}

/** compact service link for the STATUS face: icon, name and a status lamp */
export function link(x: SceneService, w = 260, h = 56): Piece {
  const el = box("tile lk", w, h, "");
  const inner = `${icon(x)}<b>${esc(x.name)}</b><i class="lk-s mono"></i>`;
  const label = x.copy ? `${x.name}: copy ${x.copy}` : x.name;
  el.innerHTML = x.copy
    ? `<button class="tl" type="button" data-copy="${esc(x.copy)}" aria-label="${esc(label)}" title="Copy ${esc(x.copy)}">${inner}</button>`
    : x.url
      ? `<a class="tl" href="${esc(x.url)}" title="${esc(x.description || x.name)}">${inner}</a>`
      : `<div class="tl tl-static">${inner}</div>`;
  wireCopy(el, (ok, b) => {
    const n = b.querySelector("b")!;
    n.textContent = ok ? "Copied ✓" : "Copy failed";
    setTimeout(() => (n.textContent = x.name), 1600);
  });
  return {
    el,
    update(m) {
      const y = svc(m, x.key);
      if (!y) return;
      put(el, null, y.s, "data-s");
      // only problems get words; healthy links stay quiet
      put(el, ".lk-s", y.s === 0 ? "LOST" : y.s === 2 ? "PEND" : "");
    },
  };
}

/** phones: every service link in one pane that scrolls on its own (vertical swipes scroll, sideways ones turn) */
export function linkPane(list: SceneService[], w: number, h: number): Piece {
  const el = box("lkpane", w, h, `<div class="lkp-h mono"><span>LINKS 連絡</span><span>${list.length}</span></div><div class="lkp-g"></div>`);
  const grid = el.querySelector(".lkp-g")!;
  const pieces = list.map((x) => {
    const p = link(x);
    p.el.style.width = p.el.style.height = "";
    grid.appendChild(p.el);
    return p;
  });
  return { el, update: (m) => pieces.forEach((p) => p.update(m)) };
}

/** STATUS summary: how many services answer, counts by state, and what is down for how long */
export function overview(w = 640, meta = false): Piece {
  const el = box("ov", w, meta ? 240 : 210, `<div class="ov-top"><span class="ov-site mono"></span><span class="ov-state"></span></div><div class="ov-main"><b class="ov-n mono"></b><span class="ov-l">SERVICES ONLINE<br><span class="ov-jp">稼働中</span></span></div><div class="ov-counts"></div>${meta ? '<span class="ov-meta mono"></span>' : ""}<p class="ov-line mono"></p>`);
  return {
    el,
    update(m) {
      const v = m.stale ? { tone: "stale", jp: "断絶", word: "NO LINK" } : VERDICT[m.summary.overall];
      const down = m.services.filter((x) => x.s === 0);
      const n = (s: SceneState) => m.services.filter((x) => x.s === s).length;
      el.dataset.tone = m.stale ? "stale" : down.length ? "alert" : n(2) ? "warn" : "ok";
      put(el, ".ov-site", "総合監視 · " + m.site);
      put(el, ".ov-state", `${v.word} ${v.jp}`);
      put(el, ".ov-n", `${m.summary.up}/${m.summary.total}`);
      const counts = [[0, "DOWN"], [2, "PENDING"], [3, "STANDBY"]] as const;
      const html = counts.filter(([s]) => n(s)).map(([s, w]) => `<span data-s="${s}">${n(s)} ${w}</span>`).join("") || `<span data-s="1">ALL RESPONDING</span>`;
      if (el.querySelector(".ov-counts")!.innerHTML !== html) el.querySelector(".ov-counts")!.innerHTML = html;
      if (meta) put(el, ".ov-meta", `${m.summary.avgUptime == null ? "—" : m.summary.avgUptime + "%"} UPTIME · ${m.summary.median == null ? "—" : m.summary.median + " ms"} MEDIAN`);
      const now = Date.now();
      put(el, ".ov-line", m.stale
        ? "Status source offline · last known state"
        : down.length
          ? down.slice(0, 2).map((x) => `${x.name.toUpperCase()} LOST ${x.since ? dur(now - x.since) : ""}`).join(" · ") + (down.length > 2 ? ` · +${down.length - 2}` : "")
          : "");
    },
  };
}

export function plate(code: string, name: string, w = 560) {
  const el = box("plate", w, 92, `<span class="pl-code mono">${esc(code)}</span><h2>${esc(name)}</h2><span class="pl-n mono"></span>`);
  return { el, set: (txt: string, alert: boolean) => { put(el, ".pl-n", txt); put(el, null, alert, "data-alert"); } };
}

/** giant outlined word, the back layer of a face */
export function watermark(word: string, w: number, h: number): Piece {
  return { el: box("wm", w, h, `<span>${esc(word)}</span>`), update() {} };
}

const VERDICT = {
  down: { tone: "alert", jp: "非常", word: "ALERT" },
  pending: { tone: "warn", jp: "保留", word: "PENDING" },
  standby: { tone: "neutral", jp: "待機", word: "STANDBY" },
  nominal: { tone: "ok", jp: "正常", word: "NOMINAL" },
} as const;

export function verdict(w = 640): Piece {
  const el = box("verdict", w, 250, `<div class="vd-top"><span class="vd-site mono"></span><span class="vd-jp"></span></div><b class="vd-word"></b><p class="vd-line"></p>`);
  return {
    el,
    update(m) {
      const v = m.stale ? { tone: "stale", jp: "断絶", word: "NO LINK" } : VERDICT[m.summary.overall];
      const down = m.services.filter((x) => x.s === 0).length;
      el.dataset.tone = v.tone;
      put(el, ".vd-site", "総合監視 · " + m.site);
      put(el, ".vd-jp", v.jp);
      put(el, ".vd-word", v.word);
      put(el, ".vd-line", m.stale ? "Status source offline · last known state" : `${down ? `${down} SERVICE${down > 1 ? "S" : ""} DOWN · ` : ""}${m.summary.up} of ${m.summary.total} monitors responding`);
    },
  };
}

export function stat(label: string, jp: string, fn: (m: SceneModel) => [string, string, string?], w = 230): Piece {
  const el = box("stat", w, 118, `<small>${esc(label)} <span>${jp}</span></small><b class="mono"></b><em></em>`);
  return {
    el,
    update(m) {
      const [v, sub, tone] = fn(m);
      put(el, "b", v);
      put(el, "em", sub);
      put(el, null, tone ?? "", "data-tone");
    },
  };
}

export function incident(key: string, w = 460): Piece {
  const el = box("incident", w, 190, `<div class="in-h"><span class="mono">障害継続 · LOST FOR</span><b class="in-name"></b></div><div class="in-t mono"></div><div class="in-f mono"><span class="in-up"></span><span>LAST: NO REPLY</span></div>`);
  return {
    el,
    update(m) {
      const y = svc(m, key);
      if (!y) return;
      put(el, ".in-name", y.name.toUpperCase());
      put(el, ".in-t", y.since ? dur(Date.now() - y.since) : "—");
      put(el, ".in-up", y.up == null ? "24H —" : `24H ${y.up}%`);
    },
  };
}

const RING = [["c", 44, "#f08724"], ["m", 32, "#ffb066"], ["d", 20, "#c9a27a"]] as const;
/** CPU / MEM / DISK as three concentric rings, drawn in the chip itself */
const ringsSvg = () => `<svg class="hc-r" viewBox="0 0 100 100" aria-hidden="true">${RING.map(([k, r, col]) => `<circle cx="50" cy="50" r="${r}" pathLength="100" class="tr"/><circle cx="50" cy="50" r="${r}" pathLength="100" class="rg r${k}" stroke="${col}" stroke-dasharray="0 100"/>`).join("")}</svg>`;

export function hostChip(h: SceneHost, w = 300, hpx?: number, rings = false): Piece {
  const g = h.glances;
  const withRings = rings && g;
  const el = box("hchip" + (withRings ? " hchip-r" : ""), w, hpx ?? (g ? 170 : 96), (withRings ? ringsSvg() : "") + `<div class="hc-h"><span class="lamp"></span><b>${esc(h.name)}</b><small class="mono">${esc((h.kind || "host").toUpperCase())}</small></div>${g ? `<div class="hc-g mono"><span>CPU <b class="c"></b></span><span>MEM <b class="m"></b></span><span>DISK <b class="d"></b></span></div><div class="hc-n mono"><span>RX <b class="rx"></b></span><span>TX <b class="tx"></b></span></div>` : `<div class="hc-n mono"><span>REACHABLE <b class="ms"></b></span></div>`}`);
  return {
    el,
    update(m) {
      const y = hostOf(m, h.name);
      if (!y) return;
      put(el, ".lamp", y.s, "data-s");
      if (g) {
        if (withRings) for (const [k] of RING) {
          const v = k === "c" ? y.cpu : k === "m" ? y.mem : y.disk;
          put(el, `.r${k}`, `${Math.round(Math.max(0, Math.min(1, v ?? 0)) * 100)} 100`, "stroke-dasharray");
        }
        put(el, ".c", pctText(y.cpu));
        put(el, ".m", pctText(y.mem));
        put(el, ".d", pctText(y.disk));
        put(el, ".rx", rate(y.rx));
        put(el, ".tx", rate(y.tx));
      } else put(el, ".ms", y.s === 0 ? "LOST" : y.ms != null ? Math.round(y.ms) + " ms" : y.s === "none" ? "NO MONITOR" : "YES");
    },
  };
}

/** small floating name tag for the world view */
export function nameTag(label: string, fn: (m: SceneModel) => [unknown, string], w = 250): Piece {
  const el = box("ntag", w, 58, `<span class="lamp"></span><b>${esc(label)}</b><em class="mono"></em>`);
  el.tabIndex = 0;
  el.setAttribute("role", "button");
  return {
    el,
    update(m) {
      const [st, val] = fn(m);
      put(el, ".lamp", st, "data-s");
      put(el, "em", val);
      put(el, null, st === 0, "data-alert");
    },
  };
}

export function spark(vals: (number | null)[], w: number, h: number, warn = 1) {
  if (!vals.length) return "";
  const max = Math.max(warn, ...vals.filter((v): v is number => v != null)) * 1.1;
  const bw = w / vals.length;
  return vals
    .map((v, i) => v == null
      ? `<rect x="${(i * bw).toFixed(1)}" y="0" width="${(bw - 1).toFixed(1)}" height="${h}" fill="#e31c18" opacity=".55"/>`
      : `<rect x="${(i * bw).toFixed(1)}" y="${(h - (v / max) * h).toFixed(1)}" width="${(bw - 1).toFixed(1)}" height="${((v / max) * h).toFixed(1)}" fill="#f08724"/>`)
    .join("");
}

const medianOf = (xs: (number | null)[]) => {
  const ok = xs.filter((v): v is number => v != null).sort((a, b) => a - b);
  return ok.length ? ok[ok.length >> 1] : null;
};

export type Pick = { kind: "service" | "host"; key: string };

/** one reusable callout card: what you tapped, in detail */
export function callout(w = 440) {
  const el = box("callout", w, 300, "");
  let cur: Pick | null = null;
  let copied: string | null = null;
  const update = (m: SceneModel) => {
    if (!cur) return;
    let html = "";
    if (cur.kind === "service") {
      const y = svc(m, cur.key);
      if (!y) return;
      const mon = monitored(y.s);
      const med = mon ? medianOf(y.hist) : null;
      const action = y.copy
        ? `<button type="button" data-copy="${esc(y.copy)}">${copied ?? `COPY ${esc(y.copy)}`}</button>`
        : y.url ? `<a href="${esc(y.url)}">OPEN ↗</a>` : "";
      html = `<div class="co-h">${icon(y)}<div><b>${esc(y.name)}</b><small>${esc(y.group.toUpperCase())} · ${esc(y.description)}</small></div><span class="co-tag" data-s="${y.s}">${mon ? tagOf(y) : y.s === "missing" ? "NO MONITOR" : "NOT MONITORED"}</span></div>
        <div class="co-row mono"><span>NOW <b>${y.ms != null ? Math.round(y.ms) + " ms" : "—"}</b></span><span>MEDIAN <b>${med != null ? Math.round(med) + " ms" : "—"}</b></span><span>24H <b>${y.up == null ? "—" : y.up + "%"}</b></span></div>
        <svg class="co-sp" viewBox="0 0 400 70" preserveAspectRatio="none" aria-hidden="true">${mon ? spark(y.hist, 400, 70) : ""}</svg>
        <div class="co-f">${action}<span class="mono">${y.s === "missing" ? "Monitor not found on the status page" : y.s === "none" ? "No status check" : `Last ${y.hist.length} checks`}</span></div>`;
    } else {
      const h = hostOf(m, cur.key);
      if (!h) return;
      const word = h.s === 1 ? "REACHABLE" : h.s === 0 ? "LOST" : h.s === 2 ? "PENDING" : h.s === 3 ? "STANDBY" : "NO MONITOR";
      html = `<div class="co-h">${hostIcon(h.kind)}<div><b>${esc(h.name)}</b><small>${esc((h.kind || "host").toUpperCase())}${h.via.length ? " · VIA " + esc(h.via.join(", ").toUpperCase()) : ""}</small></div><span class="co-tag" data-s="${h.s}">${word}</span></div>
        ${h.glances
          ? `<div class="co-g">${(["cpu", "mem", "disk"] as const).map((k) => `<div><small>${k.toUpperCase()}</small><span class="bar"><i style="width:${Math.round((h[k] ?? 0) * 100)}%"></i></span><b class="mono">${pctText(h[k])}</b></div>`).join("")}</div><div class="co-row mono"><span>RX <b>${rate(h.rx)}</b></span><span>TX <b>${rate(h.tx)}</b></span></div>`
          : `<p class="co-p">Reachability only. Add <span class="mono">glances:</span> to this host for load, memory and disk.</p>`}`;
    }
    if (el.innerHTML !== html) {
      el.innerHTML = html;
      wireCopy(el, (ok) => {
        copied = ok ? "COPIED ✓" : "COPY FAILED";
        update(m);
        setTimeout(() => { copied = null; update(m); }, 1600);
      });
    }
  };
  return {
    el,
    update,
    show(p: Pick | null) { cur = p; copied = null; },
    get cur() { return cur; },
  };
}

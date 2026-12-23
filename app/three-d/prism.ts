// 3D mode · PRISM: the dashboard's sections on the faces of a prism. Faces come from the config: STATUS, one per
// group. Each face is layered in depth (watermark at the back, tiles in the middle, plates and alerts in
// front) and only the face you are on stands out in full depth.
import * as THREE from "three";
import { groupState, type SceneModel } from "~/lib/scene-model";
import { dust, ease, slug, frame, hexFloor, lerp, MINT, ORANGE, RED, reducedMotion, setup, stColor, tweener, type SceneHandle, type SceneOptions } from "./env";
import type { Surface } from "./surfaces";
import { box, hostChip, link, monitored, overview, put, stat, tile, plate, type Piece } from "./ui";
import { hexField } from "./hexfield";
import { connectorWall, MIXES, type Panel } from "./panels";

interface Item {
  it: Surface;
  g: THREE.Group;
  x: number;
  y: number;
  z: number;
  k: number;
  hover: number;
  lift: number;
  svc?: string;
  lamp?: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  glow?: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  slab?: THREE.Mesh;
  down?: boolean;
}
interface Face {
  key: string;
  kind: "status" | "group";
  group?: string;
  root: THREE.Group;
  items: Item[];
  open: number;
  frame?: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>;
}

export function start(opts: SceneOptions, first: SceneModel): SceneHandle<SceneModel> {
  const { host, overlay, hint, force, page, onPage } = opts;
  const env = setup(host, { fov: 36, force, fog: new THREE.FogExp2(0x060405, 0.07) });
  const { renderer, scene, camera, surfaces, size, signal } = env;
  const reduced = reducedMotion();
  let model = first;
  scene.add(new THREE.HemisphereLight(0xffd0a8, 0x140606, 1.2));
  const isPhone = size.w < 700;
  hint.innerHTML = isPhone ? "<b>Swipe</b> or use the tabs to turn." : "<b>Swipe</b>, the tabs or <b>← →</b> turn the prism.";

  // face size in world units, from the viewport
  const FW = 2;
  const vh = size.h - (isPhone ? 300 : 250);
  const natH = Math.max(0.8, Math.min(FW * (vh / Math.min(size.w - 32, 1100)), isPhone ? 3.6 : 1.35));
  const chipH = () => (first.hosts.some((h) => h.glances) ? 184 : 104);
  // phones: never squatter than the STATUS face needs (summary, hex field at full shape, system panel);
  // a short screen sees the whole prism from a little further back
  const hw0 = FW * 0.96;
  const phoneW = (hw0 - 0.04) / 2, unit = (phoneW * 88) / 300;
  const columns = [0, 0]; // height used
  const slots = [...first.hosts].sort((a, b) => Number(b.glances) - Number(a.glances)).map((h) => {
    const c = columns[1] < columns[0] ? 1 : 0, y = columns[c], th = h.glances ? unit * 2 + 0.04 : unit;
    columns[c] += th + 0.04;
    return { h, c, y, th };
  });
  const system = first.hosts.length || first.internet
    ? (hw0 * 34) / 360 + 0.1 + Math.max(...columns) + (first.internet ? (FW * 0.3 * 118) / 300 + 0.05 : 0)
    : 0;
  const FH = isPhone ? Math.max(natH, 0.02 + (hw0 * 240) / 640 + 0.05 + (hw0 * 300) / 640 + system + 0.06) : natH;
  const squeeze = FH / natH;
  const faces: Face[] = [];
  const updaters: ((m: SceneModel) => void)[] = [];
  const live = <P extends Piece>(p: P) => { updaters.push((m) => p.update(m)); return p; };

  // element on a face: x,y = centre in face coords, z = depth when the face is open
  const place = (face: Face, el: HTMLElement, w: number, x: number, y: number, z: number, o: { interactive?: boolean } = {}) => {
    const it = surfaces.add(el, w, { minScale: 2, transparent: true, ...o });
    const g = new THREE.Group();
    g.add(it.mesh);
    g.position.set(x, y, z);
    face.root.add(g);
    const item: Item = { it, g, x, y, z, k: face.items.length, hover: 0, lift: 0 };
    face.items.push(item);
    return item;
  };
  const newFace = (key: string, kind: Face["kind"], group?: string) => {
    const f: Face = { key, kind, group, root: new THREE.Group(), items: [], open: 0 };
    faces.push(f);
    return f;
  };
  const left = -FW / 2, top = FH / 2;

  // back layer of a face (grid, border, giant outlined word), drawn in WebGL rather than as a DOM panel:
  // a face-sized DOM layer behind the tiles is what Chrome on a 2x Mac drew over them (orange and dark blocks)
  const backdrop = (face: Face, word: string, pxW: number, pxH: number) => {
    const S = 2, cv = document.createElement("canvas");
    cv.width = pxW * S;
    cv.height = pxH * S;
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const family = getComputedStyle(host).getPropertyValue("--eva-display").trim() || "sans-serif";
    const draw = () => {
      const c = cv.getContext("2d")!;
      c.setTransform(S, 0, 0, S, 0, 0);
      c.clearRect(0, 0, pxW, pxH);
      c.fillStyle = "rgba(10,5,6,.55)";
      c.fillRect(0, 0, pxW, pxH);
      c.strokeStyle = "rgba(240,135,36,.07)";
      c.lineWidth = 1;
      c.beginPath();
      for (let x = 0; x < pxW; x += 28) { c.moveTo(x + 0.5, 0); c.lineTo(x + 0.5, pxH); }
      for (let y = 0; y < pxH; y += 28) { c.moveTo(0, y + 0.5); c.lineTo(pxW, y + 0.5); }
      c.stroke();
      c.strokeStyle = "rgba(240,135,36,.25)";
      c.strokeRect(0.5, 0.5, pxW - 1, pxH - 1);
      c.font = `400 230px ${family}`;
      if ("letterSpacing" in c) (c as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "9px";
      c.textBaseline = "alphabetic";
      c.lineWidth = 2;
      c.strokeStyle = "rgba(240,135,36,.28)";
      c.strokeText(word, 10, pxH - 14);
      tex.needsUpdate = true;
    };
    draw();
    document.fonts?.load(`400 230px ${family}`, word).then(() => !signal.aborted && draw(), () => {});
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(FW, (FW * pxH) / pxW),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }),
    );
    mesh.position.z = -0.14;
    face.root.add(mesh);
    signal.addEventListener("abort", () => { tex.dispose(); mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); });
  };
  const wmH = Math.round((1100 * FH) / FW);

  // ---- STATUS: the summary and every service's link lead; the overall word is a small chip ----
  const status = newFace("STATUS", "status");
  backdrop(status, "状態", 1100, wmH);
  const ovW = isPhone ? FW * 0.96 : FW * 0.56, ovH = (ovW * 240) / 640;
  const ovItem = place(status, live(overview(640, true)).el, ovW, isPhone ? 0 : left + ovW / 2 + 0.04, top - ovH / 2 - (isPhone ? 0.02 : 0.05), 0.12);
  const ovPiece = updaters.length - 1;
  // the Default page's hex field: calm when nominal, trouble spreading over it
  let linksTop: number;
  let systemTop: number | null = null;
  if (isPhone) {
    const hw = FW * 0.96;
    // the hex field takes whatever height the system panel below does not need
    const hh = Math.max((hw * 300) / 640, FH - (0.02 + ovH + 0.05 + system + 0.06));
    const hy0 = ovItem.y - ovH / 2 - 0.05;
    const hx = live(hexField(520, Math.round((520 * hh) / hw)));
    signal.addEventListener("abort", () => hx.dispose());
    const hy = hy0 - hh / 2;
    place(status, hx.el, hw, 0, hy, 0.1, { interactive: false });
    linksTop = hy - hh / 2 - 0.04;
  } else {
    const hw = FW - ovW - 0.14, hh = ovH;
    const hx = live(hexField(480, Math.round((480 * hh) / hw)));
    signal.addEventListener("abort", () => hx.dispose());
    place(status, hx.el, hw, left + ovW + 0.1 + hw / 2, ovItem.y, 0.1, { interactive: false });
    linksTop = ovItem.y - ovH / 2 - 0.07;
  }
  // with no machines or internet check: every service as a compact link, in config order, sized to fit what is left of the face.
  // Columns are added until the grid fits.
  links: {
    const list = first.groups.flatMap((g) => first.services.filter((x) => x.group === g));
    const W = FW * 0.96, H = linksTop - (-top + 0.04), gap = isPhone ? 0.03 : 0.025;
    if (first.hosts.length || first.internet) {
      // the system panel (machines, internet) goes here instead of links; the group faces have the services
      systemTop = linksTop;
      break links;
    }
    // nothing to report on: the face keeps the links rather than sit empty
    const pxW = isPhone ? 205 : 260;
    let cols = isPhone ? 2 : 4;
    const natH = (c: number) => (((W - gap * (c - 1)) / c) * 56) / pxW;
    while (!isPhone && cols < 8 && Math.ceil(list.length / cols) * (natH(cols) + gap) > H) cols++;
    const rows = Math.max(1, Math.ceil(list.length / cols));
    const cw = (W - gap * (cols - 1)) / cols;
    const ch = Math.min(natH(cols), H / rows - gap);
    const pxH = Math.round((pxW * ch) / cw);
    list.forEach((x, i) => {
      const c = i % cols, r = Math.floor(i / cols);
      place(status, live(link(x, pxW, pxH)).el, cw, -W / 2 + cw / 2 + c * (cw + gap), linksTop - ch / 2 - r * (ch + gap), 0.05);
    });
  }

  // ---- one face per group ----
  const cols = isPhone ? 2 : 4; // four across leaves room for the panels under them
  const tpx = isPhone ? 230 : 280;
  const pw = isPhone ? FW * 0.8 : FW * 0.96; // desktops: the header runs the width of the face
  const plW = isPhone ? 560 : 1100, ph = (pw * 92) / plW;
  let mixes = 0; // pages with panels so far
  first.groups.forEach((g, gi) => {
    const f = newFace(g.toUpperCase(), "group", g);
    backdrop(f, g.toUpperCase(), 1100, wmH);
    const pl = plate(`SEC-${String(gi + 1).padStart(2, "0")}`, g.toUpperCase(), plW);
    const plItem = place(f, pl.el, pw, isPhone ? left + pw / 2 - 0.02 : 0, top - ph / 2 + 0.03, 0.16, { interactive: false });
    updaters.push((m) => {
      const xs = m.services.filter((x) => x.group === g);
      const mon = xs.filter((x) => monitored(x.s));
      pl.set(mon.length ? `${mon.filter((x) => x.s === 1).length}/${mon.length} UP` : `${xs.length}`, groupState(m, g) === 0);
    });
    const gap = 0.04;
    const cw = (FW * 0.96 - gap * (cols - 1)) / cols;
    const th = (cw * 84) / tpx;
    const mine = first.services.filter((x) => x.group === g);
    // desktops: rows are balanced and each fills the width (7 services sit as 4 + 3, 3 as one row of 3)
    const rows = Math.ceil(mine.length / cols);
    const slots = mine.map((_, i) => {
      if (isPhone) return { r: Math.floor(i / cols), c: i % cols, tw: cw };
      const base = Math.floor(mine.length / rows), extra = mine.length % rows;
      let r = 0, c = i;
      while (c >= base + (r < extra ? 1 : 0)) c -= base + (r++ < extra ? 1 : 0);
      const k = base + (r < extra ? 1 : 0);
      // a lone service keeps to half the face rather than stretching across it
      return { r, c, tw: (FW * 0.96 - gap * (Math.max(2, k) - 1)) / Math.max(2, k) };
    });
    mine.forEach((x, i) => {
      const { r, c, tw } = slots[i];
      const t = live(tile(x, Math.round((84 * tw) / th)));
      const el = place(f, t.el, tw, -FW * 0.48 + tw / 2 + c * (tw + gap), plItem.y - ph / 2 - 0.06 - th / 2 - r * (th + gap), 0.05);
      // slab and status lamp: real geometry beside the HTML
      const slab = new THREE.Mesh(new THREE.BoxGeometry(tw, th, 0.03), new THREE.MeshStandardMaterial({ color: 0x120809, roughness: 0.7 }));
      slab.position.z = -0.018;
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.018, th * 0.6, 0.04), new THREE.MeshBasicMaterial({ color: MINT }));
      lamp.position.set(tw / 2 + 0.004, 0, 0);
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(tw * 1.25, th * 1.8), new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      glow.position.z = -0.05;
      el.g.add(slab, lamp, glow);
      Object.assign(el, { svc: x.key, lamp, glow, slab });
      t.el.addEventListener("pointerenter", () => (el.hover = 1), { signal });
      t.el.addEventListener("pointerleave", () => (el.hover = 0), { signal });
    });
    // desktops: what these services have been doing, filling the face under their tiles
    if (isPhone || !mine.some((x) => monitored(x.s))) return;
    const yTop = plItem.y - ph / 2 - 0.06 - rows * (th + gap) - 0.01;
    const h = yTop - (-FH / 2 + 0.1);
    if (h < 0.3) return;
    const add = (make: (g: string, w: number, h: number) => Panel, w: number, x: number) => {
      const pxW = Math.round(w * 560);
      const p = live(make(g, pxW, Math.round((pxW * h) / w)));
      signal.addEventListener("abort", () => p.dispose());
      place(f, p.el, w, x + w / 2, yTop - h / 2, 0.08);
    };
    const W = FW * 0.96;
    const [wide, narrow] = MIXES[mixes++ % MIXES.length];
    // the connector wall has its own shape: give it the width that matches the height, so it is not letterboxed
    const nw = narrow === connectorWall ? Math.max(W * 0.34, Math.min(W * 0.56, h * 1.92)) : (W - gap) * 0.36;
    add(wide, W - gap - nw, -W / 2);
    add(narrow, nw, W / 2 - nw);
  });

  // ---- SYSTEM ----
  let bars: { group: THREE.Group; by: number; warn: number; scale: number } | null = null;
  // machines and the internet, laid out in the band from yTop down to the face's bottom
  const systemPanel = (f: Face, yTop: number) => {
    const n = first.hosts.length;
    // internet strip along the bottom: its label on the left, the bars beside it
    const lw = FW * (isPhone ? 0.3 : 0.16);
    const lh = (lw * 118) / 300;
    const by = -FH / 2 + 0.06;
    if (isPhone) {
      // phones: two columns, half the width each, filled without holes: a machine without gauges is half as tall
      const floor = first.internet ? by + lh + 0.05 : -FH / 2 + 0.06;
      const k = Math.min(1, (yTop - floor) / Math.max(...columns));
      for (const { h, c, y, th } of slots) {
        const tw = phoneW * k;
        place(f, live(hostChip(h, 300, Math.round((300 * th) / phoneW), true)).el, tw, (c ? 1 : -1) * (0.02 + tw / 2), yTop - (y + th / 2) * k, 0.06);
      }
    } else {
      // desktops: equal tiles filling the width, so the grid's edges line up with the panels above
      const floor = first.internet ? by + lh + 0.05 : -FH / 2 + 0.06;
      const cols = Math.max(2, Math.min(4, n)), rows = Math.ceil(n / cols), gap = 0.04;
      const tw = (FW * 0.96 - gap * (cols - 1)) / cols;
      // the tile takes the height there is and is laid out as wide as its slot, never narrower than on a phone
      const th = Math.min((yTop - floor - gap * (rows - 1)) / rows, 0.5);
      const pxW = Math.max(320, Math.round((chipH() * tw) / th)), pxH = Math.round((pxW * th) / tw);
      const gw = cols * tw + (cols - 1) * gap;
      first.hosts.forEach((h, i) => {
        const r = Math.floor(i / cols), c = i % cols;
        place(f, live(hostChip(h, pxW, pxH, true)).el, tw, -gw / 2 + tw / 2 + c * (tw + gap), yTop - th / 2 - r * (th + gap), 0.06);
      });
    }
    if (first.internet) {
      // internet latency as a row of bars
      const group = new THREE.Group();
      const n = 32;
      const x0 = -FW * 0.48 + lw + 0.05;
      const bw = (FW * 0.48 - x0) / n;
      for (let i = 0; i < n; i++) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.55, 1, 0.012), new THREE.MeshBasicMaterial({ color: ORANGE }));
        b.position.set(x0 + bw * (i + 0.5), by, 0.04);
        b.scale.y = 0.01;
        group.add(b);
      }
      f.root.add(group);
      const lbl = box("stat", 300, 118, `<small>${first.internet.label.replace(/[<>&]/g, "")} <span>回線</span></small><b class="mono"></b><em>INTERNET · LAST ${n} CHECKS</em>`);
      place(f, lbl, lw, -FW * 0.48 + lw / 2, by + lh / 2, 0.1);
      updaters.push((m) => put(lbl, "b", m.internet?.ms != null ? Math.round(m.internet.ms) + " ms" : m.internet?.s === 0 ? "DOWN" : "—"));
      // the bars stay as low as their label, leaving the height to the tiles
      bars = { group, by, warn: first.internet.warnMs, scale: lh / 0.3 };
    }
  };
  const reach = (m: SceneModel) => (m.hosts.length ? `${m.hosts.filter((h) => h.s === 1).length}/${m.hosts.length} REACHABLE` : "");
  if (systemTop != null) {
    // on the STATUS face, under a small header
    const hd = box("ttag mono", 360, 34, `<span>SYSTEM <i>系統</i></span><span class="sys-n"></span>`);
    const hw = FW * 0.96, hh = ((isPhone ? hw : hw * 0.4) * 34) / 360;
    if (isPhone) place(status, hd, hw, 0, systemTop - hh / 2, 0.06, { interactive: false });
    else place(status, hd, hw * 0.4, -hw * 0.3, systemTop - hh / 2, 0.06, { interactive: false });
    updaters.push((m) => put(hd, ".sys-n", reach(m)));
    systemPanel(status, systemTop - hh - (isPhone ? 0.06 : 0.03));
  }

  // ---- assemble the prism ----
  const N = faces.length;
  const R = FW / 2 / Math.tan(Math.PI / Math.max(3, N)) + 0.3;
  const prism = new THREE.Group();
  scene.add(prism);
  faces.forEach((f, i) => {
    const holder = new THREE.Group();
    holder.rotation.y = (i / N) * Math.PI * 2;
    f.root.position.z = R;
    // a dark back plane, so the faces behind don't show through
    const back = new THREE.Mesh(new THREE.PlaneGeometry(FW + 0.06, FH + 0.06), new THREE.MeshBasicMaterial({ color: 0x070405 }));
    back.position.z = -0.17;
    f.root.add(back);
    const fr = frame(FW + 0.06, FH + 0.06, 0.5);
    fr.position.z = -0.15;
    f.root.add(fr);
    f.frame = fr;
    holder.add(f.root);
    prism.add(holder);
  });

  const floor = hexFloor(60, { scale: 0.5, fade: 14 });
  floor.position.y = -FH / 2 - 0.5;
  scene.add(floor);
  const motes = dust(700, 16, 6);
  motes.position.y = floor.position.y;
  scene.add(motes);

  const fit = () => {
    const vfov = THREE.MathUtils.degToRad(camera.fov);
    return R + 0.2 + Math.max(FH / 2 / Math.tan(vfov / 2), FW / 2 / Math.tan(vfov / 2) / camera.aspect) * (isPhone ? 1.08 : 1.14) * squeeze;
  };
  let camZ = fit();

  // depth: panels and buttons float further in front of their face than they are laid out, so they shift
  // more against it as the view moves. Each is scaled and moved in by the extra distance, so at rest it
  // covers exactly the spot (and size) it had at its laid-out depth.
  const DEPTH = 2.6;
  {
    const d0 = camZ - R;
    for (const f of faces) for (const x of f.items) {
      const z = x.z * DEPTH;
      const k = (d0 - z) / (d0 - x.z);
      x.g.position.x = x.x * k;
      x.g.position.y = x.y * k;
      x.g.scale.setScalar(k);
      x.z = z;
    }
  }

  // tabs
  const bar = document.createElement("nav");
  bar.className = "three-ui three-tabs";
  bar.setAttribute("aria-label", "Sections");
  bar.innerHTML = faces.map((f, i) => `<button type="button" data-i="${i}">${f.key.replace(/[<>&]/g, "")}<span class="lamp"></span></button>`).join("");
  overlay.appendChild(bar);
  const tabs = [...bar.querySelectorAll<HTMLButtonElement>("button")];

  let cur = 0, angle = 0;
  let intro = true;
  const tw = tweener(reduced);
  const STEP = (Math.PI * 2) / N;
  let gen = 0; // a newer turn or a drag cancels the running one
  const go = (i: number, fling = false) => {
    i = ((i % N) + N) % N;
    const from = angle;
    const base = -i * STEP;
    const to = base + Math.PI * 2 * Math.round((from - base) / (Math.PI * 2));
    const faces_ = Math.abs(to - from) / STEP;
    const leaving = faces[cur];
    cur = i;
    tabs.forEach((t, k) => t.setAttribute("aria-current", String(k === i)));
    if (!intro) onPage?.(i === 0 ? null : slug(faces[i].key));
    const arriving = faces[i];
    const g = ++gen;
    const z0 = camZ, bump = fling ? 0 : 0.35 + faces_ * 0.15;
    tw.add((fling ? 240 : 420) + faces_ * 100, (t) => {
      if (g !== gen) return;
      const e = fling ? 1 - (1 - t) ** 3 : ease(t);
      angle = lerp(from, to, e);
      camZ = lerp(z0, fit(), e) + Math.sin(Math.PI * t) * bump;
      if (leaving !== arriving) leaving.open = Math.min(leaving.open, 1 - e);
      for (const f of faces) for (const x of f.items) x.it.u.uShift.value = reduced || fling ? 0 : Math.sin(Math.PI * t) * 0.8;
    }, () => {
      if (g !== gen) return;
      const o0 = arriving.open;
      tw.add(500, (t) => { if (g === gen) arriving.open = lerp(o0, 1, ease(t)); });
    });
  };
  tabs.forEach((t) => (t.onclick = () => go(Number(t.dataset.i))));
  addEventListener("keydown", (e) => {
    if ((e.target as HTMLElement)?.closest?.("input,textarea")) return;
    if (e.key === "ArrowRight") go(cur + 1);
    if (e.key === "ArrowLeft") go(cur - 1);
  }, { signal });

  // swipe: the prism follows the finger, and on release snaps (with the flick's speed) to the nearest face
  const drag = { id: -1, x0: 0, y0: 0, a0: 0, s0: 0, on: false, until: 0, pts: [] as { x: number; t: number }[] };
  const perPx = () => (STEP * 1.25) / Math.max(320, size.w);
  host.addEventListener("pointerdown", (e) => {
    if (drag.id !== -1 || (e.pointerType === "mouse" && e.button !== 0)) return;
    Object.assign(drag, { id: e.pointerId, x0: e.clientX, y0: e.clientY, a0: angle, s0: angle, on: false, pts: [{ x: e.clientX, t: e.timeStamp }] });
  }, { signal });
  addEventListener("pointermove", (e) => {
    if (e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.on) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return;
      drag.on = true;
      drag.a0 = angle - dx * perPx(); // no jump from the dead zone
      gen++;
      for (const f of faces) for (const x of f.items) x.it.u.uShift.value = 0;
    }
    angle = drag.a0 + dx * perPx();
    const off = Math.abs(angle + cur * STEP - Math.PI * 2 * Math.round((angle + cur * STEP) / (Math.PI * 2))) / STEP;
    faces[cur].open = Math.min(faces[cur].open, Math.max(0, 1 - off * 2.5));
    drag.pts.push({ x: e.clientX, t: e.timeStamp });
    while (drag.pts.length > 2 && e.timeStamp - drag.pts[0].t > 90) drag.pts.shift();
  }, { signal });
  const release = (e: PointerEvent) => {
    if (e.pointerId !== drag.id) return;
    drag.id = -1;
    if (!drag.on) return;
    drag.on = false;
    drag.until = e.timeStamp + 300; // swallow the click that ends a drag
    const p0 = drag.pts[0], dt = Math.max(16, e.timeStamp - p0.t);
    const v = (e.clientX - p0.x) / dt; // px per ms
    // faces moved since the drag began, plus a little coast from the flick's speed; a third of a face or a
    // quick flick is enough to turn
    const start = Math.round(-drag.s0 / STEP);
    const d = -(angle + v * 120 * perPx()) / STEP - start;
    const n = Math.abs(d) > 0.3 || Math.abs(v) > 0.25 ? Math.max(1, Math.round(Math.abs(d))) * Math.sign(d || -v) : 0;
    go(start + n, true);
  };
  addEventListener("pointerup", release, { signal });
  addEventListener("pointercancel", release, { signal });
  host.addEventListener("click", (e) => { if (e.timeStamp < drag.until) { e.stopPropagation(); e.preventDefault(); } }, { capture: true, signal });
  const tilt = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    tilt.tx = e.clientX / size.w - 0.5;
    tilt.ty = e.clientY / size.h - 0.5;
  }, { signal });

  // phones: parallax from the motion sensor, like a home screen that shifts with the viewing angle. The rest
  // position follows the phone slowly, so holding it at any angle settles back to the middle.
  if (!reduced && typeof DeviceOrientationEvent !== "undefined" && matchMedia("(pointer: coarse)").matches) {
    let rest: { a: number; b: number } | null = null;
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.beta == null || e.gamma == null) return;
      // turn the sensor axes into screen axes
      const turn = (screen.orientation?.angle ?? 0) % 360;
      const [a, b] = turn === 90 ? [e.beta, -e.gamma] : turn === 270 || turn === -90 ? [-e.beta, e.gamma] : turn === 180 ? [-e.gamma, -e.beta] : [e.gamma, e.beta];
      if (!rest) rest = { a, b };
      rest.a += (a - rest.a) * 0.008;
      rest.b += (b - rest.b) * 0.008;
      const clamp = (v: number) => Math.max(-0.5, Math.min(0.5, v));
      tilt.tx = clamp((a - rest.a) / 25);
      tilt.ty = clamp((b - rest.b) / 25);
    };
    const listen = () => addEventListener("deviceorientation", onTilt, { signal });
    const ask = (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> }).requestPermission;
    if (typeof ask === "function") {
      // iOS asks once, and only from a tap
      host.addEventListener("pointerup", () => { ask().then((r) => r === "granted" && listen(), () => {}); }, { once: true, signal });
    } else listen();
  }

  // live state -> faces
  const update = (m: SceneModel) => {
    model = m;
    for (const u of updaters) u(m);
    for (const f of faces) for (const it of f.items) if (it.svc) {
      const x = m.services.find((v) => v.key === it.svc);
      if (!x) continue;
      it.lamp!.material.color.set(stColor(x.s));
      it.down = x.s === 0;
      it.slab!.visible = monitored(x.s);
    }
    faces.forEach((f, i) => {
      const st = f.kind === "group" ? groupState(m, f.group!) : m.services.some((x) => x.s === 0) || m.hosts.some((h) => h.s === 0) ? 0 : 1;
      f.frame!.material.color.set(st === 0 ? RED : ORANGE);
      tabs[i].querySelector<HTMLElement>(".lamp")!.dataset.s = String(st);
    });
    if (bars && m.internet) {
      const hist = m.internet.hist;
      bars.group.children.forEach((b, i) => {
        const v = hist[hist.length - bars!.group.children.length + i];
        const mesh = b as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
        mesh.userData.h = v === undefined ? 0.01 : v === null ? 0.3 : Math.max(0.01, Math.min(1, v / (bars!.warn * 1.1)) * 0.3);
        mesh.material.color.set(v === null || (v ?? 0) > bars!.warn ? RED : ORANGE);
      });
    }
  };
  update(first);

  // intro: open on the bookmarked face, if any
  const startAt = page ? faces.findIndex((f) => slug(f.key) === page) : -1;
  go(Math.max(0, startAt));
  intro = false;

  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.1), time = clock.elapsedTime;
    tw.step(performance.now());
    tilt.x += (tilt.tx - tilt.x) * 0.06;
    tilt.y += (tilt.ty - tilt.y) * 0.06;
    const k = reduced ? 0 : 1;
    prism.rotation.y = angle + tilt.x * 0.16 * k;
    prism.rotation.x = tilt.y * 0.09 * k;
    camera.position.set(tilt.x * 0.55 * k, 0.25 - tilt.y * 0.3 * k, camZ);
    camera.lookAt(0, -0.03, 0);
    floor.material.uniforms.uTime.value = time;
    motes.rotation.y += dt * 0.01;
    faces.forEach((f, i) => {
      const a = (i / N) * Math.PI * 2 + prism.rotation.y;
      const front = Math.cos(a);
      const dim = THREE.MathUtils.clamp(1 - (front - 0.55) / 0.45, 0, 1);
      // CSS 3D: only faces turned towards the camera keep their DOM panels. Every shown panel is a GPU layer,
      // and with all faces up Chrome on a 2x Mac runs out of tile memory (orange and dark blocks).
      const shown = surfaces.mode !== "css3d" || front > 0.9;
      for (const x of f.items) {
        x.it.mesh.visible = shown;
        // depth: closed faces lie flat, the open face stands out, tiles arrive in turn
        const e = ease(THREE.MathUtils.clamp(f.open * 1.6 - x.k * 0.045, 0, 1));
        x.lift += ((x.hover ? 0.12 : 0) - x.lift) * 0.2;
        x.g.position.z = lerp(-0.1, x.z + (x.down ? 0.1 : 0), e) + x.lift;
        x.g.rotation.x = (1 - e) * 0.5 * k;
        x.it.u.uOpacity.value = 0.35 + 0.65 * e;
        x.it.u.uDim.value = dim;
        x.it.interactive = front > 0.95 && e > 0.9;
        if (x.glow) x.glow.material.opacity = x.down ? 0.35 + 0.25 * Math.sin(time * 5) : 0;
      }
    });
    if (bars) for (const b of bars.group.children) {
      const h = lerp(b.scale.y, (b.userData.h || 0.01) * bars.scale, 0.1);
      b.scale.y = h;
      b.position.y = bars.by + h / 2;
    }
    // outage timers in the summary tick every second
    if (Math.floor(time) !== Math.floor(time - dt) && model.services.some((x) => x.s === 0)) updaters[ovPiece](model);
    surfaces.sync(time, size);
    renderer.render(scene, camera);
  });

  return {
    mode: surfaces.mode,
    update,
    dispose() {
      bar.remove();
      env.dispose();
    },
  };
}

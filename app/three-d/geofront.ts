// 3D mode · GEOFRONT: the config as a landscape. The layout is computed from services.yaml: hosts are placed by
// their `via` tree and drawn by `kind` (router/ap = mast, server = tower, sbc = small tower, nas = reservoir,
// switch = hub, vpn = portal, anything else = block); each group is a district of buildings whose height is the
// service's median response time. Labels are small tags in the scene; tapping anything opens one detail card.
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { groupState, hostTree, type HostNode, type SceneModel, type SceneService } from "~/lib/scene-model";
import { dust, ease, slug, GREY, MINT, ORANGE, RED, reducedMotion, setup, stColor, tweener, WATER, type SceneHandle, type SceneOptions } from "./env";
import type { Surface } from "./surfaces";
import { callout, monitored, nameTag, type Pick, type Piece } from "./ui";

const inc = (src: string) => src.replace(/#include <(\w+)>/g, "\n#include <$1>\n");
const MASTS = ["router", "ap", "firewall", "gateway", "modem"];
const STORAGE = ["nas", "storage"];
const TOWERS = ["server", "vm", "nuc"];

// ---------- terrain field ----------
const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const vnoise = (x: number, y: number) => {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
const fbm = (x: number, y: number) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < 5; i++) { s += a * vnoise(x * f, y * f); f *= 2.03; a *= 0.5; } return s; };

/** building height for a response time: log scale, 10 ms low, 1 s and over tallest */
const heightOf = (ms: number | null) => 1.4 + 4.2 * Math.min(1, Math.log10(Math.max(ms ?? 10, 5)) / 3);
const median10 = (xs: (number | null)[]) => {
  const ok = xs.filter((v): v is number => v != null).slice(-10).sort((a, b) => a - b);
  return ok.length ? ok[ok.length >> 1] : null;
};

type Node = HostNode & { pos: THREE.Vector2; a: number };
type BasicMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
interface HostVis { g: THREE.Group; edges: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>[]; beam: BasicMesh; top: number; base: number; rings?: BasicMesh[]; ripple?: BasicMesh; spin?: THREE.Mesh; heat?: BasicMesh; gauges?: { key: "cpu" | "mem"; r: THREE.Mesh; rad: number; v?: number; target?: number }[] }
interface Building { lead?: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>; crown: THREE.Group; cap: THREE.Mesh; capEdges: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>; beacon: BasicMesh; phase: number; key: string; group: string; lane: number; label: Piece; labelIt?: Surface; m: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; edges: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>; beam: BasicMesh; by: number; h: number }
interface Tag { t: Piece; at: THREE.Vector3; it?: Surface; pick?: Pick; group?: string; lead?: THREE.Line }
interface Stream { curve: THREE.CatmullRomCurve3; dots: THREE.Mesh[]; speed: number }

export function start(opts: SceneOptions, first: SceneModel): SceneHandle<SceneModel> {
  const { host, overlay, hint, force, page, onPage } = opts;
  const env = setup(host, { fov: 45, force, bg: 0x140605, fog: new THREE.FogExp2(0x140605, 0.016) });
  const { renderer, scene, camera, surfaces, size, signal } = env;
  const reduced = reducedMotion();
  let model = first;
  const isPhone = size.w < 700;
  hint.innerHTML = isPhone
    ? "<b>Drag</b> to orbit, <b>tap</b> anything for detail."
    : "<b>Drag</b> to orbit, <b>scroll</b> to zoom, <b>tap</b> a building, machine or tag for detail. Height = response time · lit = up · red beam = down · outline = no monitor.";

  // ---------- layout from config ----------
  const roots = hostTree(first.hosts).roots as unknown as Node[];
  const spots: { x: number; z: number; r: number; basin?: boolean }[] = [];
  const dir = (a: number) => new THREE.Vector2(Math.cos(a), Math.sin(a));
  const placeKids = (n: Node, out: number, dist: number, spreadStep: number) => {
    (n.kids as Node[]).forEach((k, j) => {
      const spread = (j - (n.kids.length - 1) / 2) * spreadStep;
      k.a = out + spread;
      k.pos = n.pos.clone().add(dir(k.a).multiplyScalar(dist));
      placeKids(k, k.a, Math.max(3.5, dist * 0.6), 0.6);
    });
  };
  roots.forEach((n, i) => {
    const a = -Math.PI / 2 + (Math.PI * 2 * i) / roots.length;
    n.pos = roots.length === 1 ? new THREE.Vector2(0, -8) : dir(a).multiplyScalar(8);
    n.a = a;
    // one root: its machines spread towards the middle
    if (roots.length === 1) placeKids(n, a + Math.PI, 9, 0.75);
    else placeKids(n, a, 6.5, 0.6);
  });
  const allNodes: Node[] = [];
  const walk = (n: Node) => { allNodes.push(n); (n.kids as Node[]).forEach(walk); };
  roots.forEach(walk);
  for (const n of allNodes) {
    const basin = STORAGE.includes(n.h.kind);
    spots.push({ x: n.pos.x, z: n.pos.y, r: basin ? 4.5 : 2.6, basin });
  }
  const G = first.groups.length;
  const districts = first.groups.map((g, i) => {
    const a = Math.PI / 2 + (i - (G - 1) / 2) * Math.min(0.75, (Math.PI * 1.5) / Math.max(1, G));
    const p = dir(a).multiplyScalar(17);
    spots.push({ x: p.x, z: p.y, r: 3.6 });
    return { g, p, a };
  });

  const rawHeight = (x: number, z: number) => (fbm(x * 0.05 + 3, z * 0.05 + 7) - 0.5) * 7 + Math.max(0, Math.hypot(x, z) - 26) * 0.7;
  const heightAt = (x: number, z: number) => {
    let h = rawHeight(x, z);
    for (const s of spots) {
      const d = Math.hypot(x - s.x, z - s.z);
      const k = THREE.MathUtils.smoothstep(s.r + 2.5 - d, 0, 2.5);
      h += (rawHeight(s.x, s.z) * 0.4 - h) * k;
      if (s.basin) h -= Math.max(0, 1 - d / s.r) ** 1.5 * 2.6;
    }
    return h;
  };
  const groundY = (p: THREE.Vector2) => heightAt(p.x, p.y);

  // ---------- sky and terrain ----------
  const sky = new THREE.Mesh(new THREE.SphereGeometry(180, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform float uTime; varying vec3 vP; float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){ vec3 d=normalize(vP); float t=smoothstep(-0.05,0.5,d.y); vec3 c=mix(vec3(0.078,0.024,0.02),vec3(0.02,0.008,0.03),t);
        vec2 sp=floor(d.xz/(d.y+0.3)*220.0); c+=step(0.997,h(sp))*smoothstep(0.1,0.5,d.y)*vec3(1.0,0.9,0.8)*(0.6+0.4*sin(uTime*2.0+h(sp)*20.0));
        gl_FragColor=vec4(c,1.0); }`,
  }));
  scene.add(sky);
  const seg = isPhone ? 140 : 200;
  const tg = new THREE.PlaneGeometry(110, 110, seg, seg);
  tg.rotateX(-Math.PI / 2);
  const pa = tg.attributes.position;
  for (let i = 0; i < pa.count; i++) pa.setY(i, heightAt(pa.getX(i), pa.getZ(i)));
  tg.computeVertexNormals();
  const terrainMat = new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uAlert: { value: 0 } }]),
    vertexShader: inc(`varying vec3 vW; varying vec3 vN; #include <fog_pars_vertex>
      void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vN=normal; vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition; #include <fog_vertex> }`),
    fragmentShader: inc(`uniform float uTime,uAlert; varying vec3 vW; varying vec3 vN; #include <fog_pars_fragment>
      void main(){
        float light=0.35+0.65*max(dot(normalize(vN),normalize(vec3(0.4,0.8,0.3))),0.0);
        vec3 c=vec3(0.035,0.02,0.022)*light;
        float h=vW.y*2.0; float fw=max(fwidth(h),1e-3); float line=(1.0-min(abs(fract(h)-0.5)/fw,1.0))*smoothstep(0.0005,0.01,fwidth(h));
        float h2=vW.y*0.5; float fw2=max(fwidth(h2),1e-3); float major=(1.0-min(abs(fract(h2)-0.5)/fw2,1.0))*smoothstep(0.0002,0.004,fwidth(h2));
        vec3 lc=mix(vec3(0.94,0.53,0.14),vec3(0.89,0.11,0.09),uAlert);
        float d=length(vW.xz); float ring=smoothstep(0.6,0.0,abs(d-mod(uTime*6.0,40.0)))*0.8;
        c+=lc*(line*0.22+major*0.35)+lc*ring*line*2.0;
        gl_FragColor=vec4(c,1.0);
        #include <fog_fragment>
      }`),
  });
  scene.add(new THREE.Mesh(tg, terrainMat));
  scene.add(new THREE.HemisphereLight(0xffc9a0, 0x1a0806, 0.7));
  const sun = new THREE.DirectionalLight(0xffb070, 0.8);
  sun.position.set(10, 20, 8);
  scene.add(sun);

  // ---------- network root: a halo in the sky ----------
  const halo = new THREE.Group();
  const haloRing = new THREE.Mesh(new THREE.TorusGeometry(12, 0.06, 8, 160), new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true, opacity: 0.6, fog: false }));
  haloRing.rotation.x = Math.PI / 2;
  halo.add(haloRing);
  halo.position.set(0, 24, -4);
  scene.add(halo);

  // ---------- streams ----------
  const streams: Stream[] = [];
  const stream = (pts: THREE.Vector3[], color = ORANGE, count = 5, speed = 0.12) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 80, 0.035, 5), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.4 })));
    const dots = Array.from({ length: count }, (_, i) => {
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffd8b0 }));
      d.userData.o = i / count;
      scene.add(d);
      return d;
    });
    streams.push({ curve, dots, speed });
  };
  const road = (a: THREE.Vector2, b: THREE.Vector2, n = 10) => Array.from({ length: n + 1 }, (_, i) => {
    const p = a.clone().lerp(b, i / n);
    return new THREE.Vector3(p.x, heightAt(p.x, p.y) + 0.3, p.y);
  });

  // ---------- structures by kind ----------
  const picks: THREE.Object3D[] = [];
  const tags: Tag[] = [];
  const hostVis = new Map<string, HostVis>();
  const edgeOf = (geo: THREE.BufferGeometry, y = 0) => {
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: ORANGE }));
    e.position.y = y;
    return e;
  };
  const solid = (geo: THREE.BufferGeometry, y: number) => {
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x120809, roughness: 0.7, metalness: 0.3 }));
    m.position.y = y;
    return m;
  };
  const build = (n: Node) => {
    const h = n.h, g = new THREE.Group(), base = groundY(n.pos);
    g.position.set(n.pos.x, base, n.pos.y);
    const vis: Partial<HostVis> = { edges: [] };
    let top = 2;
    let pick: THREE.Mesh;
    const addEdge = (geo: THREE.BufferGeometry, y: number) => { const e = edgeOf(geo, y); g.add(e); vis.edges!.push(e); };
    const k = h.kind;
    if (MASTS.includes(k)) {
      const H = k === "ap" ? 5 : 7;
      const lat = new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.CylinderGeometry(0.15, 0.7, H, 4, 7)), new THREE.LineBasicMaterial({ color: ORANGE }));
      lat.position.y = H / 2;
      g.add(lat);
      vis.edges!.push(lat);
      pick = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.8, H, 6), new THREE.MeshBasicMaterial({ visible: false }));
      pick.position.y = H / 2;
      g.add(pick);
      vis.rings = Array.from({ length: 3 }, (_, i) => {
        const r = new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 6, 48), new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true }));
        r.rotation.x = Math.PI / 2;
        r.position.y = H;
        r.userData.o = i / 3;
        g.add(r);
        return r;
      });
      top = H + 0.5;
    } else if (STORAGE.includes(k)) {
      const water = new THREE.Mesh(new THREE.CircleGeometry(4.2, 48), new THREE.MeshBasicMaterial({ color: 0x0d3a4c, transparent: true, opacity: 0.85 }));
      water.rotation.x = -Math.PI / 2;
      water.position.y = 0.4;
      g.add(water);
      const ripple = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48), new THREE.MeshBasicMaterial({ color: 0xbfeaff, transparent: true, opacity: 0.5 }));
      ripple.rotation.x = -Math.PI / 2;
      ripple.position.y = 0.42;
      g.add(ripple);
      vis.ripple = ripple;
      const geo = new THREE.BoxGeometry(1.6, 1.1, 1.1);
      pick = solid(geo, 1.0);
      g.add(pick);
      addEdge(geo, 1.0);
      const pf = new THREE.CylinderGeometry(1.3, 1.5, 0.4, 6);
      g.add(solid(pf, 0.35));
      addEdge(pf, 0.35);
      top = 2.2;
    } else if (k === "switch") {
      const pf = new THREE.CylinderGeometry(1.6, 1.8, 0.5, 6);
      pick = solid(pf, 0.3);
      g.add(pick);
      addEdge(pf, 0.3);
      for (let i = 0; i < 8; i++) {
        const l = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), new THREE.MeshBasicMaterial({ color: MINT }));
        const a = (i / 8) * Math.PI * 2;
        l.position.set(Math.cos(a) * 1.4, 0.6, Math.sin(a) * 1.4);
        g.add(l);
      }
      top = 1.6;
    } else if (k === "vpn") {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.12, 10, 48), new THREE.MeshBasicMaterial({ color: ORANGE }));
      ring.position.y = 2.6;
      g.add(ring);
      vis.spin = ring;
      pick = new THREE.Mesh(new THREE.CircleGeometry(1.3, 32), new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true, opacity: 0.12, side: THREE.DoubleSide }));
      pick.position.y = 2.6;
      g.add(pick);
      top = 4.4;
    } else {
      const sbc = k === "sbc";
      const H = sbc ? 2.6 : TOWERS.includes(k) ? 6 : 2;
      const w = sbc ? 1.2 : 2.2, d = sbc ? 1.2 : 1.9;
      const geo = new THREE.BoxGeometry(w, H, d);
      pick = solid(geo, H / 2);
      g.add(pick);
      addEdge(geo, H / 2);
      for (let i = 1; i < H; i += 0.8) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, 0.04, d + 0.02), new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true, opacity: 0.5 }));
        b.position.y = i;
        g.add(b);
      }
      top = H + 0.6;
    }
    if (h.glances) {
      // CPU and memory as rings around the machine, heat column above
      vis.gauges = (["cpu", "mem"] as const).map((key, i) => {
        const r = new THREE.Mesh(new THREE.TorusGeometry(2 + i * 0.35, 0.05, 6, 64, 0.1), new THREE.MeshBasicMaterial({ color: i ? 0xffb066 : ORANGE }));
        r.rotation.x = -Math.PI / 2;
        r.position.y = 0.4 + i * 0.25;
        g.add(r);
        return { key, r, rad: 2 + i * 0.35 };
      });
      const heat = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.3, 5, 24, 1, true), new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
      heat.position.y = top + 2.2;
      g.add(heat);
      vis.heat = heat;
    }
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 40, 12, 1, true), new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    beam.position.y = top + 20;
    beam.visible = false;
    g.add(beam);
    scene.add(g);
    pick.userData.pick = { kind: "host", key: h.name } satisfies Pick;
    picks.push(pick);
    hostVis.set(h.name, { ...(vis as HostVis), g, beam, top, base });
    const t = nameTag(h.name, (m) => {
      const y = m.hosts.find((v) => v.name === h.name);
      if (!y) return ["none", ""];
      return [y.s, y.s === 0 ? "LOST" : y.glances && y.cpu != null ? `${Math.round(y.cpu * 100)}% CPU` : y.ms != null ? Math.round(y.ms) + " ms" : (y.kind || "host").toUpperCase()];
    }, 260);
    tags.push({ t, at: new THREE.Vector3(n.pos.x, base + top + 0.6, n.pos.y), pick: { kind: "host", key: h.name } });
  };
  allNodes.forEach(build);

  // links: via tree, extra vias, roots up to the sky
  for (const n of allNodes) {
    for (const k of n.kids as Node[]) stream(road(n.pos, k.pos, 8), ORANGE, 4, 0.1);
    for (const e of n.extra as Node[]) stream(road(n.pos, e.pos, 8), WATER, 3, 0.08);
  }
  for (const n of roots) {
    const v = hostVis.get(n.h.name)!;
    const end = new THREE.Vector3(n.pos.x, v.base + v.top - 0.4, n.pos.y);
    stream([halo.position.clone().add(new THREE.Vector3(n.pos.x * 0.6, 0, n.pos.y * 0.3)), new THREE.Vector3(n.pos.x * 0.8, 14, n.pos.y * 0.8 + 1), end], ORANGE, 4, 0.12);
  }
  const hub = allNodes.find((n) => n.h.glances) ?? allNodes.find((n) => TOWERS.includes(n.h.kind)) ?? roots[0];

  // ---------- districts ----------
  // Tokyo-3 style towers: octagonal shafts with strip windows, a hazard-striped foot and a glowing crown line
  const bMat = (seed: number) => new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uCol: { value: new THREE.Color(ORANGE) }, uLit: { value: 1 }, uFlicker: { value: 0 }, uSeed: { value: seed }, uH: { value: 1 } }]),
    vertexShader: inc(`varying vec3 vP; varying vec3 vN; #include <fog_pars_vertex>
      void main(){ vP=position; vN=normal; vec4 mvPosition=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mvPosition; #include <fog_vertex> }`),
    fragmentShader: inc(`uniform float uTime,uLit,uFlicker,uSeed,uH; uniform vec3 uCol; varying vec3 vP; varying vec3 vN; #include <fog_pars_fragment>
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+uSeed)*43758.5453);}
      void main(){
        float y=(vP.y+0.5)*uH;
        float shade=0.6+0.4*abs(dot(normalize(vN),normalize(vec3(0.6,0.3,0.7))));
        vec3 c=vec3(0.055,0.03,0.03)*shade;
        if(abs(vN.y)>0.5){ c+=uCol*0.12*uLit; }
        else {
          float u=(atan(vP.z,vP.x)/6.2832+0.5)*32.0;
          float row=y*3.4; vec2 id=vec2(floor(u/2.0),floor(row));
          float strip=step(0.38,fract(row))*step(fract(row),0.78);
          float mull=step(0.1,fract(u));
          float on=step(0.28,h(id));
          float fl=mix(1.0,step(0.5,h(id+floor(uTime*8.0))),uFlicker);
          c+=uCol*strip*mull*on*uLit*fl*1.15;
          // hazard stripes round the foot
          float foot=1.0-step(0.22,y);
          float st=step(0.5,fract(u*0.25+y*5.0));
          c=mix(c,mix(vec3(0.02),vec3(0.94,0.53,0.14)*0.85,st)*shade,foot);
          // glowing line under the crown
          c+=uCol*smoothstep(uH-0.09,uH-0.02,y)*(1.0-smoothstep(uH-0.02,uH,y))*1.6*max(uLit,0.35);
        }
        gl_FragColor=vec4(c,1.0);
        #include <fog_fragment>
      }`),
  });
  const shaftGeo = new THREE.CylinderGeometry(0.5, 0.56, 1, 8, 1);
  shaftGeo.rotateY(Math.PI / 8);
  const crownGeo = new THREE.CylinderGeometry(0.3, 0.42, 0.28, 8, 1);
  crownGeo.rotateY(Math.PI / 8);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0x1a0c0a, roughness: 0.6, metalness: 0.4 });
  const buildings: Building[] = [];
  districts.forEach((d, gi) => {
    const xs = first.services.filter((x) => x.group === d.g);
    const cols = Math.ceil(Math.sqrt(xs.length)), rows = Math.ceil(xs.length / Math.max(1, cols));
    const right = new THREE.Vector2(Math.cos(d.a + Math.PI / 2), Math.sin(d.a + Math.PI / 2)), out = dir(d.a);
    xs.forEach((x: SceneService, i) => {
      const r = Math.floor(i / cols), c = i % cols;
      const p = d.p.clone().add(right.clone().multiplyScalar((c - (cols - 1) / 2) * 1.45)).add(out.clone().multiplyScalar((r - (rows - 1) / 2) * 1.45));
      const geo = shaftGeo;
      const m = new THREE.Mesh(geo, bMat(i + gi * 10));
      const by = heightAt(p.x, p.y);
      m.position.set(p.x, by, p.y);
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: ORANGE, transparent: true, opacity: 0.6 }));
      m.add(edges);
      // crown on top: a stepped cap, an antenna and a status beacon (not scaled with the shaft)
      const crown = new THREE.Group();
      const cap = new THREE.Mesh(crownGeo, crownMat);
      cap.position.y = 0.14;
      const capEdges = new THREE.LineSegments(new THREE.EdgesGeometry(crownGeo), new THREE.LineBasicMaterial({ color: ORANGE, transparent: true, opacity: 0.8 }));
      capEdges.position.y = 0.14;
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.03, 0.8, 5), new THREE.MeshBasicMaterial({ color: 0x6a3a1a }));
      mast.position.y = 0.28 + 0.4;
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshBasicMaterial({ color: MINT }));
      beacon.position.y = 0.28 + 0.82;
      crown.add(cap, capEdges, mast, beacon);
      crown.position.set(p.x, by, p.y);
      scene.add(crown);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 40, 12, 1, true), new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      beam.visible = false;
      scene.add(beam);
      m.userData.pick = { kind: "service", key: x.key } satisfies Pick;
      scene.add(m);
      picks.push(m);
      // a small name label per building, shown on hover and while its district is in focus
      const label = nameTag(x.name, (mm) => {
        const y = mm.services.find((v) => v.key === x.key);
        if (!y) return ["none", ""];
        return [y.s, y.s === 0 ? "LOST" : y.s === 3 ? "STANDBY" : y.ms != null ? Math.round(y.ms) + " ms" : monitored(y.s) ? "" : "—"];
      }, 280);
      buildings.push({ key: x.key, group: d.g, lane: i % 3, label, m, edges, beam, by, h: heightOf(median10(x.hist)), crown, cap, capEdges, beacon, phase: Math.random() * 6 });
    });
    if (hub) stream(road(d.p, hub.pos, 12), ORANGE, 4, 0.12);
    const t = nameTag(d.g.toUpperCase(), (m) => {
      const ys = m.services.filter((v) => v.group === d.g);
      const mon = ys.filter((v) => monitored(v.s));
      return [groupState(m, d.g), mon.length ? `${mon.filter((v) => v.s === 1).length}/${mon.length}` : `${ys.length}`];
    }, 240);
    tags.push({ t, at: new THREE.Vector3(d.p.x, heightAt(d.p.x, d.p.y) + 9, d.p.y), group: d.g });
  });

  // ---------- tags and the callout (HTML in the scene) ----------
  const co = callout(440);
  const coIt = surfaces.add(co.el, 4.4, { minScale: 2, transparent: true });
  coIt.mesh.visible = false;
  // the card is read in front of everything: no depth test, drawn last
  coIt.mesh.renderOrder = 10;
  (coIt.mesh.material as THREE.Material).depthTest = false;
  scene.add(coIt.mesh);
  const coLead = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: ORANGE }));
  coLead.visible = false;
  scene.add(coLead);

  const tw = tweener(reduced);
  const home = { pos: new THREE.Vector3(isPhone ? 14 : 18, isPhone ? 32 : 20, isPhone ? 44 : 32), target: new THREE.Vector3(0, 2, 2) };
  camera.position.copy(home.pos);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(home.target);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.minDistance = 4;
  controls.maxDistance = 60;
  controls.maxPolarAngle = 1.38;
  controls.minPolarAngle = 0.2;
  controls.enablePan = false;
  controls.autoRotate = !reduced;
  controls.autoRotateSpeed = 0.3;
  let idleAt = performance.now(), busy = false;
  controls.addEventListener("start", () => { controls.autoRotate = false; idleAt = Infinity; });
  controls.addEventListener("end", () => (idleAt = performance.now()));
  const fly = (pos: THREE.Vector3, target: THREE.Vector3) => {
    const p0 = camera.position.clone(), t0 = controls.target.clone();
    controls.enabled = false;
    controls.autoRotate = false;
    idleAt = Infinity;
    busy = true;
    tw.add(1400, (t) => {
      const e = ease(t);
      camera.position.lerpVectors(p0, pos, e);
      camera.position.y += Math.sin(Math.PI * t) * 1.5;
      controls.target.lerpVectors(t0, target, e);
    }, () => { controls.enabled = true; busy = false; });
  };

  // tour bar: built from config
  const bar = document.createElement("nav");
  bar.className = "three-ui three-tabs";
  bar.setAttribute("aria-label", "Places");
  overlay.appendChild(bar);
  let quiet = true;
  const setActive = (n: string) => {
    bar.querySelectorAll<HTMLButtonElement>("button").forEach((b) => b.setAttribute("aria-current", String(b.dataset.n === n)));
    // places go in the URL so they can be bookmarked; a service's card is a passing look, so it keeps the place
    if (!quiet && n) onPage?.(n === "OVERVIEW" ? null : slug(n.slice(2)));
  };

  const anchorOf = (p: Pick) => {
    if (p.kind === "host") {
      const v = hostVis.get(p.key)!;
      return new THREE.Vector3(v.g.position.x, v.base + v.top, v.g.position.z);
    }
    const b = buildings.find((v) => v.key === p.key)!;
    return new THREE.Vector3(b.m.position.x, b.by + b.m.scale.y + 1.1, b.m.position.z);
  };
  let focusGroup: string | null = null;
  let hoverKey: string | null = null;
  const closeCallout = () => { coIt.mesh.visible = false; coLead.visible = false; co.show(null); };
  const openCallout = (p: Pick) => {
    co.show(p);
    co.update(model);
    surfaces.repaint();
    const a = anchorOf(p);
    const side = camera.position.clone().sub(a).setY(0).normalize();
    const pos = a.clone().add(new THREE.Vector3(0, 0.8 + coIt.worldH / 2, 0)).add(side.clone().multiplyScalar(0.6));
    coIt.mesh.position.copy(pos);
    coIt.mesh.visible = true;
    coLead.visible = true;
    coLead.geometry.setFromPoints([a, pos.clone().add(new THREE.Vector3(0, -coIt.worldH / 2, 0))]);
    // frame the card and what it points at inside the free area between the header and the tab bar
    const vfov = THREE.MathUtils.degToRad(camera.fov);
    const top = (host.parentElement?.querySelector(".three-top") as HTMLElement | null)?.getBoundingClientRect().bottom ?? 90;
    const bottom = size.h - ((bar.getBoundingClientRect().top || size.h - 120) - 8);
    const freeH = Math.max(0.35, (size.h - top - bottom) / size.h);
    const boxH = coIt.worldH + 1.2, boxW = coIt.worldW + 0.6;
    const dist = Math.max(boxH / 2 / Math.tan(vfov / 2) / freeH, boxW / 2 / Math.tan(vfov / 2) / camera.aspect / 0.92) * 1.6;
    const centre = pos.clone().add(new THREE.Vector3(0, -0.6, 0));
    // the free area's middle sits (top - bottom) / 2 px below the screen's middle: aim that far above the card
    const worldPerPx = (2 * dist * Math.tan(vfov / 2)) / size.h;
    const aim = centre.clone().add(new THREE.Vector3(0, ((top - bottom) / 2) * worldPerPx, 0));
    const camTo = centre.clone().add(side.multiplyScalar(dist * 0.96)).add(new THREE.Vector3(0, dist * 0.28, 0));
    fly(camTo.add(new THREE.Vector3(0, aim.y - centre.y, 0)), aim);
    setActive(p.kind === "host" ? `h:${p.key}` : "");
  };
  const goHome = () => { focusGroup = null; closeCallout(); fly(home.pos, home.target); idleAt = performance.now() + 1500; setActive("OVERVIEW"); };
  const focusDistrict = (g: string) => {
    closeCallout();
    focusGroup = g;
    const d = districts.find((v) => v.g === g)!;
    const c = new THREE.Vector3(d.p.x, heightAt(d.p.x, d.p.y) + 1.5, d.p.y);
    const out = new THREE.Vector3(Math.cos(d.a), 0, Math.sin(d.a));
    const span = Math.ceil(Math.sqrt(first.services.filter((x) => x.group === g).length)) * 1.45;
    fly(c.clone().add(out.multiplyScalar((isPhone ? 14 : 10) + span * 1.3)).add(new THREE.Vector3(0, (isPhone ? 8 : 5) + span * 0.5, 0)), c.clone().add(new THREE.Vector3(0, 2.5, 0)));
    setActive(`g:${g}`);
  };
  const places: [string, string, () => void][] = [
    ["OVERVIEW", "OVERVIEW", goHome],
    ...first.hosts.map((h): [string, string, () => void] => [`h:${h.name}`, h.name, () => openCallout({ kind: "host", key: h.name })]),
    ...first.groups.map((g): [string, string, () => void] => [`g:${g}`, g, () => focusDistrict(g)]),
  ];
  places.forEach(([id, label]) => {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.n = id;
    b.textContent = label.toUpperCase();
    bar.appendChild(b);
  });
  bar.onclick = (e) => {
    const b = (e.target as HTMLElement).closest("button");
    if (b) places.find((p) => p[0] === b.dataset.n)?.[2]();
  };
  setActive("OVERVIEW");
  quiet = false;
  addEventListener("keydown", (e) => { if (e.key === "Escape") goHome(); }, { signal });

  for (const t of tags) {
    t.it = surfaces.add(t.t.el, 3.4, { minScale: 2, transparent: true });
    t.it.mesh.position.copy(t.at);
    scene.add(t.it.mesh);
    // the lead hangs from the tag; a district's tag moves with its towers (see the frame loop), so it is scaled there
    const lead = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -0.3, 0), new THREE.Vector3(0, t.group ? -1 : -0.7, 0)]),
      new THREE.LineBasicMaterial({ color: ORANGE, transparent: true, opacity: 0.6 }),
    );
    lead.position.copy(t.at);
    if (t.group) lead.scale.y = 2.2;
    t.lead = lead;
    scene.add(lead);
    const act = () => (t.pick ? openCallout(t.pick) : focusDistrict(t.group!));
    t.t.el.addEventListener("click", act, { signal });
    t.t.el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); act(); } }, { signal });
    t.t.el.addEventListener("pointerdown", (e) => e.stopPropagation(), { signal });
  }
  co.el.addEventListener("pointerdown", (e) => e.stopPropagation(), { signal });
  for (const b of buildings) {
    b.labelIt = surfaces.add(b.label.el, 2.1, { minScale: 2, transparent: true, interactive: false });
    b.labelIt.mesh.visible = false;
    // labels read on top of the buildings around them
    b.labelIt.mesh.renderOrder = 5;
    (b.labelIt.mesh.material as THREE.Material).depthTest = false;
    scene.add(b.labelIt.mesh);
    // a thin lead from the label down to its tower, so it is clear which name is which building
    b.lead = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, -1, 0)]), new THREE.LineBasicMaterial({ color: ORANGE, transparent: true, opacity: 0.7 }));
    b.lead.visible = false;
    scene.add(b.lead);
  }

  // hover: name the building or machine under the pointer
  const hoverNdc = new THREE.Vector2();
  let hoverDirty = false;
  renderer.domElement.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    const r = renderer.domElement.getBoundingClientRect();
    hoverNdc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    hoverDirty = true;
  }, { signal });
  renderer.domElement.addEventListener("pointerleave", () => { hoverKey = null; hoverAt = null; renderer.domElement.style.cursor = ""; }, { signal });

  // hover marker: a pulsing ring on the ground and a faint light column around whatever is under the pointer,
  // so buildings and machines read as clickable
  const hoverFx = new THREE.Group();
  const hoverRing = new THREE.Mesh(new THREE.RingGeometry(0.88, 1, 6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }));
  const hoverRing2 = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }));
  const hoverCol = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 6, 1, true).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true, opacity: 0.08, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  hoverFx.add(hoverRing, hoverRing2, hoverCol);
  hoverFx.visible = false;
  scene.add(hoverFx);
  let hoverAt: { x: number; y: number; z: number; r: number; h: number } | null = null;
  const hoverBox = new THREE.Box3(), hoverSize = new THREE.Vector3();
  signal.addEventListener("abort", () => hoverFx.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } }));

  // taps on the scene
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hoverRay = new THREE.Raycaster();
  let down: [number, number] | null = null;
  renderer.domElement.addEventListener("pointerdown", (e) => (down = [e.clientX, e.clientY]), { signal, capture: true });
  addEventListener("pointerup", (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) { down = null; return; }
    down = null;
    const under = document.elementFromPoint(e.clientX, e.clientY);
    if (under && (co.el.contains(under) || tags.some((t) => t.t.el.contains(under)))) return;
    if (under && under !== renderer.domElement && !host.contains(under)) return;
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(picks, false)[0];
    if (hit) openCallout(hit.object.userData.pick as Pick);
    else if (coIt.mesh.visible) closeCallout();
  }, { signal });

  const motes = dust(900, 60, 14);
  scene.add(motes);

  // ---------- status -> world ----------
  let alert = 0;
  const update = (m: SceneModel) => {
    model = m;
    tags.forEach((t) => t.t.update(m));
    buildings.forEach((b) => b.label.update(m));
    co.update(m);
    for (const b of buildings) {
      const y = m.services.find((v) => v.key === b.key);
      if (!y) continue;
      const mon = monitored(y.s);
      const med = median10(y.hist);
      if (!mon) b.h = 1.2;
      else if (med != null) b.h = heightOf(med);
      b.m.material.uniforms.uCol.value.set(y.s === 3 ? GREY : ORANGE);
      b.m.material.uniforms.uLit.value = y.s === 0 || !mon ? 0 : y.s === 3 ? 0.35 : 1;
      b.m.material.uniforms.uFlicker.value = y.s === 2 ? 1 : 0;
      b.m.material.visible = mon;
      b.cap.visible = mon;
      b.capEdges.material.color.set(y.s === 0 ? RED : !mon ? GREY : ORANGE);
      b.beacon.material.color.set(stColor(y.s));
      b.beacon.userData.s = y.s;
      b.edges.material.color.set(y.s === 0 ? RED : !mon ? GREY : ORANGE);
      b.edges.material.opacity = mon ? 0.6 : 0.9;
      b.beam.visible = y.s === 0;
    }
    for (const h of m.hosts) {
      const v = hostVis.get(h.name);
      if (!v) continue;
      v.edges.forEach((e) => e.material.color.set(h.s === 0 ? RED : h.s === "none" || h.s === 3 ? GREY : ORANGE));
      v.beam.visible = h.s === 0;
      if (v.gauges) for (const gg of v.gauges) gg.target = h[gg.key] ?? 0;
      if (v.heat) {
        const cpu = h.cpu ?? 0;
        v.heat.material.opacity = 0.04 + cpu * 0.22;
        v.heat.scale.set(1 + cpu * 0.6, 0.6 + cpu * 1.2, 1 + cpu * 0.6);
      }
    }
    const rx = m.hosts.find((h) => h.glances && h.rx != null)?.rx ?? 2e6;
    for (const st of streams) st.speed = 0.06 + Math.min(1.5, rx / 5e6) * 0.12;
    alert = m.services.some((x) => x.s === 0) || m.hosts.some((h) => h.s === 0) ? 1 : 0;
  };
  update(first);
  // open on the bookmarked place (a group's district or a host), if any; groups win a name clash
  const startGroup = page ? first.groups.find((g) => slug(g) === page) : undefined;
  const startHost = page && !startGroup ? first.hosts.find((h) => slug(h.name) === page) : undefined;
  if (!reduced) camera.position.set(home.pos.x * 0.3, 44, home.pos.z * 1.5);
  quiet = true;
  if (startGroup) focusDistrict(startGroup);
  else if (startHost) openCallout({ kind: "host", key: startHost.name });
  else if (!reduced) {
    fly(home.pos, home.target);
    idleAt = performance.now() + 1500;
  }
  quiet = false;

  const clock = new THREE.Clock();
  let al = 0;
  const face = (o: THREE.Object3D) => { o.rotation.y = Math.atan2(camera.position.x - o.position.x, camera.position.z - o.position.z); };
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.1), time = clock.elapsedTime;
    tw.step(performance.now());
    if (!reduced && !busy && !coIt.mesh.visible && performance.now() - idleAt > 6000) controls.autoRotate = true;
    controls.update();
    al += (alert - al) * 0.03;
    terrainMat.uniforms.uTime.value = time;
    terrainMat.uniforms.uAlert.value = al * 0.3;
    (sky.material as THREE.ShaderMaterial).uniforms.uTime.value = time;
    halo.rotation.y += dt * 0.03;
    for (const b of buildings) {
      b.m.material.uniforms.uTime.value = time;
      const sc = b.m.scale.y + (b.h - b.m.scale.y) * 0.05;
      b.m.scale.set(1, sc, 1);
      b.m.position.y = b.by + sc / 2;
      b.m.material.uniforms.uH.value = sc;
      b.crown.position.y = b.by + sc;
      // beacons blink; a down one flashes fast
      const fast = b.beacon.userData.s === 0;
      b.beacon.visible = Math.sin(time * (fast ? 9 : 2.2) + b.phase) > (fast ? -0.2 : 0.2);
      if (b.beam.visible) {
        b.beam.position.set(b.m.position.x, b.by + sc + 20, b.m.position.z);
        b.beam.material.opacity = 0.2 + 0.25 * Math.abs(Math.sin(time * 3));
      }
    }
    const netMs = model.internet?.ms ?? 40;
    for (const v of hostVis.values()) {
      if (v.rings) v.rings.forEach((r) => {
        r.userData.o = (r.userData.o + dt * (0.25 + 30 / Math.max(30, netMs)) * 0.5) % 1;
        r.scale.setScalar(0.3 + r.userData.o * 6);
        r.material.opacity = (1 - r.userData.o) * 0.7;
      });
      if (v.ripple) {
        const o = (time * 0.4) % 1;
        v.ripple.scale.setScalar(1 + o * 3);
        v.ripple.material.opacity = (1 - o) * 0.5;
      }
      if (v.spin) v.spin.rotation.y += dt * 0.8;
      if (v.heat) v.heat.rotation.y += dt * 0.4;
      if (v.gauges) for (const gg of v.gauges) {
        const nv = (gg.v ?? 0) + ((gg.target ?? 0) - (gg.v ?? 0)) * 0.05;
        if (Math.abs(nv - (gg.v ?? -1)) > 0.003) {
          gg.v = nv;
          gg.r.geometry.dispose();
          gg.r.geometry = new THREE.TorusGeometry(gg.rad, 0.05, 6, 64, Math.max(0.05, nv * Math.PI * 2));
        }
      }
      if (v.beam.visible) v.beam.material.opacity = 0.2 + 0.25 * Math.abs(Math.sin(time * 3));
    }
    for (const st of streams) for (const d of st.dots) {
      d.userData.o = (d.userData.o + dt * st.speed) % 1;
      d.position.copy(st.curve.getPoint(d.userData.o));
    }
    motes.rotation.y += dt * 0.01;
    if (hoverDirty && !busy) {
      hoverDirty = false;
      hoverRay.setFromCamera(hoverNdc, camera);
      const hit = hoverRay.intersectObjects(picks, false)[0];
      const p = hit?.object.userData.pick as Pick | undefined;
      const k = p ? `${p.kind}:${p.key}` : null;
      if (k !== hoverKey) {
        hoverKey = k;
        hoverAt = null;
        if (hit) {
          const b = p!.kind === "service" ? buildings.find((x) => x.key === p!.key) : undefined;
          hoverBox.setFromObject(b ? b.m : hit.object);
          hoverBox.getSize(hoverSize);
          hoverAt = { x: (hoverBox.min.x + hoverBox.max.x) / 2, y: hoverBox.min.y + 0.03, z: (hoverBox.min.z + hoverBox.max.z) / 2, r: Math.max(hoverSize.x, hoverSize.z) / 2 + 0.45, h: hoverSize.y + 1.2 };
        }
      }
      renderer.domElement.style.cursor = p ? "pointer" : "";
    }
    hoverFx.visible = !!hoverAt;
    if (hoverAt) {
      const pulse = reduced ? 0 : Math.sin(time * 6);
      hoverFx.position.set(hoverAt.x, hoverAt.y, hoverAt.z);
      hoverRing.scale.setScalar(hoverAt.r * (1 + pulse * 0.05));
      hoverRing2.scale.setScalar(hoverAt.r * (1.25 + ((time * 0.8) % 1) * 0.35));
      (hoverRing2.material as THREE.MeshBasicMaterial).opacity = 0.5 * (1 - ((time * 0.8) % 1));
      hoverRing.rotation.y = hoverRing2.rotation.y = time * 0.6;
      hoverCol.scale.set(hoverAt.r * 0.92, hoverAt.h, hoverAt.r * 0.92);
    }
    const open = co.cur;
    for (const b of buildings) {
      const lit = hoverKey === `service:${b.key}` || focusGroup === b.group;
      const shown = lit && !(coIt.mesh.visible && open?.kind === "service" && open.key === b.key);
      b.labelIt!.mesh.visible = shown;
      b.lead!.visible = shown;
      if (shown) {
        b.labelIt!.mesh.position.set(b.m.position.x, b.by + b.m.scale.y + 1.5 + b.lane * 0.6, b.m.position.z);
        // keep a hover label readable from far away
        const far = focusGroup === b.group ? 1 : Math.max(1, camera.position.distanceTo(b.labelIt!.mesh.position) / 14);
        b.labelIt!.mesh.scale.setScalar(far);
        b.labelIt!.mesh.position.y += (far - 1) * 0.3;
        b.lead!.position.copy(b.labelIt!.mesh.position);
        b.lead!.scale.y = 0.4 + b.lane * 0.6 + 0.2;
        face(b.labelIt!.mesh);
      }
      b.edges.material.opacity = hoverKey === `service:${b.key}` ? 1 : b.m.material.visible ? 0.6 : 0.9;
    }
    // district tags sit above their tallest tower, and above the detail card while one of its services is open
    for (const t of tags) {
      if (!t.group) continue;
      let top = -Infinity;
      for (const b of buildings) if (b.group === t.group) top = Math.max(top, b.by + b.m.scale.y + 1.1);
      if (top === -Infinity) continue;
      const cardHere = coIt.mesh.visible && open?.kind === "service" && buildings.some((b) => b.key === open.key && b.group === t.group);
      const want = top + (cardHere ? 0.8 + coIt.worldH + 1.4 : 3.6);
      const y = t.it!.mesh.position.y + (want - t.it!.mesh.position.y) * 0.12;
      t.it!.mesh.position.y = y;
      t.lead!.position.y = y;
      t.lead!.scale.y = Math.max(0.5, y - top - 0.3);
    }
    tags.forEach((t) => face(t.it!.mesh));
    if (coIt.mesh.visible) face(coIt.mesh);
    surfaces.sync(time, size);
    renderer.render(scene, camera);
  });

  return {
    mode: surfaces.mode,
    update,
    dispose() {
      controls.dispose();
      bar.remove();
      env.dispose();
    },
  };
}

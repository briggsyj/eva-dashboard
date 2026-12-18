import * as THREE from "three";
import { Surfaces, type SurfaceMode } from "./surfaces";

export const ORANGE = 0xf08724, RED = 0xe31c18, MINT = 0x5ee39b, GREY = 0x7a8794, WATER = 0x4cc3ff;
/** colour for a state: down red, pending orange, up mint, anything else grey */
export const stColor = (s: unknown) => (s === 0 ? RED : s === 2 ? ORANGE : s === 1 ? MINT : GREY);

export const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export interface SceneOptions {
  /** where the canvas goes */
  host: HTMLElement;
  /** where tabs and other overlay controls go */
  overlay: HTMLElement;
  /** a line of how-to text under the scene */
  hint: HTMLElement;
  force?: SurfaceMode | null;
  /** the page to open on: a prism face or a geofront place, as a slug (see `slug`) */
  page?: string | null;
  /** called when the person moves to another page (null = the scene's start page) */
  onPage?: (page: string | null) => void;
}

/** a URL-friendly name for a face, group or host: lower case, runs of other characters become one dash */
export const slug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export interface SceneHandle<M> {
  mode: SurfaceMode;
  update(model: M): void;
  dispose(): void;
}

export interface Env {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  surfaces: Surfaces;
  size: { w: number; h: number };
  /** listeners added with this signal go away on dispose */
  signal: AbortSignal;
  dispose(): void;
}

export function setup(host: HTMLElement, { fov = 40, force, bg = 0x060405, fog }: { fov?: number; force?: SurfaceMode | null; bg?: number; fog?: THREE.Fog | THREE.FogExp2 } = {}): Env {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(bg, 1);
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  if (fog) scene.fog = fog;
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.05, 400);
  const surfaces = new Surfaces({ renderer, camera, host, force });
  const size = { w: 1, h: 1 };
  const ac = new AbortController();
  const resize = () => {
    size.w = host.clientWidth || 1;
    size.h = host.clientHeight || 1;
    renderer.setSize(size.w, size.h, false);
    camera.aspect = size.w / size.h;
    camera.updateProjectionMatrix();
  };
  addEventListener("resize", resize, { signal: ac.signal });
  resize();
  const dispose = () => {
    ac.abort();
    renderer.setAnimationLoop(null);
    surfaces.dispose();
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
      for (const x of mats) x.dispose();
    });
    renderer.dispose();
    renderer.domElement.remove();
  };
  return { renderer, scene, camera, surfaces, size, signal: ac.signal, dispose };
}

/** hexagon grid floor in NERV orange, fading out with distance */
export function hexFloor(size = 60, opts: { scale?: number; fade?: number } = {}) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(ORANGE) }, uScale: { value: opts.scale ?? 1.2 }, uFade: { value: opts.fade ?? 18 }, uAlert: { value: 0 } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `
      uniform float uTime,uScale,uFade,uAlert; uniform vec3 uColor; varying vec3 vW;
      float hexd(vec2 p){ p=abs(p); return max(dot(p,normalize(vec2(1.0,1.732))),p.x); }
      void main(){
        vec2 p=vW.xz/uScale; vec2 r=vec2(1.0,1.732); vec2 h=r*0.5;
        vec2 a=mod(p,r)-h; vec2 b=mod(p-h,r)-h; vec2 g=dot(a,a)<dot(b,b)?a:b;
        float d=hexd(g); float line=smoothstep(0.47,0.5,d);
        float dist=length(vW.xz); float fade=1.0-smoothstep(uFade*0.3,uFade,dist);
        float pulse=0.5+0.5*sin(dist*1.2-uTime*1.6);
        vec3 col=mix(uColor,vec3(0.89,0.11,0.09),uAlert*(0.5+0.5*sin(uTime*5.0)));
        float alpha=line*fade*(0.18+0.22*pulse);
        gl_FragColor=vec4(col,alpha);
      }`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
  m.rotation.x = -Math.PI / 2;
  return m;
}

export function dust(n = 600, spread = 30, height = 12) {
  const g = new THREE.BufferGeometry();
  const p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    p[i * 3] = (Math.random() - 0.5) * spread;
    p[i * 3 + 1] = Math.random() * height;
    p[i * 3 + 2] = (Math.random() - 0.5) * spread;
  }
  g.setAttribute("position", new THREE.BufferAttribute(p, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ color: ORANGE, size: 0.035, transparent: true, opacity: 0.55, depthWrite: false }));
}

/** a glowing line frame with one cut corner */
export function frame(w: number, h: number, opacity = 0.9) {
  const c = 0.06 * Math.min(w, h);
  const pts = [[-w / 2, h / 2], [w / 2 - c, h / 2], [w / 2, h / 2 - c], [w / 2, -h / 2], [-w / 2 + c, -h / 2], [-w / 2, -h / 2 + c], [-w / 2, h / 2]].map(([x, y]) => new THREE.Vector3(x, y, 0.002));
  return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: ORANGE, transparent: true, opacity }));
}

export function tweener(reduced: boolean) {
  type Tw = { t0: number; dur: number; fn: (t: number) => void; done?: () => void };
  const list: Tw[] = [];
  const add = (dur: number, fn: (t: number) => void, done?: () => void) => {
    const tw = { t0: performance.now(), dur: reduced ? Math.min(dur, 120) : dur, fn, done };
    list.push(tw);
    return tw;
  };
  const step = (now: number) => {
    for (let i = list.length - 1; i >= 0; i--) {
      const tw = list[i];
      const t = Math.min(1, (now - tw.t0) / tw.dur);
      tw.fn(t);
      if (t >= 1) {
        list.splice(i, 1);
        tw.done?.();
      }
    }
  };
  return { add, step };
}

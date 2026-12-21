// HTML surfaces in a 3D scene.
// Mode "hic": the WICG HTML-in-Canvas API. Panels are children of the WebGL canvas (<canvas content="drawable">,
// each panel [drawable]); each paint is copied into a texture with texElementSubImage2D, and
// updateElementGeometry keeps clicks, hover, focus and scrolling lined up with where the panel is drawn.
// Mode "css3d": everywhere else. The same DOM panels are placed with CSS 3D transforms over the WebGL scene,
// synced to the same camera.
import * as THREE from "three";

// The API is not in lib.dom yet.
type HicCanvas = HTMLCanvasElement & {
  requestPaint?: () => void;
  updateElementGeometry?: (el: Element, o: { canvasTransform: DOMMatrix }) => void;
  clearElementGeometry?: (el: Element) => void;
  onpaint?: ((e: Event & { changedElements?: Element[] }) => void) | null;
};
type HicGL = WebGL2RenderingContext & {
  texElementSubImage2D: (target: number, level: number, x: number, y: number, el: Element, size: { width: number; height: number }) => void;
};

export type SurfaceMode = "hic" | "css3d";

export function hicSupported(): boolean {
  try {
    const c = document.createElement("canvas") as HicCanvas;
    const gl = c.getContext("webgl2");
    return !!(gl && "texElementSubImage2D" in gl && "requestPaint" in c && "updateElementGeometry" in c);
  } catch {
    return false;
  }
}

const VS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`;
const FS = `
uniform sampler2D map; uniform float uShift; uniform float uDim; uniform float uTime; uniform float uReady; uniform float uOpacity;
varying vec2 vUv;
void main(){
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
  float s = uShift * 0.012;
  float band = step(0.5, fract(uv.y * 3.0 - uTime * 2.0)) * uShift;
  uv.x += band * 0.004 * sin(uTime * 40.0);
  vec4 c = texture2D(map, uv);
  c.r = texture2D(map, uv + vec2(s, 0.0)).r;
  c.b = texture2D(map, uv - vec2(s, 0.0)).b;
  float scan = 0.92 + 0.08 * sin(uv.y * 1400.0);
  c.rgb *= mix(1.0, scan, 0.6 + uShift * 0.4);
  c.rgb *= (1.0 - uDim * 0.7);
  c.rgb += uShift * 0.08 * vec3(0.94, 0.53, 0.14);
  vec4 base = vec4(0.043, 0.024, 0.027, 1.0);
  gl_FragColor = mix(base, c, uReady);
  gl_FragColor.a *= uOpacity;
  #include <colorspace_fragment>
}`;

export interface SurfaceUniforms {
  uShift: { value: number };
  uDim: { value: number };
  uTime: { value: number };
  uReady: { value: number };
  uOpacity: { value: number };
}

export interface Surface {
  el: HTMLElement;
  pxW: number;
  pxH: number;
  worldW: number;
  worldH: number;
  ready: boolean;
  interactive: boolean;
  doubleSided: boolean;
  u: SurfaceUniforms;
  mesh: THREE.Mesh;
  tex?: THREE.DataTexture;
  tw?: number;
  th?: number;
  /** css3d: the positioned wrapper of the panel, and its last stacking rank */
  wrap?: HTMLDivElement;
  rank?: number;
  z?: number;
  geo?: boolean;
}

export interface SurfaceOptions {
  minScale?: number;
  maxDpr?: number;
  transparent?: boolean;
  doubleSided?: boolean;
  interactive?: boolean;
}

const uniforms = (): SurfaceUniforms => ({ uShift: { value: 0 }, uDim: { value: 0 }, uTime: { value: 0 }, uReady: { value: 0 }, uOpacity: { value: 1 } });

export class Surfaces {
  readonly mode: SurfaceMode;
  readonly items: Surface[] = [];
  private renderer: THREE.WebGLRenderer;
  private camera: THREE.PerspectiveCamera;
  readonly canvas: HicCanvas;
  private gl?: HicGL;
  private layer?: HTMLDivElement;

  constructor({ renderer, camera, host, force }: { renderer: THREE.WebGLRenderer; camera: THREE.PerspectiveCamera; host: HTMLElement; force?: SurfaceMode | null }) {
    this.renderer = renderer;
    this.camera = camera;
    this.canvas = renderer.domElement as HicCanvas;
    // HTML-in-Canvas is still an experiment and draws wrongly in some Chrome builds (panels out of step with
    // their textures), so CSS 3D is the default and HTML-in-Canvas is opt-in (?render=hic)
    this.mode = force === "hic" && hicSupported() ? "hic" : "css3d";
    if (this.mode === "hic") {
      this.gl = renderer.getContext() as HicGL;
      this.canvas.setAttribute("content", "drawable");
      this.canvas.onpaint = (e) => {
        const changed = new Set(e.changedElements ?? []);
        for (const it of this.items) if (!it.ready || changed.has(it.el)) this.upload(it);
      };
    } else {
      // CSS 3D without a shared 3D rendering context: every panel gets its own full projective matrix3d
      // (perspective included) in a flat layer, stacked by depth with z-index. With one preserve-3d context
      // Chrome splits and sorts the panels' planes itself and, with panels at several depths, drew
      // stray orange slabs (pieces of other panels) over them.
      this.layer = document.createElement("div");
      Object.assign(this.layer.style, { position: "absolute", inset: "0", overflow: "hidden", pointerEvents: "none" });
      host.appendChild(this.layer);
    }
  }

  /** el: a panel with a px width (and height); worldW: its width in scene units */
  add(el: HTMLElement, worldW: number, opts: SurfaceOptions = {}): Surface {
    el.style.position = "absolute";
    el.style.left = "0";
    el.style.top = "0";
    const pxW = parseFloat(el.style.width);
    if (!el.style.height) {
      const probe = el.cloneNode(true) as HTMLElement;
      Object.assign(probe.style, { visibility: "hidden", position: "absolute", left: "-99999px" });
      document.body.appendChild(probe);
      el.style.height = Math.ceil(probe.getBoundingClientRect().height) + "px";
      probe.remove();
    }
    const pxH = parseFloat(el.style.height);
    const worldH = (worldW * pxH) / pxW;
    const geo = new THREE.PlaneGeometry(worldW, worldH);
    const u = uniforms();
    let mat: THREE.Material;
    const it = { el, pxW, pxH, worldW, worldH, ready: false, interactive: opts.interactive !== false, doubleSided: !!opts.doubleSided, u } as Surface;
    if (this.mode === "hic") {
      const dpr = Math.min(Math.max(window.devicePixelRatio || 1, opts.minScale ?? 1), opts.maxDpr ?? 2);
      it.tw = Math.round(pxW * dpr);
      it.th = Math.round(pxH * dpr);
      const tex = new THREE.DataTexture(new Uint8Array(it.tw * it.th * 4), it.tw, it.th);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
      tex.needsUpdate = true;
      it.tex = tex;
      mat = new THREE.ShaderMaterial({
        vertexShader: VS, fragmentShader: FS, transparent: !!opts.transparent,
        side: opts.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
        uniforms: { map: { value: tex }, ...u },
      });
      el.setAttribute("drawable", "");
      this.canvas.appendChild(el);
      this.renderer.initTexture(tex);
      this.canvas.requestPaint?.();
    } else {
      // invisible stand-in mesh: the DOM panel is drawn by the CSS renderer at its place
      mat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
      u.uReady.value = 1;
      const wrap = document.createElement("div");
      Object.assign(wrap.style, { position: "absolute", left: "0", top: "0", transformOrigin: "0 0", display: "none" });
      wrap.appendChild(el);
      el.style.position = "relative";
      el.style.pointerEvents = "auto";
      it.wrap = wrap;
      this.layer!.appendChild(wrap);
      it.ready = true;
    }
    it.mesh = new THREE.Mesh(geo, mat);
    it.mesh.userData.surface = it;
    this.items.push(it);
    return it;
  }

  /** take a surface out (its DOM panel too) */
  remove(it: Surface) {
    const i = this.items.indexOf(it);
    if (i >= 0) this.items.splice(i, 1);
    it.mesh.removeFromParent();
    it.mesh.geometry.dispose();
    (it.mesh.material as THREE.Material).dispose();
    it.tex?.dispose();
    if (it.wrap) {
      it.wrap.remove();
    } else {
      this.canvas.clearElementGeometry?.(it.el);
      it.el.remove();
    }
  }

  /** ask for a new paint after panels were added */
  repaint() {
    if (this.mode === "hic") this.canvas.requestPaint?.();
  }

  private upload(it: Surface) {
    const gl = this.gl!;
    const t = (this.renderer.properties.get(it.tex!) as { __webglTexture?: WebGLTexture }).__webglTexture;
    if (!t) return;
    try {
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texElementSubImage2D(gl.TEXTURE_2D, 0, 0, 0, it.el, { width: it.tw!, height: it.th! });
      it.ready = true;
      it.u.uReady.value = 1;
    } catch {
      // no snapshot yet: try on the next paint
      this.canvas.requestPaint?.();
    }
    this.renderer.resetState();
  }

  /** once per frame, after the camera and meshes moved */
  sync(time: number, size: { w: number; h: number }) {
    const cam = this.camera;
    cam.updateMatrixWorld();
    const W = size.w, H = size.h;
    if (this.mode === "css3d") {
      // panel px -> world -> clip -> screen px, as one matrix3d per panel
      const vp = new THREE.Matrix4().set(W / 2, 0, 0, W / 2, 0, -H / 2, 0, H / 2, 0, 0, 1, 0, 0, 0, 0, 1);
      const pv = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      const m = new THREE.Matrix4(), local = new THREE.Matrix4(), c = new THREE.Vector4();
      const shown: Surface[] = [];
      for (const it of this.items) {
        const wrap = it.wrap!;
        it.mesh.updateWorldMatrix(true, false);
        const vis = isVisible(it.mesh) && it.u.uOpacity.value > 0.02;
        const back = facingAway(it.mesh, cam);
        // centre in clip space: w is the distance in front of the camera
        c.set(0, 0, 0, 1).applyMatrix4(it.mesh.matrixWorld).applyMatrix4(pv);
        const on = vis && (it.doubleSided || !back) && c.w > cam.near * 4;
        if (!on) {
          if (wrap.style.display !== "none") wrap.style.display = "none";
          continue;
        }
        const k = it.worldW / it.pxW;
        local.set(k, 0, 0, (-it.pxW / 2) * k, 0, -k, 0, (it.pxH / 2) * k, 0, 0, k, 0, 0, 0, 0, 1);
        m.multiplyMatrices(vp, pv).multiply(it.mesh.matrixWorld).multiply(local);
        const e = m.elements;
        wrap.style.transform = `matrix3d(${e.map((v) => +v.toPrecision(9)).join(",")})`;
        if (wrap.style.display === "none") wrap.style.display = "";
        const op = it.u.uOpacity.value * (1 - it.u.uDim.value * 0.55);
        wrap.style.opacity = op.toFixed(3);
        // no CSS filter here: Safari draws filtered elements inside a 3D scene flattened and out of place
        wrap.style.pointerEvents = it.interactive && !back ? "auto" : "none";
        it.z = c.w;
        shown.push(it);
      }
      // nearer panels on top
      shown.sort((a, b) => b.z! - a.z!);
      shown.forEach((it, i) => {
        if (it.rank !== i) {
          it.rank = i;
          it.wrap!.style.zIndex = String(i + 1);
        }
      });
      return;
    }
    // HTML-in-Canvas: element px -> canvas px, so hit-testing matches the drawing
    const vp = new THREE.Matrix4().set(W / 2, 0, 0, W / 2, 0, -H / 2, 0, H / 2, 0, 0, 1, 0, 0, 0, 0, 1);
    const pv = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    for (const it of this.items) {
      it.u.uTime.value = time;
      it.mesh.updateWorldMatrix(true, false);
      const vis = isVisible(it.mesh) && it.u.uOpacity.value > 0.02;
      const live = vis && it.interactive && !facingAway(it.mesh, cam) && inFront(it.mesh, cam);
      if (!live) {
        if (it.geo !== false) {
          this.canvas.clearElementGeometry?.(it.el);
          it.geo = false;
          it.el.inert = true;
        }
        continue;
      }
      if (it.el.inert) it.el.inert = false;
      const local = new THREE.Matrix4().set(
        it.worldW / it.pxW, 0, 0, -it.worldW / 2,
        0, -it.worldH / it.pxH, 0, it.worldH / 2,
        0, 0, 1, 0,
        0, 0, 0, 1);
      const m = new THREE.Matrix4().multiplyMatrices(vp, pv).multiply(it.mesh.matrixWorld).multiply(local);
      try {
        this.canvas.updateElementGeometry?.(it.el, { canvasTransform: DOMMatrix.fromFloat32Array(new Float32Array(m.elements)) });
        it.geo = true;
      } catch {
        /* not drawn yet */
      }
    }
  }

  dispose() {
    for (const it of [...this.items]) this.remove(it);
    if (this.mode === "hic") this.canvas.onpaint = null;
    this.layer?.remove();
  }
}

function isVisible(o: THREE.Object3D) {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false;
  return true;
}
const _n = new THREE.Vector3(), _c = new THREE.Vector3(), _p = new THREE.Vector3();
function facingAway(mesh: THREE.Object3D, cam: THREE.Camera) {
  _n.set(0, 0, 1).transformDirection(mesh.matrixWorld);
  mesh.getWorldPosition(_p);
  cam.getWorldPosition(_c);
  return _n.dot(_c.sub(_p)) < 0;
}
function inFront(mesh: THREE.Object3D, cam: THREE.Camera) {
  mesh.getWorldPosition(_p);
  _p.applyMatrix4(cam.matrixWorldInverse);
  return _p.z < -(cam as THREE.PerspectiveCamera).near;
}

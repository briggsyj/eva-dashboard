// Service terrain for the Prism's STATUS face: the Default page's terrain idea (one hill per monitored service,
// height = recent response time, clustered by group) as a small live WebGL relief with contour lines,
// status markers and a red beam over anything that is down.
import * as THREE from "three";
import type { SceneModel } from "~/lib/scene-model";
import { buildHills, ceilingOf, hillRadius, sampleHills, type Hill, type HillState } from "~/lib/terrain";
import type { MonitorView } from "~/lib/types";
import { MINT, ORANGE, RED, GREY } from "./env";

const TONE: Record<HillState, number> = { up: MINT, slow: 0xffd23f, pending: ORANGE, standby: GREY, down: RED };

const VS = /* glsl */ `
  varying float vH; varying vec2 vUv;
  void main() { vH = position.y; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FS = /* glsl */ `
  uniform float uTop; uniform float uTime; uniform float uOpacity;
  varying float vH; varying vec2 vUv;
  void main() {
    float h = vH / max(uTop, 1e-4);
    // contour lines every tenth of the height scale, brighter higher up
    float c = abs(fract(h * 10.0) - 0.5);
    float line = smoothstep(0.4, 0.5, c) * step(0.004, h);
    // faint ground grid
    vec2 g = abs(fract(vUv * 16.0) - 0.5);
    float grid = 1.0 - smoothstep(0.0, fwidth(vUv.x * 16.0) * 1.5, min(g.x, g.y));
    // a scan line sweeping across
    float scan = smoothstep(0.02, 0.0, abs(fract(uTime * 0.12) - vUv.y)) * 0.6;
    // fade at the edges
    vec2 e = smoothstep(0.0, 0.12, vUv) * smoothstep(0.0, 0.12, 1.0 - vUv);
    float edge = e.x * e.y;
    vec3 col = vec3(0.94, 0.53, 0.14);
    float a = (0.08 + h * 0.25 + line * (0.35 + h * 0.6) + grid * 0.12 + scan) * edge * uOpacity;
    gl_FragColor = vec4(col * (0.6 + h * 0.8 + scan), a);
  }`;

export interface TerrainWidget {
  group: THREE.Group;
  update(m: SceneModel): void;
  tick(time: number): void;
  dispose(): void;
}

/** w x d: footprint in world units; tall: height of the highest hill */
export function serviceTerrain(w: number, d: number, tall: number): TerrainWidget {
  const group = new THREE.Group();
  const tilt = new THREE.Group(); // swings slowly, so the relief reads as 3D
  group.add(tilt);
  const geo = new THREE.PlaneGeometry(w, d, 120, Math.round((120 * d) / w));
  geo.rotateX(-Math.PI / 2);
  const flat = Float32Array.from(geo.attributes.position.array as Float32Array);
  const u = { uTop: { value: tall }, uTime: { value: 0 }, uOpacity: { value: 1 } };
  const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const land = new THREE.Mesh(geo, mat);
  tilt.add(land);
  const base = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2)), new THREE.LineBasicMaterial({ color: ORANGE, transparent: true, opacity: 0.45 }));
  tilt.add(base);

  type Mark = { hill: Hill; pin: THREE.Mesh; ring: THREE.Mesh; beam: THREE.Mesh };
  let marks: Mark[] = [];
  let key = "";
  const pinGeo = new THREE.OctahedronGeometry(0.018);
  const ringGeo = new THREE.TorusGeometry(0.026, 0.003, 6, 24).rotateX(Math.PI / 2);
  const beamGeo = new THREE.CylinderGeometry(0.004, 0.004, 1, 6).translate(0, 0.5, 0);

  const toWorld = (x: number, z: number) => [(x * w) / 2 / 0.62 * 0.9, (z * d) / 2 / 0.62 * 0.9] as const;

  const rebuild = (hills: Hill[]) => {
    for (const m of marks) { tilt.remove(m.pin, m.ring, m.beam); (m.pin.material as THREE.Material).dispose(); (m.ring.material as THREE.Material).dispose(); (m.beam.material as THREE.Material).dispose(); }
    const top = ceilingOf(hills), r = hillRadius(hills.length);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      // plane (world) -> terrain's normalised space
      const nx = (flat[i * 3] / (w / 2)) * 0.62 / 0.9, nz = (flat[i * 3 + 2] / (d / 2)) * 0.62 / 0.9;
      pos.setY(i, (sampleHills(hills, nx, nz, r) / top) * tall);
    }
    pos.needsUpdate = true;
    geo.computeBoundingSphere();
    marks = hills.map((hill) => {
      const [x, z] = toWorld(hill.x, hill.z);
      const y = (hill.height / top) * tall;
      const col = TONE[hill.state];
      const pin = new THREE.Mesh(pinGeo, new THREE.MeshBasicMaterial({ color: col }));
      pin.position.set(x, y + 0.035, z);
      const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.8 }));
      ring.position.set(x, y + 0.004, z);
      const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0, depthWrite: false }));
      beam.position.set(x, 0, z);
      beam.scale.y = tall * 1.8;
      beam.visible = hill.state === "down";
      tilt.add(pin, ring, beam);
      return { hill, pin, ring, beam };
    });
  };

  return {
    group,
    update(m) {
      const hills = buildHills(m.services.filter((x) => x.s !== "none" && x.s !== "missing").map((x) => ({
        label: x.name,
        group: x.group,
        m: { status: x.s, pings: x.hist } as unknown as MonitorView,
      })));
      const k = hills.map((h) => `${h.name}:${h.height}:${h.state}`).join("|");
      if (k !== key) {
        key = k;
        rebuild(hills);
      }
    },
    tick(time) {
      u.uTime.value = time;
      tilt.rotation.y = Math.sin(time * 0.15) * 0.35;
      for (const m of marks) {
        const bob = Math.sin(time * 2 + m.hill.x * 9) * 0.006;
        m.pin.position.y = m.ring.position.y + 0.031 + bob;
        m.pin.rotation.y = time * 1.5;
        if (m.hill.state === "down") {
          (m.beam.material as THREE.MeshBasicMaterial).opacity = 0.35 + 0.3 * Math.sin(time * 5);
          m.pin.scale.setScalar(1.3 + 0.3 * Math.sin(time * 5));
        }
      }
    },
    dispose() {
      geo.dispose(); mat.dispose(); base.geometry.dispose(); (base.material as THREE.Material).dispose();
      pinGeo.dispose(); ringGeo.dispose(); beamGeo.dispose();
      for (const m of marks) for (const o of [m.pin, m.ring, m.beam]) (o.material as THREE.Material).dispose();
    },
  };
}

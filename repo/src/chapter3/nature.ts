/**
 * Vegetation: procedurally painted alpha cards, instanced per 24 m chunk so they frustum- and
 * distance-cull, with wind and a damped-spring push away from bodies done entirely in the vertex shader.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { textureSize, type Zone } from "./kit";

let seed = 9001;
export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const reseed = (n: number) => { seed = n; };

const LIVE = 5, TRAIL = 11, N = LIVE + TRAIL;
export const foliageUniforms = {
  uTime: { value: 0 },
  uPush: { value: Array.from({ length: N }, () => new THREE.Vector4(0, 0, -100, 0)) },
};
let trailAt = 0, trailSlot = 0;

/** bodies in the world this frame; leaving a spot lets the plants spring back with a damped wobble */
export function pushPlants(time: number, bodies: { x: number; z: number; moving: boolean; size?: number }[]) {
  foliageUniforms.uTime.value = time;
  const u = foliageUniforms.uPush.value;
  for (let i = 0; i < LIVE; i++) {
    const b = bodies[i];
    if (b) u[i].set(b.x, b.z, time, b.size ?? 1);
    else u[i].w = 0;
  }
  if (time - trailAt < 0.14 && time >= trailAt) return;
  trailAt = time;
  for (const b of bodies.slice(0, LIVE)) if (b.moving) u[LIVE + (trailSlot = (trailSlot + 1) % TRAIL)].set(b.x, b.z, time, b.size ?? 1);
}

// ------------------------------------------------------------------ painted textures
type Paint = (g: CanvasRenderingContext2D) => void;
const cache = new Map<string, THREE.CanvasTexture>();
function texture(key: string, paint: Paint) {
  let t = cache.get(key);
  if (t) return t;
  const c = document.createElement("canvas");
  c.width = c.height = textureSize.mobile ? 256 : 512;
  const g = c.getContext("2d")!;
  g.scale(c.width / 512, c.width / 512);
  paint(g);
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  cache.set(key, t);
  return t;
}
const hsl = (h: number, s: number, l: number) => `hsl(${h},${s}%,${l}%)`;
function blade(g: CanvasRenderingContext2D, x: number, y: number, h: number, lean: number, w: number, color: string) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x - w, y);
  g.quadraticCurveTo(x + lean * 0.3 - w * 0.6, y - h * 0.65, x + lean, y - h);
  g.quadraticCurveTo(x + lean * 0.3 + w * 0.8, y - h * 0.55, x + w, y);
  g.fill();
}
function leaf(g: CanvasRenderingContext2D, x: number, y: number, len: number, a: number, color: string) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(len * 0.45, -len * 0.34, len, 0);
  g.quadraticCurveTo(len * 0.45, len * 0.34, 0, 0);
  g.fill();
  g.strokeStyle = "rgba(190,210,140,.35)";
  g.lineWidth = 1;
  g.beginPath(); g.moveTo(0, 0); g.lineTo(len * 0.92, 0); g.stroke();
  g.restore();
}
const ART: Record<string, Paint> = {
  grass: (g) => {
    for (let i = 0; i < 130; i++) {
      const x = 60 + rnd() * 392, h = 150 + rnd() * 340 * (1 - Math.abs(x - 256) / 400);
      blade(g, x, 512, h, (rnd() - 0.5) * 170, 3 + rnd() * 5, hsl(70 + rnd() * 35, 28 + rnd() * 22, 17 + rnd() * 22));
    }
  },
  seed: (g) => {
    for (let i = 0; i < 46; i++) {
      const x = 130 + rnd() * 250, h = 250 + rnd() * 240, lean = (rnd() - 0.5) * 140;
      blade(g, x, 512, h, lean, 2.5, hsl(48 + rnd() * 25, 25, 28 + rnd() * 18));
      if (rnd() > 0.55) { g.fillStyle = hsl(40, 30, 42 + rnd() * 16); g.beginPath(); g.ellipse(x + lean, 512 - h, 4, 15, lean / 300, 0, 7); g.fill(); }
      if (i % 9 === 0) { g.fillStyle = "#c9c7b0"; for (let p = 0; p < 6; p++) { g.beginPath(); g.ellipse(x + lean + Math.cos(p) * 9, 512 - h + Math.sin(p) * 9, 6, 4, p, 0, 7); g.fill(); } }
    }
  },
  leaves: (g) => {
    g.strokeStyle = "#2c241a";
    for (let i = 0; i < 11; i++) { g.lineWidth = 2 + rnd() * 3; g.beginPath(); g.moveTo(256, 300); g.quadraticCurveTo(256 + (rnd() - 0.5) * 200, 256, 70 + rnd() * 370, 60 + rnd() * 390); g.stroke(); }
    for (let i = 0; i < 420; i++) {
      const a = rnd() * 6.28, r = Math.sqrt(rnd()) * 215;
      leaf(g, 256 + Math.cos(a) * r, 256 + Math.sin(a) * r, 24 + rnd() * 30, rnd() * 6.28, hsl(82 + rnd() * 40, 24 + rnd() * 22, 12 + rnd() * 20));
    }
  },
  pine: (g) => {
    g.strokeStyle = "#2a2018";
    g.lineWidth = 9;
    g.beginPath(); g.moveTo(0, 256); g.quadraticCurveTo(260, 240, 500, 270); g.stroke();
    g.lineWidth = 2.5;
    for (let i = 0; i < 1100; i++) {
      const x = rnd() * 490, spread = (1 - x / 540) * 190 + 30, y = 256 + (rnd() - 0.5) * spread * 1.7;
      g.strokeStyle = hsl(130 + rnd() * 40, 18 + rnd() * 18, 9 + rnd() * 17);
      g.beginPath(); g.moveTo(x, 256 + (y - 256) * 0.45); g.lineTo(x + 20 + rnd() * 26, y + (rnd() - 0.5) * 22); g.stroke();
    }
  },
  fern: (g) => {
    for (let f = 0; f < 7; f++) {
      const a = -Math.PI / 2 + (f - 3) * 0.38 + (rnd() - 0.5) * 0.2, len = 300 + rnd() * 160;
      for (let k = 0.08; k < 1; k += 0.05) {
        const x = 256 + Math.cos(a) * len * k, y = 512 + Math.sin(a) * len * k + k * k * 110, s = (1 - k) * 62 + 9;
        const c = hsl(95 + rnd() * 25, 32, 15 + rnd() * 15);
        leaf(g, x, y, s, a - 1.15, c); leaf(g, x, y, s, a + 1.15, c);
      }
    }
  },
  ivy: (g) => {
    for (let v = 0; v < 9; v++) {
      let x = 40 + rnd() * 430, y = 512;
      g.strokeStyle = "#33291c"; g.lineWidth = 3;
      const top = 40 + rnd() * 160;
      while (y > top) {
        const nx = x + (rnd() - 0.5) * 60, ny = y - 22 - rnd() * 18;
        g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
        for (let k = 0; k < 4; k++) leaf(g, nx + (rnd() - 0.5) * 44, ny + (rnd() - 0.5) * 30, 18 + rnd() * 22, rnd() * 6.28, hsl(92 + rnd() * 35, 30, 11 + rnd() * 18));
        x = nx; y = ny;
      }
    }
  },
};

const mats = new Map<string, THREE.MeshStandardMaterial>();
export function foliageMaterial(kind: string, stiffness = 1) {
  const key = kind + stiffness;
  let m = mats.get(key);
  if (m) return m;
  m = new THREE.MeshStandardMaterial({ map: texture(kind, ART[kind]), alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.82, color: 0xc4ccbc });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, foliageUniforms);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", `#include <common>
attribute float bend;
uniform float uTime;
uniform vec4 uPush[${N}];`)
      .replace("#include <project_vertex>", `vec4 mvPosition = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
#endif
vec4 wp = modelMatrix * mvPosition;
float gust = sin(uTime * 0.37 + wp.x * 0.07 + wp.z * 0.05) * 0.5 + 0.6;
float sway = sin(uTime * 1.7 + wp.x * 0.9 + wp.z * 0.7) + 0.35 * sin(uTime * 5.1 + wp.x * 3.0 + wp.y * 2.0);
wp.xz += vec2(0.045, 0.028) * sway * gust * bend * ${stiffness.toFixed(2)};
vec2 shove = vec2(0.0);
for (int i = 0; i < ${N}; i++) {
  vec4 p = uPush[i];
  if (p.w <= 0.0) continue;
  float age = uTime - p.z;
  if (age > 1.6 || age < 0.0) continue;
  vec2 d = wp.xz - p.xy;
  float r = length(d);
  float fall = 1.0 - smoothstep(0.15, 0.95 * p.w, r);
  if (fall <= 0.0 || wp.y > 2.2 * p.w) continue;
  vec2 o = d / max(r, 0.05) * fall * exp(-3.2 * age) * cos(9.0 * age) * 0.34;
  if (dot(o, o) > dot(shove, shove)) shove = o;
}
shove *= min(bend, 1.0) * ${stiffness.toFixed(2)};
wp.xz += shove;
wp.y -= length(shove) * 0.35;
mvPosition = viewMatrix * wp;
gl_Position = projectionMatrix * mvPosition;`);
    // cards are lit from their authored normal on both faces, so backs are not black
    sh.fragmentShader = sh.fragmentShader.replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\nnormal = normalize(vNormal);\nnonPerturbedNormal = normal;");
  };
  m.customProgramCacheKey = () => "foliage" + stiffness;
  mats.set(key, m);
  return m;
}
function barkMaterial() {
  let m = mats.get("bark");
  if (!m) mats.set("bark", (m = new THREE.MeshStandardMaterial({ color: 0x3b332b, roughness: 0.93 })));
  return m;
}
export function disposeFoliage() {
  for (const m of mats.values()) m.dispose();
  for (const t of cache.values()) t.dispose();
  mats.clear();
  cache.clear();
}

// ------------------------------------------------------------------ geometry
/** a card with `bend` weights */
function card(w: number, h: number, bend0: number, bend1: number, anchor: "base" | "centre" | "stem" = "base") {
  const g = new THREE.PlaneGeometry(w, h, 1, anchor === "base" ? 2 : 1);
  if (anchor === "base") g.translate(0, h / 2, 0);
  if (anchor === "stem") g.translate(w / 2, 0, 0);
  const p = g.getAttribute("position"), uv = g.getAttribute("uv");
  const bend = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) bend[i] = bend0 + (bend1 - bend0) * (anchor === "stem" ? uv.getX(i) : uv.getY(i));
  g.setAttribute("bend", new THREE.BufferAttribute(bend, 1));
  return g;
}
function upNormals(g: THREE.BufferGeometry, up: number) {
  const p = g.getAttribute("position"), n = g.getAttribute("normal"), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.set(p.getX(i), 0, p.getZ(i)).normalize().multiplyScalar(1 - up);
    v.y = up;
    v.normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}
function clump(w: number, h: number, cards: number) {
  return upNormals(mergeGeometries(Array.from({ length: cards }, (_, i) => card(w, h, 0, 1).rotateX(-0.12).rotateY((i / cards) * Math.PI + i * 0.3)))!, 0.8);
}
function bush() {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 16; i++) {
    const g = card(0.75, 0.75, 0.55, 0.9, "centre");
    g.rotateX((rnd() - 0.5) * 1.6).rotateY(rnd() * 6.28);
    const a = rnd() * 6.28, r = rnd() * 0.5;
    g.translate(Math.cos(a) * r, 0.3 + rnd() * 0.65, Math.sin(a) * r);
    parts.push(g);
  }
  return upNormals(mergeGeometries(parts)!, 0.55);
}
function pineCrown() {
  const parts: THREE.BufferGeometry[] = [];
  for (let tier = 0; tier < 14; tier++) {
    const t = tier / 14, y = 2.8 + t * 8.4, len = 3.1 * (1 - t * 0.82), n = 6;
    for (let i = 0; i < n; i++) {
      const g = card(len, len * 0.85, 0.05, 0.35, "stem");
      g.rotateX(-Math.PI / 2 + (rnd() - 0.5) * 0.7).rotateZ(-0.3 - rnd() * 0.2).rotateY((i / n) * 6.28 + tier * 0.7 + rnd() * 0.4);
      g.translate(0, y + rnd() * 0.3, 0);
      parts.push(g);
    }
  }
  for (let i = 0; i < 4; i++) parts.push(card(2.1, 0.9, 0.15, 0.4, "stem").rotateZ(Math.PI / 2).rotateY((i * Math.PI) / 4).translate(0, 10.4, 0));
  return upNormals(mergeGeometries(parts)!, 0.6);
}
function broadCrown() {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 46; i++) {
    const a = rnd() * 6.28, r = Math.sqrt(rnd()) * 2.5, y = 3.3 + rnd() * 3.4 - r * 0.25;
    const s = 1.2 + rnd() * 0.9;
    parts.push(card(s, s, 0.15, 0.45, "centre").rotateX((rnd() - 0.5) * 2).rotateY(rnd() * 6.28).translate(Math.cos(a) * r, y, Math.sin(a) * r));
  }
  return upNormals(mergeGeometries(parts)!, 0.5);
}
/** trunk plus boughs, used for living and dead trees alike */
function trunk(height: number, radius: number, boughs: number) {
  const parts: THREE.BufferGeometry[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const limb = (from: THREE.Vector3, dir: THREE.Vector3, len: number, r: number, depth: number) => {
    const g = new THREE.CylinderGeometry(r * 0.45, r, len, depth > 1 ? 9 : 5, 1, true);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir));
    const mid = from.clone().addScaledVector(dir, len / 2);
    g.translate(mid.x, mid.y, mid.z);
    parts.push(g);
    if (depth <= 0) return;
    for (let i = 0; i < (depth > 1 ? boughs : 2); i++) {
      const d = dir.clone().multiplyScalar(0.6).add(new THREE.Vector3(rnd() - 0.5, rnd() * 0.45, rnd() - 0.5).multiplyScalar(1.7)).normalize();
      limb(from.clone().addScaledVector(dir, len * (0.45 + rnd() * 0.5)), d, len * (0.42 + rnd() * 0.2), r * 0.42, depth - 1);
    }
  };
  limb(new THREE.Vector3(), up, height, radius, boughs ? 2 : 0);
  parts.push(new THREE.CylinderGeometry(radius * 0.95, radius * 1.55, 0.5, 9, 1, true).translate(0, 0.25, 0));
  return mergeGeometries(parts)!;
}

export type Placement = [x: number, z: number, scale: number, ry: number, y?: number];

const CHUNK = 28;
export class Flora {
  private chunks: { meshes: THREE.InstancedMesh[]; range: number }[] = [];
  private zone: Zone;
  constructor(zone: Zone) {
    this.zone = zone;
  }

  plant(geo: THREE.BufferGeometry, mat: THREE.Material, list: Placement[], range: number, shadow = false) {
    this.zone.own(geo);
    const cells = new Map<string, Placement[]>();
    for (const p of list) {
      const k = Math.floor(p[0] / CHUNK) + ":" + Math.floor(p[1] / CHUNK);
      let cell = cells.get(k);
      if (!cell) cells.set(k, (cell = []));
      cell.push(p);
    }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), pos = new THREE.Vector3(), sc = new THREE.Vector3();
    const tint = new THREE.Color();
    const meshes: THREE.InstancedMesh[] = [];
    for (const cell of cells.values()) {
      const mesh = new THREE.InstancedMesh(geo, mat, cell.length);
      cell.forEach(([x, z, s, ry, y], i) => {
        mesh.setMatrixAt(i, m4.compose(pos.set(x, y ?? 0, z), q.setFromAxisAngle(up, ry), sc.setScalar(s)));
        const v = 0.72 + rnd() * 0.45;
        mesh.setColorAt(i, tint.setRGB(v * (0.92 + rnd() * 0.16), v, v * (0.9 + rnd() * 0.15)));
      });
      mesh.computeBoundingSphere();
      mesh.receiveShadow = true;
      mesh.castShadow = shadow;
      this.zone.own(mesh);
      this.zone.group.add(mesh);
      meshes.push(mesh);
    }
    this.chunks.push({ meshes, range });
  }

  /** hide chunks the fog has already swallowed */
  cull(eye: THREE.Vector3, scale: number) {
    for (const c of this.chunks)
      for (const m of c.meshes) {
        const s = m.boundingSphere!;
        m.visible = Math.hypot(s.center.x - eye.x, s.center.z - eye.z) - s.radius < c.range * scale;
      }
  }
}

export interface Planting { grass: Placement[]; seed: Placement[]; fern: Placement[]; bush: Placement[]; pine: Placement[]; broad: Placement[]; dead: Placement[] }

export function grow(flora: Flora, p: Planting) {
  const thin = <T,>(a: T[]) => (textureSize.density >= 1 ? a : a.filter((_, i) => i % Math.round(1 / textureSize.density) === 0));
  flora.plant(clump(0.85, 0.6, 3), foliageMaterial("grass"), thin(p.grass), 32);
  flora.plant(clump(0.7, 0.95, 3), foliageMaterial("seed"), thin(p.seed), 34);
  flora.plant(clump(1.1, 0.7, 4), foliageMaterial("fern", 0.7), thin(p.fern), 34);
  flora.plant(bush(), foliageMaterial("leaves", 0.6), p.bush, 52);
  const bark = barkMaterial();
  flora.plant(trunk(11, 0.3, 0), bark, p.pine, 90, true);
  flora.plant(pineCrown(), foliageMaterial("pine", 0.45), p.pine, 90);
  flora.plant(trunk(4.6, 0.26, 4), bark, p.broad, 75, true);
  flora.plant(broadCrown(), foliageMaterial("leaves", 0.6), p.broad, 75);
  flora.plant(trunk(5.4, 0.22, 4), bark, p.dead, 75, true);
}

/** climbing plants flat against a wall (world coordinates) */
export function ivy(z: Zone, x: number, y: number, zz: number, w: number, h: number, ry: number) {
  const g = new THREE.PlaneGeometry(w, h);
  g.setAttribute("bend", new THREE.BufferAttribute(new Float32Array(4).fill(0.12), 1));
  const mesh = new THREE.Mesh(z.own(g), foliageMaterial("ivy", 0.3));
  mesh.position.set(x, y + h / 2, zz);
  mesh.rotation.y = ry;
  mesh.receiveShadow = true;
  z.group.add(mesh);
}

/**
 * World construction and asset lifetime. Static geometry is merged per material (few draw calls),
 * materials, textures and models are reference counted so a zone can be unloaded without touching
 * anything another loaded zone still uses.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Collider } from "../world/Builder";
import type { Zone3 } from "./story";

interface Spec { tex?: string; color?: number; rough?: number; metal?: number; repeat?: number; emissive?: number; glow?: number; opacity?: number; double?: boolean }
const SPECS: Record<string, Spec> = {
  asphalt: { tex: "asphalt", color: 0x8d9094, repeat: 0.25 },
  wetroad: { tex: "asphalt", color: 0x62676e, rough: 0.66, repeat: 0.25 },
  soil: { tex: "grass", color: 0x4c4a38, repeat: 0.35 },
  shingle: { tex: "roof", color: 0x6a5f5a, rough: 0.7, repeat: 0.8 },
  slate: { tex: "roof", color: 0x4d565c, rough: 0.6, repeat: 0.9 },
  stone: { tex: "brick", color: 0x8a8d86, repeat: 0.3 },
  trim: { tex: "paint", color: 0xa9a797, repeat: 0.8 },
  sidingA: { tex: "paint", color: 0x8d9a90, repeat: 0.5 },
  sidingB: { tex: "paint", color: 0xa79a80, repeat: 0.5 },
  sidingC: { tex: "paint", color: 0x76525a, repeat: 0.5 },
  sidingD: { tex: "paint", color: 0x67788a, repeat: 0.5 },
  bark: { tex: "wood", color: 0x5a5046, repeat: 1.2 },
  pane: { color: 0x0a1218, rough: 0.07, metal: 0.75 },
  brick: { tex: "brick", color: 0xb7a59a, repeat: 0.45 },
  wood: { tex: "wood", color: 0xc9b39a, repeat: 0.45 },
  warmwood: { tex: "wood", color: 0xc4b6a2, rough: 0.6, repeat: 0.5 },
  planks: { tex: "planks", color: 0xa89a8a, repeat: 0.5 },
  rust: { tex: "rust", color: 0xb8a89c, metal: 0.65, repeat: 0.9 },
  steel: { tex: "grate", color: 0xaab2b8, metal: 0.82, rough: 0.55, repeat: 0.8 },
  brass: { tex: "rust", color: 0xc8a35c, metal: 0.8, rough: 0.5, repeat: 2 },
  grass: { tex: "grass", color: 0x8e9484, repeat: 0.3 },
  lawn: { tex: "grass", color: 0xb5d18a, repeat: 0.45 },
  paint: { tex: "paint", color: 0x9a9c94, repeat: 0.4 },
  paintgreen: { tex: "paint", color: 0x71867a, repeat: 0.4 },
  cream: { tex: "paint", color: 0xf3e8d8, repeat: 0.35 },
  sage: { tex: "paint", color: 0xb9c6ae, repeat: 0.35 },
  lab: { tex: "lab", color: 0xc4ccc8, rough: 0.42, repeat: 0.5 },
  labwall: { tex: "lab", color: 0xa9bab4, rough: 0.5, repeat: 0.7 },
  grate: { tex: "grate", color: 0x6d7378, metal: 0.7, repeat: 0.7 },
  fabric: { tex: "fabric", color: 0x6d7b8c, rough: 0.95, repeat: 1.6 },
  linen: { tex: "fabric", color: 0xe9e2d3, rough: 0.95, repeat: 1.6 },
  wine: { tex: "fabric", color: 0x8c4a4a, rough: 0.95, repeat: 1.6 },
  roof: { tex: "roof", color: 0x8a7a72, repeat: 0.5 },
  rubber: { color: 0x15171a, rough: 0.82 },
  dark: { color: 0x0b0d0f, rough: 0.9 },
  glass: { color: 0x10202a, rough: 0.08, metal: 0.6, opacity: 0.55 },
  window: { color: 0x0c1218, rough: 0.12, metal: 0.55 },
  lit: { color: 0x4a3a22, emissive: 0xffc677, glow: 0.9 },
  daylight: { color: 0xbfd8ea, emissive: 0xcfe6ff, glow: 0.75 },
  lamp: { color: 0x999999, emissive: 0xfff1d0, glow: 2.2 },
  red: { color: 0x5a1210, rough: 0.5, metal: 0.3 },
  signal: { color: 0x200000, emissive: 0xff2a10, glow: 1.6 },
  screen: { color: 0x04140f, emissive: 0x36d9a4, glow: 0.7 },
  bone: { color: 0xcbbfa6, rough: 0.55 },
  flesh: { color: 0x7a4440, rough: 0.35 },
  core: { color: 0x3a1c24, emissive: 0x5a1a34, glow: 0.55, rough: 0.22 },
  white: { color: 0xe8e6e0, rough: 0.6 },
  china: { color: 0xf4f2ec, rough: 0.18 },
  leaf: { color: 0x4f7a3a, rough: 0.8 },
  drygrass: { color: 0x565537, rough: 0.95 },
  flower: { color: 0xf2f0e4, rough: 0.7 },
  foliage: { color: 0x55803c, rough: 0.75, double: true },
  egg: { color: 0xf4b63c, rough: 0.35 },
};

export const textureSize = { mobile: false, /** share of scattered grass, leaves and litter that is drawn */ density: 1 };
const loader = new THREE.TextureLoader();
/** textures still in flight: a zone is only shown once they have arrived */
let pending: Promise<unknown>[] = [];
const mats = new Map<string, { mat: THREE.MeshStandardMaterial; refs: number }>();

export function pbr(name: keyof typeof SPECS | string): THREE.MeshStandardMaterial {
  let e = mats.get(name);
  if (!e) {
    const s = SPECS[name] ?? {};
    const mat = new THREE.MeshStandardMaterial({
      color: s.color ?? 0x888888, roughness: s.rough ?? (s.tex ? 1 : 0.7), metalness: s.metal ?? 0,
      emissive: s.emissive ?? 0, emissiveIntensity: s.glow ?? 1, transparent: s.opacity !== undefined, opacity: s.opacity ?? 1,
    });
    mat.name = name;
    if (s.double) mat.side = THREE.DoubleSide;
    if (s.tex) {
      const load = (suffix: string, srgb: boolean) => {
        let arrived = () => {};
        pending.push(new Promise<void>((res) => (arrived = res)));
        const t = loader.load(`/ch3/tex/${s.tex}_${suffix}.jpg`, arrived, undefined, (err) => { console.error("Texture failed to load", s.tex, suffix, err); arrived(); });
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = textureSize.mobile ? 1 : 8;
        if (srgb) t.colorSpace = THREE.SRGBColorSpace;
        return t;
      };
      mat.map = load("d", true);
      if (!textureSize.mobile) {
        mat.normalMap = load("n", false);
        mat.roughnessMap = load("r", false);
      }
    }
    mats.set(name, (e = { mat, refs: 0 }));
  }
  return e.mat;
}
const retain = (name: string) => { pbr(name); mats.get(name)!.refs++; };
function releaseMat(name: string) {
  const e = mats.get(name);
  if (!e || --e.refs > 0) return;
  e.mat.map?.dispose();
  e.mat.normalMap?.dispose();
  e.mat.roughnessMap?.dispose();
  e.mat.dispose();
  mats.delete(name);
}
export function disposeAllMaterials() {
  for (const name of [...mats.keys()]) { mats.get(name)!.refs = 1; releaseMat(name); }
}

// ------------------------------------------------------------------ models (Poly Haven, CC0)
const models = new Map<string, { scene: THREE.Group | null; refs: number; promise: Promise<void> }>();
const gltf = new GLTFLoader();
gltf.setMeshoptDecoder(MeshoptDecoder);

export function acquireModels(names: string[]) {
  return Promise.all(names.map((n) => {
    let e = models.get(n);
    if (!e) {
      const entry = { scene: null as THREE.Group | null, refs: 0, promise: Promise.resolve() };
      entry.promise = gltf.loadAsync(`/models/${n}.glb`).then((g) => { entry.scene = g.scene; }, (err) => { console.error("Model failed to load", n, err); });
      models.set(n, (e = entry));
    }
    e.refs++;
    return e.promise;
  }));
}
export function releaseModels(names: string[]) {
  for (const n of names) {
    const e = models.get(n);
    if (!e || --e.refs > 0) continue;
    e.scene?.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.geometry.dispose();
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
        for (const v of Object.values(mat)) if ((v as THREE.Texture)?.isTexture) (v as THREE.Texture).dispose();
        mat.dispose();
      }
    });
    models.delete(n);
  }
}
export const loadedModels = () => models.size;

// ------------------------------------------------------------------ zones
export interface Act3 { id: string; pos: THREE.Vector3; radius: number; mesh?: THREE.Object3D }
export interface Lamp { pos: THREE.Vector3; color: number; power: number; range: number; flicker: boolean; /** dark until this story flag */ needs?: string }
export interface Hide { pos: THREE.Vector3; exit: THREE.Vector3; yaw: number }
export interface Look { sky: number; fog: number; density: number; hemiSky: number; hemiGround: number; hemi: number; sun: number; sunColor: number; exposure: number; outdoor: boolean }

export class Zone {
  id: Zone3;
  group = new THREE.Group();
  colliders: Collider[] = [];
  acts: Act3[] = [];
  lamps: Lamp[] = [];
  hides: Hide[] = [];
  spawns: Record<string, [x: number, z: number, yaw: number]> = {};
  bounds: [number, number, number, number] = [-20, 20, -20, 20];
  /** patrol loops for creatures */
  routes: [number, number][][] = [];
  look: Look = { sky: 0x05070a, fog: 0x070a0e, density: 0.045, hemiSky: 0x55657a, hemiGround: 0x14100c, hemi: 0.75, sun: 0, sunColor: 0x9fb4e0, exposure: 1.15, outdoor: false };
  /** sunk floor regions filled with water */
  water: { minX: number; maxX: number; minZ: number; maxZ: number; mesh: THREE.Mesh }[] = [];
  tick: ((dt: number, t: number, flags: Record<string, boolean>) => void)[] = [];
  private batches = new Map<string, THREE.BufferGeometry[]>();
  private owned: { dispose(): void }[] = [];
  private usedMats = new Set<string>();
  manifest: string[] = [];
  /** set on the continuous outdoor world */
  hollow?: import("./hollow").Hollow;
  /** everything placed through the helpers is shifted by this: lets an area be built inside a larger world */
  origin: [number, number] = [0, 0];

  constructor(id: Zone3) {
    this.id = id;
  }
  private use(name: string) {
    if (!this.usedMats.has(name)) { this.usedMats.add(name); retain(name); }
    return pbr(name);
  }
  own<T extends { dispose(): void }>(x: T) {
    this.owned.push(x);
    return x;
  }

  /** queue static geometry to be merged by material */
  add(geo: THREE.BufferGeometry, mat: string, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
    this.use(mat);
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    geo.dispose();
    if (rx) g.rotateX(rx);
    if (rz) g.rotateZ(rz);
    if (ry) g.rotateY(ry);
    g.translate(x + this.origin[0], y, z + this.origin[1]);
    let list = this.batches.get(mat);
    if (!list) this.batches.set(mat, (list = []));
    list.push(g);
  }

  collide(minX: number, maxX: number, minZ: number, maxZ: number, maxY = 3, minY = 0) {
    const [ox, oz] = this.origin;
    const c: Collider = { minX: minX + ox, maxX: maxX + ox, minY, maxY, minZ: minZ + oz, maxZ: maxZ + oz };
    this.colliders.push(c);
    return c;
  }

  /** box with world-scaled UVs; y is the underside */
  box(x: number, y: number, z: number, w: number, h: number, d: number, mat: string, solid = false) {
    const g = new THREE.BoxGeometry(w, h, d);
    const uv = g.getAttribute("uv"), k = SPECS[mat]?.repeat ?? 0.5;
    const size = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++)
      for (let v = 0; v < 4; v++) uv.setXY(f * 4 + v, uv.getX(f * 4 + v) * size[f][0] * k, uv.getY(f * 4 + v) * size[f][1] * k);
    this.add(g, mat, x, y + h / 2, z);
    if (solid) this.collide(x - w / 2, x + w / 2, z - d / 2, z + d / 2, y + h, y);
  }

  /** axis-aligned wall between two points */
  wall(x1: number, z1: number, x2: number, z2: number, h: number, mat: string, t = 0.22) {
    const w = Math.abs(x2 - x1) || t, d = Math.abs(z2 - z1) || t;
    this.box((x1 + x2) / 2, 0, (z1 + z2) / 2, w, h, d, mat, true);
  }

  /** floor, four walls with optional doorway gaps, and a ceiling */
  room(x0: number, x1: number, z0: number, z1: number, h: number, o: { floor: string; wall: string; ceil?: string | null; skirt?: string }) {
    this.box((x0 + x1) / 2, -0.2, (z0 + z1) / 2, x1 - x0, 0.2, z1 - z0, o.floor);
    this.wall(x0, z0, x1, z0, h, o.wall);
    this.wall(x0, z1, x1, z1, h, o.wall);
    this.wall(x0, z0, x0, z1, h, o.wall);
    this.wall(x1, z0, x1, z1, h, o.wall);
    if (o.ceil !== null) this.box((x0 + x1) / 2, h, (z0 + z1) / 2, x1 - x0, 0.2, z1 - z0, o.ceil ?? "paint");
    if (o.skirt) {
      this.box((x0 + x1) / 2, 0, z0 + 0.14, x1 - x0, 0.14, 0.06, o.skirt);
      this.box((x0 + x1) / 2, 0, z1 - 0.14, x1 - x0, 0.14, 0.06, o.skirt);
      this.box(x0 + 0.14, 0, (z0 + z1) / 2, 0.06, 0.14, z1 - z0, o.skirt);
      this.box(x1 - 0.14, 0, (z0 + z1) / 2, 0.06, 0.14, z1 - z0, o.skirt);
    }
  }

  cylinder(x: number, y: number, z: number, r: number, h: number, mat: string, solid = false, seg = 16) {
    this.add(new THREE.CylinderGeometry(r, r, h, seg), mat, x, y + h / 2, z);
    if (solid) this.collide(x - r, x + r, z - r, z + r, y + h, y);
  }
  pipe(a: [number, number, number], b: [number, number, number], r: number, mat = "rust") {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), len = from.distanceTo(to);
    const g = new THREE.CylinderGeometry(r, r, len, 10);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize()));
    this.add(g, mat, (from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
    for (let k = 1; k < len; k += 2.4) {
      const flange = new THREE.CylinderGeometry(r * 1.35, r * 1.35, 0.07, 10);
      flange.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize()));
      const p = from.clone().lerp(to, k / len);
      this.add(flange, "steel", p.x, p.y, p.z);
    }
  }

  lamp(x: number, y: number, z: number, color = 0xffe2b0, power = 8, range = 11, flicker = false, fixture = true) {
    const l: Lamp = { pos: new THREE.Vector3(x + this.origin[0], y, z + this.origin[1]), color, power, range, flicker };
    this.lamps.push(l);
    if (fixture) {
      this.box(x, y + 0.08, z, 0.7, 0.07, 0.18, "steel");
      this.box(x, y + 0.04, z, 0.62, 0.04, 0.12, "lamp");
    }
    return l;
  }

  /** a placed, cloned Poly Haven model (geometry and textures stay shared) */
  prop(name: string, x: number, z: number, ry = 0, o: { y?: number; scale?: number; solid?: boolean } = {}) {
    const src = models.get(name)?.scene;
    if (!src) return null;
    const obj = src.clone();
    obj.scale.multiplyScalar(o.scale ?? 1);
    obj.rotation.y += ry;
    obj.position.set(x + this.origin[0], o.y ?? 0, z + this.origin[1]);
    obj.traverse((m) => { m.castShadow = m.receiveShadow = true; });
    this.group.add(obj);
    if (o.solid) {
      obj.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(obj);
      this.collide(b.min.x, b.max.x, b.min.z, b.max.z, b.max.y, b.min.y);
    }
    return obj;
  }

  act(id: string, x: number, y: number, z: number, radius = 1.9) {
    const a: Act3 = { id, pos: new THREE.Vector3(x + this.origin[0], y, z + this.origin[1]), radius };
    this.acts.push(a);
    return a;
  }

  /** painted or printed sign with real text */
  sign(text: string, x: number, y: number, z: number, ry: number, w: number, h: number, bg = "#c9c2ae", fg = "#24211c") {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = Math.max(64, Math.round((512 * h) / w));
    const g = c.getContext("2d")!;
    g.fillStyle = bg;
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = fg;
    g.textAlign = "center";
    g.textBaseline = "middle";
    const lines = text.split("\n");
    const size = Math.min((c.height / lines.length) * 0.62, 900 / Math.max(...lines.map((l) => l.length)));
    g.font = `bold ${size}px Georgia, serif`;
    lines.forEach((l, i) => g.fillText(l, c.width / 2, (c.height * (i + 0.5)) / lines.length));
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(40,30,20,${Math.random() * 0.12})`;
      g.fillRect(Math.random() * c.width, Math.random() * c.height, 2 + Math.random() * 5, 2);
    }
    const t = this.own(new THREE.CanvasTexture(c));
    t.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(this.own(new THREE.PlaneGeometry(w, h)), this.own(new THREE.MeshStandardMaterial({ map: t, roughness: 0.75 })));
    mesh.position.set(x + this.origin[0], y, z + this.origin[1]);
    mesh.rotation.y = ry;
    this.group.add(mesh);
    return mesh;
  }

  /** many copies of one geometry, one draw call */
  scatter(geo: THREE.BufferGeometry, mat: string, list: [x: number, y: number, z: number, ry: number, s: number, tilt?: number][]) {
    const step = list.length > 40 ? Math.round(1 / textureSize.density) : 1;
    if (step > 1) list = list.filter((_, i) => i % step === 0);
    const m = new THREE.InstancedMesh(this.own(geo), this.use(mat), list.length);
    const q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), mm = new THREE.Matrix4();
    list.forEach(([x, y, z, ry, k, tilt], i) => m.setMatrixAt(i, mm.compose(p.set(x + this.origin[0], y, z + this.origin[1]), q.setFromEuler(e.set(tilt ?? 0, ry, 0)), s.setScalar(k))));
    m.receiveShadow = true;
    this.group.add(m);
    return m;
  }

  /** separate mesh, for things that move or get hidden */
  mesh(geo: THREE.BufferGeometry, mat: string, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(this.own(geo), this.use(mat));
    m.position.set(x + this.origin[0], y, z + this.origin[1]);
    m.castShadow = m.receiveShadow = true;
    this.group.add(m);
    return m;
  }

  pool(minX: number, maxX: number, minZ: number, maxZ: number, y: number) {
    const [ox, oz] = this.origin;
    minX += ox; maxX += ox; minZ += oz; maxZ += oz;
    const geo = this.own(new THREE.PlaneGeometry(maxX - minX, maxZ - minZ, 40, 40).rotateX(-Math.PI / 2));
    const mat = this.own(new THREE.MeshStandardMaterial({ color: 0x0c2224, roughness: 0.06, metalness: 0.55, transparent: true, opacity: 0.84 }));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set((minX + maxX) / 2, y, (minZ + maxZ) / 2);
    this.group.add(mesh);
    const pos = geo.getAttribute("position");
    const base = Float32Array.from(pos.array as Float32Array);
    let acc = 0;
    this.tick.push((dt, t) => {
      if ((acc += dt) < 0.05) return;
      acc = 0;
      for (let i = 0; i < pos.count; i++) pos.setY(i, Math.sin(base[i * 3] * 1.7 + t * 1.6) * 0.018 + Math.cos(base[i * 3 + 2] * 2.3 + t * 1.1) * 0.015);
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    });
    const w = { minX, maxX, minZ, maxZ, mesh };
    this.water.push(w);
    return w;
  }

  finish() {
    for (const [name, list] of this.batches) {
      const merged = mergeGeometries(list, false);
      for (const g of list) g.dispose();
      if (!merged) continue;
      this.own(merged);
      const mesh = new THREE.Mesh(merged, pbr(name));
      mesh.receiveShadow = true;
      mesh.castShadow = !/lamp|lit|daylight|glass|asphalt|grass|lawn/.test(name);
      this.group.add(mesh);
    }
    this.batches.clear();
    this.group.updateMatrixWorld(true);
    return this;
  }

  dispose() {
    this.group.removeFromParent();
    for (const o of this.owned) o.dispose();
    for (const n of this.usedMats) releaseMat(n);
    releaseModels(this.manifest);
    this.owned = [];
    this.usedMats.clear();
    this.acts = [];
    this.colliders = [];
    this.tick = [];
    this.group.clear();
  }
}

export interface ZoneDef {
  models: string[];
  /** zones the player is likely to enter next: their models are fetched ahead */
  next: Zone3[];
  build(z: Zone): void;
}

/** Only the current zone is built; the next ones have their models preloaded. */
export class ZoneManager {
  current: Zone | null = null;
  private ahead: string[] = [];
  private token = 0;
  private defs: Partial<Record<Zone3, ZoneDef>>;
  private scene: THREE.Scene;
  constructor(defs: Partial<Record<Zone3, ZoneDef>>, scene: THREE.Scene) {
    this.defs = defs;
    this.scene = scene;
  }

  /** Returns null if a newer load superseded this one. */
  async load(id: Zone3): Promise<Zone | null> {
    const token = ++this.token;
    const def = this.defs[id]!;
    await acquireModels(def.models);
    if (token !== this.token) { releaseModels(def.models); return null; }
    const zone = new Zone(id);
    zone.manifest = def.models;
    def.build(zone);
    zone.finish();
    const waiting = pending;
    pending = [];
    await Promise.all(waiting);
    if (token !== this.token) { zone.dispose(); return null; }
    this.current?.dispose();
    this.current = zone;
    this.scene.add(zone.group);
    const old = this.ahead;
    this.ahead = def.next.flatMap((n) => this.defs[n]?.models ?? []);
    void acquireModels(this.ahead);
    releaseModels(old);
    return zone;
  }

  dispose() {
    this.token++;
    this.current?.dispose();
    this.current = null;
    releaseModels(this.ahead);
    this.ahead = [];
  }
}

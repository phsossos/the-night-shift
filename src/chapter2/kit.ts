import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { Builder, type Collider } from "../world/Builder";
import { canvasTex, mats, type MatName } from "../world/Materials";
import { Prop } from "./physics";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { Zone2 } from "./story";

// ---------------- extra materials (added next to Chapter 1's set) ----------------
export type M = MatName | "marble" | "parquet" | "carpet" | "paint" | "walnut" | "brass" | "facade" | "lamp" | "coolLamp" | "darkGlass" | "blood" | "redGlow" | "greenGlow" | "carBlue" | "carRed" | "carWhite" | "leaf" | "pave" | "leather";
export const m = (n: M) => n as MatName;

function noisy(base: string, n: number, alpha: number, extra?: (g: CanvasRenderingContext2D) => void) {
  const t = canvasTex(512, 512, (g) => {
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < n; i++) {
      g.fillStyle = `rgba(${Math.random() < 0.5 ? "0,0,0" : "255,255,255"},${Math.random() * alpha})`;
      g.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
    }
    extra?.(g);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function addMaterials() {
  const all = mats as unknown as Record<string, THREE.MeshStandardMaterial>;
  const std = (name: string, o: THREE.MeshStandardMaterialParameters, scale = 1) => {
    all[name] = new THREE.MeshStandardMaterial(o);
    all[name].userData.scale = scale;
  };
  const marble = noisy("#1c1b1a", 2500, 0.08, (g) => {
    for (let i = 0; i < 26; i++) {
      g.strokeStyle = `rgba(214,200,170,${0.05 + Math.random() * 0.22})`;
      g.lineWidth = Math.random() * 1.8 + 0.3;
      g.beginPath();
      let x = Math.random() * 512, y = Math.random() * 512;
      g.moveTo(x, y);
      for (let k = 0; k < 7; k++) g.lineTo((x += Math.random() * 90 - 30), (y += Math.random() * 70 - 25));
      g.stroke();
    }
    g.strokeStyle = "rgba(0,0,0,.6)";
    g.strokeRect(0, 0, 512, 512);
  });
  const planks = (a: string) =>
    noisy(a, 3000, 0.07, (g) => {
      for (let y = 0; y < 512; y += 64) {
        g.fillStyle = `rgba(${Math.random() < 0.5 ? "40,20,5" : "255,220,170"},${Math.random() * 0.16})`;
        g.fillRect(0, y, 512, 64);
        g.fillStyle = "rgba(20,10,5,.55)";
        g.fillRect(0, y, 512, 2);
        g.fillRect((y * 3.7) % 512, y, 2, 64);
        for (let i = 0; i < 24; i++) {
          g.fillStyle = `rgba(50,25,10,${Math.random() * 0.2})`;
          g.fillRect(Math.random() * 512, y + Math.random() * 62, 40 + Math.random() * 120, 1);
        }
      }
    });
  std("marble", { map: marble, roughness: 0.1, metalness: 0.15 }, 2.4);
  std("parquet", { map: planks("#8b6640"), roughness: 0.42 }, 1.6);
  std("walnut", { map: planks("#5a3420"), roughness: 0.38 }, 1.3);
  std("carpet", { map: noisy("#77736c", 14000, 0.16), roughness: 1 }, 1);
  std("paint", { map: noisy("#d6d0c4", 2500, 0.035), roughness: 0.9 }, 2);
  std("facade", { map: noisy("#b9b4ab", 3000, 0.06), roughness: 0.75 }, 4);
  std("pave", { map: noisy("#77736d", 6000, 0.1, (g) => { g.strokeStyle = "rgba(0,0,0,.35)"; g.lineWidth = 2; for (let i = 0; i <= 512; i += 128) { g.strokeRect(i, -2, 0.1, 520); g.strokeRect(-2, i, 520, 0.1); } }), roughness: 0.55 }, 2);
  std("leather", { map: noisy("#3a2a20", 9000, 0.1), roughness: 0.45 }, 1);
  std("brass", { color: 0xb8904e, metalness: 0.9, roughness: 0.28 });
  std("lamp", { color: 0xffffff, emissive: 0xffd9a0, emissiveIntensity: 2.2 });
  std("coolLamp", { color: 0xffffff, emissive: 0xcfe4ff, emissiveIntensity: 2 });
  std("redGlow", { color: 0x300000, emissive: 0xff2010, emissiveIntensity: 2.4 });
  std("greenGlow", { color: 0x002008, emissive: 0x30ff80, emissiveIntensity: 1.6 });
  std("darkGlass", { color: 0x223038, roughness: 0.06, metalness: 0.85 });
  std("blood", { color: 0x3a0503, roughness: 0.18 });
  std("carBlue", { color: 0x1d2f4c, roughness: 0.22, metalness: 0.7 });
  std("carRed", { color: 0x5e1512, roughness: 0.22, metalness: 0.65 });
  std("carWhite", { color: 0xc9ccce, roughness: 0.22, metalness: 0.5 });
  std("leaf", { color: 0x2f5a2c, roughness: 0.8, side: THREE.DoubleSide });
}

// ---------------- CC0 models (Poly Haven, see ASSET_CREDITS.md) ----------------
const urls: Record<string, string> = Object.fromEntries(
  ["Camera_01", "baseball_bat", "cardboard_box_01", "covered_car", "dining_chair_02", "dining_table", "drawer_cabinet", "korean_fire_extinguisher_01", "metal_office_desk", "modern_arm_chair_01", "modern_coffee_table_01", "painted_wooden_bench", "pipe_wrench", "potted_plant_01", "potted_plant_02", "security_camera_01", "sofa_03", "street_lamp_01", "television_02", "vintage_suitcase"].map((n) => [`./models/${n}.glb`, `/models/${n}.glb`]),
);
export const models = new Map<string, THREE.Group>();

export async function loadModels(progress: (p: number) => void) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const entries = Object.entries(urls);
  let done = 0;
  await Promise.all(entries.map(async ([path, url]) => {
    const name = path.slice(path.lastIndexOf("/") + 1, -4);
    try {
      const g = (await loader.loadAsync(url)).scene;
      g.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) o.castShadow = o.receiveShadow = true;
      });
      models.set(name, g);
    } catch (err) {
      console.error("Model failed to load:", name, err);
    }
    progress(++done / entries.length);
  }));
}

/** A visible stand-in is used if a model failed, so nothing silently vanishes. */
export function cloneModel(name: string): THREE.Object3D {
  const src = models.get(name);
  if (src) return src.clone(true);
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), mats.metal);
  box.position.y = 0.2;
  g.add(box);
  return g;
}

// ---------------- level container ----------------
export interface Act {
  id: string;
  pos: THREE.Vector3;
  label: string;
  verb: string;
  reach: number;
  mesh?: THREE.Object3D;
}
export interface Lamp { pos: THREE.Vector3; color: number; power: number; range: number; flicker?: boolean; off?: boolean }
export interface Door2 {
  id: string;
  pivot: THREE.Group;
  collider: Collider;
  pos: THREE.Vector3;
  axis: "x" | "z";
  w: number;
  open: number;
  initial: string;
  /** furniture pushed across it */
  brace?: { mesh: THREE.Object3D; col: Collider; from: THREE.Vector3; to: THREE.Vector3; k: number };
}
export interface Hide { id: string; inside: THREE.Vector3; outside: THREE.Vector3; yaw: number }
export interface Look { fog: number; density: number; sky: number; ground: number; amb: number; sun: number; bg: number }

export class Level {
  b = new Builder();
  group = this.b.group;
  colliders = this.b.colliders;
  acts: Act[] = [];
  lamps: Lamp[] = [];
  doors: Record<string, Door2> = {};
  hides: Record<string, Hide> = {};
  /** loose clutter that people can bump into */
  props: Prop[] = [];
  /** evidence / photo targets */
  shots: { id: string; pos: THREE.Vector3 }[] = [];
  patrol: [number, number][] = [];
  anim: ((t: number, dt: number) => void)[] = [];
  bounds: [number, number, number, number] = [-20, 20, -20, 20];
  spawn: Record<string, [number, number, number]> = {};
  id: Zone2;
  look: Look;

  constructor(id: Zone2, look: Partial<Look> = {}) {
    this.id = id;
    this.look = { fog: 0x0a0e12, density: 0.018, sky: 0x8c99a8, ground: 0x2a241e, amb: 0.75, sun: 0.25, bg: 0x070b12, ...look };
  }

  act(id: string, x: number, y: number, z: number, label: string, verb = "inspect", reach = 2.3, mesh?: THREE.Object3D) {
    const a: Act = { id, pos: new THREE.Vector3(x, y, z), label, verb, reach, mesh };
    this.acts.push(a);
    return a;
  }

  lamp(x: number, y: number, z: number, color = 0xffd6a0, power = 9, range = 10, flicker = false) {
    this.lamps.push({ pos: new THREE.Vector3(x, y, z), color, power, range, flicker });
  }
  /** recessed ceiling panel with its light */
  panel(x: number, h: number, z: number, cool = false, power = 7, flicker = false) {
    this.b.box(m(cool ? "coolLamp" : "lamp"), x, h - 0.01, z, 0.5, 0.02, 0.5);
    this.lamp(x, h - 0.35, z, cool ? 0xd4e6ff : 0xffd6a0, power, 9, flicker);
  }

  model(name: string, x: number, y: number, z: number, ry = 0, scale = 1, solid = false) {
    const o = cloneModel(name);
    o.position.set(x, y, z);
    o.rotation.y = ry;
    o.scale.setScalar(scale);
    this.group.add(o);
    if (solid) {
      o.updateMatrixWorld(true);
      const bb = new THREE.Box3().setFromObject(o);
      this.colliders.push({ minX: bb.min.x, maxX: bb.max.x, minZ: bb.min.z, maxZ: bb.max.z, minY: 0, maxY: Math.min(bb.max.y, 3) });
    }
    return o;
  }

  /** turn an object already in the level into physical clutter */
  prop(o: THREE.Object3D, mass = 1) {
    const p = new Prop(o, mass);
    this.group.add(p.pivot);
    this.props.push(p);
    return o;
  }

  /** a small loose box / bag that is its own mesh, so it can move */
  loose(mat: M, x: number, y: number, z: number, w: number, h: number, d: number, ry = 0, r = 0.04, mass = 0.5) {
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), mats[m(mat)]);
    mesh.position.set(x, y, z);
    mesh.rotation.y = ry;
    mesh.castShadow = mesh.receiveShadow = true;
    this.group.add(mesh);
    return this.prop(mesh, mass);
  }

  door(id: string, x: number, z: number, axis: "x" | "z", initial = "closed", mat: M = "walnut", w = 1.2, label = "", h = 2.3) {
    const pivot = new THREE.Group();
    pivot.position.set(axis === "x" ? x - w / 2 : x, 0, axis === "z" ? z - w / 2 : z);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(axis === "x" ? w - 0.02 : 0.07, h - 0.02, axis === "z" ? w - 0.02 : 0.07), mats[m(mat)]);
    leaf.position.set(axis === "x" ? w / 2 : 0, h / 2, axis === "z" ? w / 2 : 0);
    leaf.castShadow = leaf.receiveShadow = true;
    pivot.add(leaf);
    for (const side of [-1, 1]) {
      const knob = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.05), mats[m("brass")]);
      if (axis === "x") knob.position.set(w - 0.16, 1.05, side * 0.06);
      else { knob.position.set(side * 0.06, 1.05, w - 0.16); knob.rotation.y = Math.PI / 2; }
      pivot.add(knob);
    }
    this.group.add(pivot);
    const collider: Collider = {
      minX: x - (axis === "x" ? w / 2 : 0.08), maxX: x + (axis === "x" ? w / 2 : 0.08),
      minZ: z - (axis === "z" ? w / 2 : 0.08), maxZ: z + (axis === "z" ? w / 2 : 0.08),
      minY: 0, maxY: h, door: id, clear: mat === "glass",
    };
    this.colliders.push(collider);
    const d: Door2 = { id, pivot, collider, pos: new THREE.Vector3(x, 1.1, z), axis, w, open: 0, initial };
    this.doors[id] = d;
    this.act(id, x, 1.1, z, label, "open", 2.2);
    return d;
  }

  brace(doorId: string, from: [number, number], to: [number, number], w: number, d: number) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, 1.7, d), mats[m("walnut")]);
    body.position.y = 0.85;
    body.castShadow = true;
    g.add(body);
    for (const y of [0.55, 1.1]) {
      const line = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, 0.03, d + 0.02), mats[m("brass")]);
      line.position.y = y;
      g.add(line);
    }
    g.position.set(from[0], 0, from[1]);
    this.group.add(g);
    const col: Collider = { minX: from[0] - w / 2, maxX: from[0] + w / 2, minZ: from[1] - d / 2, maxZ: from[1] + d / 2, minY: 0, maxY: 1.7 };
    this.colliders.push(col);
    this.doors[doorId].brace = { mesh: g, col, from: new THREE.Vector3(from[0], 0, from[1]), to: new THREE.Vector3(to[0], 0, to[1]), k: 0 };
    this.act("brace_" + doorId, from[0], 1.1, from[1], "cabinet", "push");
  }

  hide(id: string, x: number, z: number, yaw: number) {
    // yaw: direction the wardrobe doors face (0 = -z)
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    const w = 1, d = 0.65, b = this.b;
    b.box(m("walnut"), x - fz * 0.5, 1.05, z + fx * 0.5, Math.abs(fz) * 0.05 + Math.abs(fx) * d, 2.1, Math.abs(fx) * 0.05 + Math.abs(fz) * d);
    b.box(m("walnut"), x + fz * 0.5, 1.05, z - fx * 0.5, Math.abs(fz) * 0.05 + Math.abs(fx) * d, 2.1, Math.abs(fx) * 0.05 + Math.abs(fz) * d);
    b.box(m("walnut"), x, 2.12, z, fx ? d : w + 0.05, 0.06, fx ? w + 0.05 : d);
    for (let i = -3; i <= 3; i++) if (i) b.box(m("walnut"), x + fx * 0.31 - fz * i * 0.14, 1.05, z + fz * 0.31 + fx * i * 0.14, fx ? 0.03 : 0.1, 2.05, fx ? 0.1 : 0.03);
    b.collide(x, z, fx ? d : w, fx ? w : d, 0, 2.1);
    this.hides[id] = { id, inside: new THREE.Vector3(x, 0, z), outside: new THREE.Vector3(x + fx * 0.85, 0, z + fz * 0.85), yaw };
    this.act(id, x + fx * 0.35, 1.2, z + fz * 0.35, "wardrobe", "hide", 1.9);
  }

  /** floor-to-ceiling glazing along x (axis "x") or z */
  glazing(axis: "x" | "z", from: number, to: number, at: number, h: number) {
    const len = to - from, c = (from + to) / 2, b = this.b;
    if (axis === "x") { b.box("glass", c, h / 2, at, len, h, 0.02); b.collide(c, at, len, 0.14, 0, h, true); }
    else { b.box("glass", at, h / 2, c, 0.02, h, len); b.collide(at, c, 0.14, len, 0, h, true); }
    for (let p = from; p <= to + 0.01; p += len / Math.max(1, Math.round(len / 1.5))) {
      if (axis === "x") b.box("metalDark", p, h / 2, at, 0.06, h, 0.1);
      else b.box("metalDark", at, h / 2, p, 0.1, h, 0.06);
    }
    for (const y of [0.04, h - 0.04]) {
      if (axis === "x") b.box("metalDark", c, y, at, len, 0.08, 0.12);
      else b.box("metalDark", at, y, c, 0.12, 0.08, len);
    }
  }

  textPlane(lines: string[], x: number, y: number, z: number, w: number, h: number, ry: number, bg = "#14211f", fg = "#e8dfc8") {
    const tex = canvasTex(512, Math.max(64, Math.round((512 * h) / w)), (g, cw, ch) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, cw, ch);
      g.fillStyle = fg;
      g.textAlign = "center";
      g.textBaseline = "middle";
      const size = Math.min(ch / (lines.length + 0.5), 90);
      lines.forEach((line, i) => {
        let s = size;
        do g.font = `600 ${s}px sans-serif`;
        while (g.measureText(line).width > cw * 0.92 && (s -= 2) > 10);
        g.fillText(line, cw / 2, (ch / (lines.length + 1)) * (i + 1));
      });
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.6 }));
    mesh.position.set(x, y, z);
    mesh.rotation.y = ry;
    this.group.add(mesh);
    return mesh;
  }

  /** small glinting object that can be picked up or read */
  paper(x: number, y: number, z: number, ry = 0.3) {
    this.b.box("paper", x, y, z, 0.26, 0.012, 0.34, ry);
  }

  finish() {
    this.b.finalize();
    this.group.visible = false;
    return this;
  }
}

// ---------------- furniture ----------------
export function bed(l: Level, x: number, z: number, ry = 0, sheet: M = "sheet") {
  const b = l.b, r = Math.abs(Math.sin(ry)) > 0.5;
  b.soft(m("walnut"), x, 0.2, z, r ? 2.1 : 1.6, 0.3, r ? 1.6 : 2.1, 0);
  b.soft(m(sheet), x, 0.45, z, r ? 2 : 1.5, 0.22, r ? 1.5 : 2, 0, 0.08);
  const hx = x - Math.sin(ry) * 0.75, hz = z - Math.cos(ry) * 0.75;
  b.soft("sheet", hx, 0.62, hz, r ? 0.4 : 1.1, 0.14, r ? 1.1 : 0.4, 0, 0.07);
  b.soft(m("walnut"), x - Math.sin(ry) * 1.06, 0.65, z - Math.cos(ry) * 1.06, r ? 0.08 : 1.65, 0.9, r ? 1.65 : 0.08);
  b.collide(x, z, r ? 2.15 : 1.65, r ? 1.65 : 2.15, 0, 0.8);
}

export function counter(l: Level, x: number, z: number, len: number, alongZ: boolean) {
  const b = l.b, w = alongZ ? 0.62 : len, d = alongZ ? len : 0.62;
  b.box(m("walnut"), x, 0.44, z, w, 0.86, d);
  b.box(m("marble"), x, 0.89, z, w + 0.04, 0.05, d + 0.04);
  b.box(m("walnut"), x, 2.05, z, alongZ ? 0.36 : len, 0.7, alongZ ? len : 0.36);
  for (let i = -len / 2 + 0.35; i < len / 2; i += 0.6) b.box(m("brass"), alongZ ? x : x + i, 0.72, alongZ ? z + i : z, alongZ ? 0.66 : 0.2, 0.02, alongZ ? 0.2 : 0.66);
  b.box("chrome", x, 0.925, z, alongZ ? 0.4 : 0.55, 0.02, alongZ ? 0.55 : 0.4);
  b.tube("chrome", [[x, 0.93, z], [x, 1.22, z], [x + (alongZ ? 0.14 : 0), 1.24, z + (alongZ ? 0 : 0.14)]], 0.016);
  b.collide(x, z, w, d, 0, 0.95);
}

export function shelf(l: Level, x: number, z: number, w: number, alongZ = false) {
  const b = l.b;
  for (const y of [0.1, 0.65, 1.2, 1.75, 2.3]) b.box(m("walnut"), x, y, z, alongZ ? 0.34 : w, 0.04, alongZ ? w : 0.34);
  for (const s of [-1, 1]) b.box(m("walnut"), alongZ ? x : x + (s * w) / 2, 1.2, alongZ ? z + (s * w) / 2 : z, alongZ ? 0.36 : 0.04, 2.3, alongZ ? 0.04 : 0.36);
  const colors: M[] = ["red", "carBlue", "paper", "black", "yellow", "leather"];
  for (const y of [0.12, 0.67, 1.22, 1.77])
    for (let p = -w / 2 + 0.08; p < w / 2 - 0.08; p += 0.055 + Math.random() * 0.03) {
      if (Math.random() < 0.18) continue;
      const h = 0.24 + Math.random() * 0.18;
      b.box(m(colors[(Math.random() * colors.length) | 0]), alongZ ? x : x + p, y + h / 2, alongZ ? z + p : z, alongZ ? 0.24 : 0.045, h, alongZ ? 0.045 : 0.24);
    }
  b.collide(x, z, alongZ ? 0.36 : w, alongZ ? w : 0.36, 0, 2.3);
}

export function palm(l: Level, x: number, z: number, h = 4) {
  const b = l.b;
  b.cyl("bark", x, h / 2, z, 0.17, h, 8, 0, 0, 0.1);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    for (let k = 0; k < 5; k++) {
      const r = 0.25 + k * 0.36, y = h + 0.15 + k * 0.13 - k * k * 0.085;
      b.box(m("leaf"), x + Math.cos(a) * r, y, z + Math.sin(a) * r, 0.44, 0.015, 0.34 - k * 0.05, -a, 0, 0.25 - k * 0.18);
    }
  }
  b.collide(x, z, 0.3, 0.3, 0, 3);
}

export function hedge(l: Level, x: number, z: number, w: number, d: number) {
  const b = l.b;
  b.box("concreteDark", x, 0.2, z, w, 0.4, d);
  for (let i = 0; i < w * d * 9 + 6; i++) b.ball(m(Math.random() < 0.5 ? "leaf" : "foliage"), x + (Math.random() - 0.5) * (w - 0.3), 0.45 + Math.random() * 0.2, z + (Math.random() - 0.5) * (d - 0.3), 0.14 + Math.random() * 0.12, 0.8);
  b.collide(x, z, w, d, 0, 0.7);
}

export function clutterShoes(l: Level, x: number, z: number, n = 3) {
  for (let i = 0; i < n; i++)
    for (const s of [-0.08, 0.08]) l.loose(m(i % 2 ? "leather" : "carRed"), x + i * 0.32 + s, 0.05, z, 0.11, 0.09, 0.27, (Math.random() - 0.5) * 0.4, 0.04, 0.3);
}

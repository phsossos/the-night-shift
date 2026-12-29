import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type VehicleKind = "sedan" | "suv" | "hatch" | "police" | "ambulance" | "guard" | "motorbike";

type Part = "paint" | "trim" | "glass" | "chrome" | "tyre" | "head" | "tail" | "seat" | "plate" | "stripe" | "red" | "blue";

const shared = new Map<string, THREE.Material>();
function material(part: Part, color: number): THREE.Material {
  const key = part === "paint" || part === "stripe" ? part + color : part;
  let m = shared.get(key);
  if (m) return m;
  const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(o);
  if (part === "paint") m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.34, metalness: 0.55, clearcoat: 1, clearcoatRoughness: 0.07, envMapIntensity: 1.8, side: THREE.DoubleSide });
  else if (part === "stripe") m = std({ color, roughness: 0.3, metalness: 0.4 });
  else if (part === "glass") m = new THREE.MeshPhysicalMaterial({ color: 0x18242a, roughness: 0.03, metalness: 0.35, transparent: true, opacity: 0.62, clearcoat: 1, envMapIntensity: 2.6, depthWrite: false, side: THREE.DoubleSide });
  else if (part === "trim") m = std({ color: 0x0b0c0d, roughness: 0.55, metalness: 0.2 });
  else if (part === "chrome") m = std({ color: 0xc8ccd0, roughness: 0.18, metalness: 1, envMapIntensity: 1.8 });
  else if (part === "tyre") m = std({ color: 0x0c0c0c, roughness: 0.92 });
  else if (part === "head") m = std({ color: 0xdfe8ee, roughness: 0.1, metalness: 0.3, emissive: 0xbfd4e8, emissiveIntensity: 0.35 });
  else if (part === "tail") m = std({ color: 0x4a0606, roughness: 0.15, emissive: 0xff1808, emissiveIntensity: 0.6 });
  else if (part === "seat") m = std({ color: 0x2b2420, roughness: 0.8 });
  else if (part === "plate") m = std({ color: 0xd8d8d0, roughness: 0.5 });
  else m = std({ color: part === "red" ? 0x300000 : 0x000830, emissive: part === "red" ? 0xff1010 : 0x1040ff, emissiveIntensity: 2 });
  shared.set(key, m);
  return m;
}

class Bag {
  parts = new Map<Part, THREE.BufferGeometry[]>();
  add(part: Part, geo: THREE.BufferGeometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.deleteAttribute("uv");
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
    if (!this.parts.has(part)) this.parts.set(part, []);
    this.parts.get(part)!.push(g);
  }
  build() {
    return [...this.parts].map(([part, list]) => [part, mergeGeometries(list)!] as const);
  }
}

/** skin a surface through a list of cross sections (rings with equal point counts) */
function loft(rings: THREE.Vector3[][], caps = true) {
  const n = rings[0].length;
  const pos: number[] = [], idx: number[] = [];
  for (const r of rings) for (const p of r) pos.push(p.x, p.y, p.z);
  for (let i = 0; i < rings.length - 1; i++)
    for (let j = 0; j < n - 1; j++) {
      const a = i * n + j, b = a + 1, c = a + n, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  if (caps) for (const i of [0, rings.length - 1]) {
    const base = i * n;
    for (let j = 1; j < n - 1; j++) idx.push(...(i === 0 ? [base, base + j, base + j + 1] : [base, base + j + 1, base + j]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** piecewise-linear profile: [z, value] pairs, rear (-) to front (+) */
const curve = (pts: [number, number][]) => (z: number) => {
  if (z <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++)
    if (z <= pts[i][0]) {
      const k = (z - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]);
      return pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k;
    }
  return pts[pts.length - 1][1];
};

interface Spec {
  len: number;
  belt: [number, number][];
  /** greenhouse: rear window base, rear roof, front roof, windshield base */
  cab: [number, number, number, number];
  roof: number;
  width: number;
  wheel: number;
  axle: number;
}
const SPECS: Record<Exclude<VehicleKind, "motorbike">, Spec> = {
  sedan: { len: 4.6, belt: [[-2.3, 0.8], [-2.15, 0.98], [-1.4, 1.02], [0.9, 0.96], [1.8, 0.84], [2.2, 0.72], [2.3, 0.58]], cab: [-1.55, -0.85, 0.25, 1.05], roof: 1.44, width: 0.92, wheel: 0.34, axle: 1.42 },
  suv: { len: 4.7, belt: [[-2.35, 1.1], [-2.2, 1.16], [0.95, 1.12], [2.0, 0.98], [2.3, 0.84], [2.35, 0.66]], cab: [-2.28, -2.1, 0.35, 1.05], roof: 1.8, width: 0.97, wheel: 0.39, axle: 1.45 },
  hatch: { len: 4.0, belt: [[-2.0, 0.88], [-1.85, 1.04], [0.75, 0.96], [1.7, 0.8], [2.0, 0.6]], cab: [-1.93, -1.5, 0.2, 0.92], roof: 1.5, width: 0.88, wheel: 0.32, axle: 1.25 },
  police: null as unknown as Spec,
  guard: null as unknown as Spec,
  ambulance: { len: 5.3, belt: [[-2.65, 1.15], [0.9, 1.15], [1.9, 1.05], [2.5, 0.88], [2.65, 0.68]], cab: [0.2, 0.3, 1.1, 1.85], roof: 2.0, width: 1.04, wheel: 0.39, axle: 1.7 },
};
SPECS.police = SPECS.sedan;
SPECS.guard = SPECS.suv;

function wheel(bag: Bag, x: number, z: number, r: number) {
  const side = Math.sign(x);
  const tyre = new THREE.LatheGeometry([[r * 0.66, -0.12], [r * 0.92, -0.125], [r, -0.09], [r, 0.09], [r * 0.92, 0.125], [r * 0.66, 0.12]].map(([a, b]) => new THREE.Vector2(a, b)), 28);
  bag.add("tyre", tyre, x, r, z, 0, 0, Math.PI / 2);
  bag.add("trim", new THREE.CylinderGeometry(r * 0.66, r * 0.66, 0.16, 24), x, r, z, 0, 0, Math.PI / 2);
  bag.add("chrome", new THREE.TorusGeometry(r * 0.64, 0.018, 8, 32), x + side * 0.115, r, z, 0, Math.PI / 2, 0);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    bag.add("chrome", new THREE.BoxGeometry(0.025, r * 0.6, 0.06), x + side * 0.1, r + Math.cos(a) * r * 0.33, z + Math.sin(a) * r * 0.33, a, 0, 0);
  }
  bag.add("chrome", new THREE.CylinderGeometry(0.07, 0.07, 0.05, 14), x + side * 0.115, r, z, 0, 0, Math.PI / 2);
}

function carBody(bag: Bag, s: Spec, van: boolean) {
  const half = s.len / 2, belt = curve(s.belt), R = s.wheel + 0.07;
  const widthAt = (z: number) => s.width * (1 - Math.pow(Math.abs(z) / half, 6) * 0.2);
  const bottom = (z: number) => {
    let y = 0.24 + Math.pow(Math.abs(z) / half, 8) * 0.2;
    for (const w of [-s.axle, s.axle]) if (Math.abs(z - w) < R) y = Math.max(y, s.wheel + Math.sqrt(R * R - (z - w) ** 2));
    return Math.min(y, belt(z) - 0.08);
  };
  const stations = 90;
  const sides: THREE.Vector3[][] = [], deck: THREE.Vector3[][] = [], floor: THREE.Vector3[][] = [];
  for (let i = 0; i <= stations; i++) {
    const z = -half + (s.len * i) / stations;
    const w = widthAt(z), y0 = bottom(z), y1 = belt(z), h = y1 - y0;
    for (const side of [-1, 1]) {
      const ring = [[0.9, y0], [0.985, y0 + h * 0.18], [1, y0 + h * 0.55], [0.99, y0 + h * 0.78], [0.945, y1 - 0.025], [0.86, y1]].map(([f, y]) => new THREE.Vector3(side * w * f, y, z));
      if (side < 0) ring.reverse();
      (side < 0 ? floor : sides).push(ring);
    }
    const open = z > s.cab[0] + 0.05 && z < s.cab[3] - 0.05;
    // hood and boot are solid; the cabin is open so the interior shows through the glass
    deck.push([-0.86, -0.45, 0, 0.45, 0.86].map((f) => new THREE.Vector3(f * w, y1 + (1 - f * f) * 0.04 - (open ? 0.55 : 0), z)));
  }
  bag.add("paint", loft(sides, false));
  bag.add("paint", loft(floor, false));
  bag.add("paint", loft(deck, false));
  bag.add("trim", new THREE.BoxGeometry(s.width * 1.5, 0.14, s.len - 0.5), 0, 0.32, 0);
  for (const end of [-1, 1]) {
    const z = end * half, w = widthAt(z), y0 = bottom(z), y1 = belt(z);
    bag.add("paint", new THREE.BoxGeometry(w * 1.86, y1 - y0, 0.06), 0, (y0 + y1) / 2, z - end * 0.02);
    bag.add("trim", new THREE.BoxGeometry(w * 1.9, 0.2, 0.16), 0, y0 + 0.08, z);
    bag.add("plate", new THREE.BoxGeometry(0.46, 0.13, 0.01), 0, y0 + 0.14, z + end * 0.085);
    for (const x of [-1, 1]) {
      bag.add(end > 0 ? "head" : "tail", new THREE.BoxGeometry(0.4, 0.11, 0.07), x * w * 0.66, y1 - 0.14, z - end * 0.005, 0, x * end * 0.12, 0);
      bag.add("chrome", new THREE.BoxGeometry(0.42, 0.014, 0.08), x * w * 0.66, y1 - 0.075, z - end * 0.005, 0, x * end * 0.12, 0);
    }
  }
  for (let i = 0; i < 4; i++) bag.add("chrome", new THREE.BoxGeometry(0.62, 0.012, 0.02), 0, belt(half) - 0.1 - i * 0.04, half + 0.02);

  // greenhouse
  const [rb, rr, fr, fb] = s.cab;
  const top = curve([[rb, belt(rb)], [rr, s.roof - 0.02], [(rr + fr) / 2, s.roof + 0.03], [fr, s.roof - 0.02], [fb, belt(fb)]]);
  const glass: THREE.Vector3[][] = [], roof: THREE.Vector3[][] = [];
  for (let i = 0; i <= 30; i++) {
    const z = rb + ((fb - rb) * i) / 30;
    const w = widthAt(z) * 0.86, y1 = belt(z), y2 = Math.max(top(z), y1 + 0.005), t = (y2 - y1) / (s.roof - y1);
    const wt = w * (1 - 0.2 * t);
    glass.push([[-w, y1], [-wt, y2 - 0.035 * t], [-wt * 0.8, y2], [0, y2 + 0.012], [wt * 0.8, y2], [wt, y2 - 0.035 * t], [w, y1]].map(([x, y]) => new THREE.Vector3(x, y, z)));
    if (z >= rr - 0.06 && z <= fr + 0.06) roof.push([[-wt - 0.004, y2 - 0.035], [-wt * 0.8, y2 + 0.008], [0, y2 + 0.022], [wt * 0.8, y2 + 0.008], [wt + 0.004, y2 - 0.035]].map(([x, y]) => new THREE.Vector3(x, y, z)));
  }
  bag.add("glass", loft(glass, false));
  bag.add("paint", loft(roof, false));
  // pillars
  const strut = (z0: number, z1: number, thick: number) => {
    for (const side of [-1, 1]) {
      const w0 = widthAt(z0) * 0.862, w1 = widthAt(z1) * 0.862 * 0.8;
      const a = new THREE.Vector3(side * w0, belt(z0), z0), b = new THREE.Vector3(side * (w1 + 0.006), top(z1) - 0.03, z1);
      const d = b.clone().sub(a);
      const g = new THREE.BoxGeometry(thick, d.length(), thick);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
      const c = a.add(b).multiplyScalar(0.5);
      bag.add("paint", g, c.x, c.y, c.z);
    }
  };
  strut(rb, rr, 0.09);
  strut(fb, fr, 0.055);
  if (!van) strut((rr + fr) / 2 - 0.1, (rr + fr) / 2 - 0.1, 0.07);
  // interior
  const seatY = belt(0) - 0.5;
  for (const x of [-0.4, 0.4]) for (const z of van ? [0.75] : [fb - 0.95, rb + 0.75]) {
    bag.add("seat", new THREE.BoxGeometry(0.5, 0.14, 0.5), x, seatY + 0.07, z);
    bag.add("seat", new THREE.BoxGeometry(0.48, 0.66, 0.13), x, seatY + 0.45, z - 0.26, -0.15);
    bag.add("seat", new THREE.BoxGeometry(0.24, 0.18, 0.1), x, seatY + 0.9, z - 0.33, -0.15);
  }
  bag.add("trim", new THREE.BoxGeometry(s.width * 1.55, 0.22, 0.32), 0, belt(fb) - 0.1, fb - 0.22);
  bag.add("trim", new THREE.TorusGeometry(0.17, 0.022, 8, 24), -0.4, belt(fb) + 0.02, fb - 0.44, -0.35);
  // mirrors, door seams, handles, sills
  for (const x of [-1, 1]) {
    bag.add("paint", new THREE.SphereGeometry(0.09, 14, 10).scale(1.3, 0.75, 0.8), x * (s.width + 0.08), belt(fb) + 0.07, fb - 0.16);
    bag.add("trim", new THREE.BoxGeometry(0.14, 0.04, 0.05), x * (s.width - 0.02), belt(fb) + 0.03, fb - 0.16);
    for (const z of [fb - 0.12, (rr + fr) / 2 - 0.1, rr - 0.12]) bag.add("trim", new THREE.BoxGeometry(0.012, belt(z) - 0.42, 0.012), x * widthAt(z) * 1.002, (belt(z) + 0.34) / 2, z);
    for (const z of [(rr + fr) / 2 + 0.02, rr + 0.02]) bag.add("chrome", new THREE.BoxGeometry(0.025, 0.035, 0.16), x * widthAt(z) * 1.0, belt(z) - 0.11, z);
    bag.add("trim", new THREE.BoxGeometry(0.05, 0.12, s.axle * 2 - R * 2), x * s.width * 0.97, 0.3, 0);
  }
  for (const x of [-1, 1]) for (const z of [-s.axle, s.axle]) wheel(bag, x * (s.width - 0.11), z, s.wheel);
}

function motorbike(bag: Bag) {
  const tube = (pts: [number, number, number][], r: number, part: Part) =>
    bag.add(part, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 24, r, 10));
  for (const z of [-0.68, 0.68]) {
    bag.add("tyre", new THREE.TorusGeometry(0.26, 0.07, 14, 36), 0, 0.33, z, 0, Math.PI / 2);
    bag.add("chrome", new THREE.TorusGeometry(0.19, 0.015, 8, 30), 0, 0.33, z, 0, Math.PI / 2);
    for (let i = 0; i < 6; i++) bag.add("chrome", new THREE.BoxGeometry(0.015, 0.38, 0.02), 0, 0.33, z, (i / 6) * Math.PI);
  }
  for (const x of [-0.09, 0.09]) {
    tube([[x, 0.33, 0.68], [x, 0.75, 0.52], [x, 0.98, 0.43]], 0.022, "chrome");
    tube([[x, 0.33, -0.68], [x, 0.42, -0.3], [x, 0.45, 0]], 0.03, "trim");
  }
  tube([[-0.34, 1.05, 0.36], [-0.12, 1.02, 0.45], [0.12, 1.02, 0.45], [0.34, 1.05, 0.36]], 0.017, "trim");
  tube([[0.12, 0.34, -0.1], [0.15, 0.3, -0.45], [0.16, 0.36, -0.85]], 0.04, "chrome");
  bag.add("paint", new THREE.SphereGeometry(0.2, 20, 14).scale(0.9, 0.75, 1.5), 0, 0.82, 0.14);
  bag.add("seat", new THREE.CapsuleGeometry(0.1, 0.5, 6, 12).scale(1.2, 1, 0.55), 0, 0.77, -0.34, Math.PI / 2);
  bag.add("paint", new THREE.SphereGeometry(0.16, 16, 10).scale(0.7, 0.55, 1.6), 0, 0.72, -0.62);
  bag.add("trim", new THREE.BoxGeometry(0.22, 0.28, 0.44), 0, 0.47, 0.04);
  for (let i = 0; i < 5; i++) bag.add("chrome", new THREE.BoxGeometry(0.27, 0.014, 0.3), 0, 0.37 + i * 0.05, 0.08);
  bag.add("paint", new THREE.SphereGeometry(0.11, 14, 10).scale(1, 0.9, 0.8), 0, 0.92, 0.54);
  bag.add("head", new THREE.SphereGeometry(0.075, 14, 10).scale(1, 1, 0.5), 0, 0.92, 0.62);
  bag.add("tail", new THREE.BoxGeometry(0.12, 0.06, 0.04), 0, 0.73, -0.9);
  tube([[0.02, 0.35, -0.02], [-0.22, 0.02, -0.12]], 0.015, "trim");
}

const cache = new Map<string, (readonly [Part, THREE.BufferGeometry])[]>();

/** front faces +z. Geometry is built once per kind; paint materials are cached per colour. */
export function makeVehicle(kind: VehicleKind, color = 0x2a3f66) {
  let parts = cache.get(kind);
  if (!parts) {
    const bag = new Bag();
    if (kind === "motorbike") motorbike(bag);
    else {
      const s = SPECS[kind];
      carBody(bag, s, kind === "ambulance");
      if (kind === "police" || kind === "guard") {
        for (const x of [-1, 1]) bag.add("stripe", new THREE.BoxGeometry(0.012, 0.16, s.axle * 2 - 0.9), x * s.width * 1.008, 0.66, 0);
        bag.add("trim", new THREE.BoxGeometry(1.0, 0.05, 0.24), 0, s.roof + 0.06, -0.25);
        bag.add(kind === "guard" ? "stripe" : "red", new THREE.BoxGeometry(0.42, 0.11, 0.2), -0.28, s.roof + 0.13, -0.25);
        bag.add(kind === "guard" ? "stripe" : "blue", new THREE.BoxGeometry(0.42, 0.11, 0.2), 0.28, s.roof + 0.13, -0.25);
      }
      if (kind === "ambulance") {
        bag.add("paint", new THREE.BoxGeometry(2.06, 1.45, 2.75), 0, 1.82, -1.2);
        for (const x of [-1.04, 1.04]) {
          bag.add("stripe", new THREE.BoxGeometry(0.012, 0.18, 2.75), x, 1.45, -1.2);
          bag.add("stripe", new THREE.BoxGeometry(0.012, 0.55, 0.16), x, 2.05, -1.2);
          bag.add("stripe", new THREE.BoxGeometry(0.012, 0.16, 0.55), x, 2.05, -1.2);
        }
        bag.add("trim", new THREE.BoxGeometry(0.02, 1.2, 0.02), 0, 1.75, -2.58);
        bag.add("red", new THREE.BoxGeometry(0.4, 0.13, 0.2), -0.6, 2.62, 0);
        bag.add("blue", new THREE.BoxGeometry(0.4, 0.13, 0.2), 0.6, 2.62, 0);
      }
    }
    parts = bag.build();
    cache.set(kind, parts);
  }
  const g = new THREE.Group();
  const stripe = kind === "ambulance" ? 0xb01818 : kind === "guard" ? 0xc8a020 : 0x14213d;
  for (const [part, geo] of parts) {
    const mesh = new THREE.Mesh(geo, material(part, part === "stripe" ? stripe : color));
    mesh.castShadow = part !== "glass";
    mesh.receiveShadow = part !== "glass";
    g.add(mesh);
  }
  g.name = "vehicle_" + kind;
  return g;
}

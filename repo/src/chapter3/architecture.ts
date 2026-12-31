/**
 * Buildings: walls with openings, recessed windows with frames, clapboard relief, pitched roofs with
 * overhangs and shingle courses, gutters, porches, utilities and vehicles. Everything goes through
 * Zone.add, so it is merged into one mesh per material.
 */
import * as THREE from "three";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Zone } from "./kit";
import { ivy, rnd } from "./nature";

/** local frame: +u along the facade, +v out of the front door; quarter turns only so colliders stay exact */
export function frame(z: Zone, cx: number, cz: number, ry: number) {
  const c = Math.round(Math.cos(ry)), s = Math.round(Math.sin(ry));
  const world = (u: number, v: number): [number, number] => [cx + u * c + v * s, cz - u * s + v * c];
  const put = (g: THREE.BufferGeometry, mat: string, u: number, y: number, v: number) => {
    const [x, zz] = world(u, v);
    z.add(g, mat, x, y, zz, ry);
  };
  const box = (u: number, y: number, v: number, w: number, h: number, d: number, mat: string, rx = 0, rz = 0) => {
    const g = new THREE.BoxGeometry(w, h, d);
    const uv = g.getAttribute("uv");
    const size = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) uv.setXY(f * 4 + k, uv.getX(f * 4 + k) * size[f][0] * 0.5, uv.getY(f * 4 + k) * size[f][1] * 0.5);
    if (rx) g.rotateX(rx);
    if (rz) g.rotateZ(rz);
    put(g, mat, u, y + h / 2, v);
  };
  const collide = (u0: number, u1: number, v0: number, v1: number, maxY = 3) => {
    const [ax, az] = world(u0, v0), [bx, bz] = world(u1, v1);
    z.collide(Math.min(ax, bx), Math.max(ax, bx), Math.min(az, bz), Math.max(az, bz), maxY);
  };
  return { world, put, box, collide, ry };
}
type Frame = ReturnType<typeof frame>;

export interface Hole { u0: number; u1: number; y0: number; y1: number; door?: boolean }
/** one wall of length L at depth `v`, with holes cut out; `boards` gives clapboard relief */
export function wall(f: Frame, L: number, H: number, v: number, holes: Hole[], mat: string, boards: boolean) {
  const rows = new Set([0, H]);
  for (const h of holes) { rows.add(h.y0); rows.add(h.y1); }
  if (boards) for (let y = 0.24; y < H; y += 0.24) rows.add(+y.toFixed(3));
  const ys = [...rows].sort((a, b) => a - b);
  for (let i = 0; i + 1 < ys.length; i++) {
    const y0 = ys[i], y1 = ys[i + 1];
    if (y1 - y0 < 0.01) continue;
    const cut = holes.filter((h) => h.y0 < y1 - 0.005 && h.y1 > y0 + 0.005).sort((a, b) => a.u0 - b.u0);
    let u = -L / 2;
    for (const h of [...cut, { u0: L / 2, u1: L / 2 }]) {
      if (h.u0 - u > 0.01) f.box((u + h.u0) / 2, y0, v, h.u0 - u, y1 - y0, 0.18, mat, boards ? -0.11 : 0);
      u = Math.max(u, h.u1);
    }
  }
}
/** state: 0 glazed, 1 broken, 2 half gone, 3 boarded up */
export function windowUnit(f: Frame, v: number, h: Hole, state: number) {
  const w = h.u1 - h.u0, t = h.y1 - h.y0, u = (h.u0 + h.u1) / 2;
  f.box(u, h.y0 - 0.02, v - 0.22, w + 0.04, t + 0.04, 0.03, "dark");
  if (state !== 1) f.box(u + (state === 2 ? w * 0.24 : 0), h.y0, v - 0.08, state === 2 ? w * 0.48 : w, t, 0.02, "pane");
  for (const [du, y, bw, bh] of [[0, h.y1, w + 0.22, 0.11], [-w / 2 - 0.05, h.y0, 0.1, t], [w / 2 + 0.05, h.y0, 0.1, t], [0, h.y0 + t * 0.52, w, 0.05], [0, h.y0, 0.05, t]])
    f.box(u + du, y, v + 0.07, bw, bh, 0.09, "trim");
  f.box(u, h.y0 - 0.1, v + 0.14, w + 0.26, 0.09, 0.24, "trim");
  if (state === 3) for (let k = 0; k < 3; k++) f.box(u, h.y0 + 0.12 + k * t * 0.32, v + 0.14, w + 0.3, 0.17, 0.035, "planks", 0, (rnd() - 0.5) * 0.3);
  if (state === 1) for (let k = 0; k < 5; k++) f.put(new THREE.ConeGeometry(0.07 + rnd() * 0.08, 0.2 + rnd() * 0.35, 3).scale(1, 1, 0.08).rotateZ(rnd() < 0.5 ? 0 : Math.PI), "pane", h.u0 + 0.08 + rnd() * (w - 0.16), rnd() < 0.5 ? h.y0 + 0.1 : h.y1 - 0.12, v - 0.07);
}
function shutter(f: Frame, v: number, h: Hole, side: -1 | 1) {
  const u = side < 0 ? h.u0 - 0.36 : h.u1 + 0.36, hang = rnd() < 0.3 ? (rnd() - 0.5) * 0.5 : 0;
  f.box(u, h.y0 - (hang ? 0.15 : 0), v + 0.13, 0.46, h.y1 - h.y0, 0.045, "planks", 0, hang);
  if (!hang) for (let y = h.y0 + 0.1; y < h.y1 - 0.08; y += 0.13) f.box(u, y, v + 0.17, 0.38, 0.05, 0.03, "planks", -0.5);
}

/** pitched roof, ridge along u */
export function gable(f: Frame, w: number, d: number, y: number, rise: number, mat: string, wallMat: string) {
  const over = 0.45, run = d / 2 + over, slope = Math.atan2(rise, d / 2), len = run / Math.cos(slope);
  const drop = (over * rise) / (d / 2), mid = y - drop + (rise + drop) / 2;
  for (const s of [1, -1]) {
    f.box(0, mid - 0.04, (s * run) / 2, w + over * 2, 0.09, len, mat, s * slope);
    // shingle courses, each lifted a little, so the flashlight picks out the surface
    for (let k = 0.06; k < 0.98; k += 0.085) {
      const lost = rnd() < 0.12, span = lost ? w * (0.3 + rnd() * 0.4) : w + over * 2;
      f.box(lost ? (rnd() - 0.5) * (w - span) : 0, y - drop + (rise + drop) * k + 0.035, s * run * (1 - k), span, 0.035, 0.2, mat, s * (slope - 0.09));
    }
    f.box(0, y - drop - 0.12, s * run, w + over * 2, 0.16, 0.07, "trim");
    f.put(new THREE.CylinderGeometry(0.075, 0.075, w + over * 2, 8, 1, true).rotateZ(Math.PI / 2), "rust", 0, y - drop - 0.1, s * (run + 0.09));
    for (const e of [-1, 1]) f.box(e * (w / 2 + over), mid - 0.1, (s * run) / 2, 0.08, 0.17, len, "trim", s * slope);
  }
  f.box(0, y + rise - 0.02, 0, w + over * 2 + 0.05, 0.11, 0.22, "rust");
  for (const e of [-1, 1]) {
    const tri = new THREE.Shape();
    tri.moveTo(-d / 2, 0); tri.lineTo(d / 2, 0); tri.lineTo(0, rise);
    f.put(new THREE.ExtrudeGeometry(tri, { depth: 0.16, bevelEnabled: false }).translate(0, 0, -0.08).rotateY(Math.PI / 2), wallMat, e * (w / 2 - 0.02), y, 0);
    f.put(new THREE.CircleGeometry(0.28, 12).rotateY((e * Math.PI) / 2), "dark", e * (w / 2 + 0.09), y + rise * 0.42, 0);
    f.put(new THREE.TorusGeometry(0.3, 0.05, 6, 16).rotateY(Math.PI / 2), "trim", e * (w / 2 + 0.1), y + rise * 0.42, 0);
  }
}

function porch(f: Frame, w: number, v: number, doorU: number) {
  f.box(0, 0, v + 1.05, w, 0.12, 2.1, "planks");
  f.box(doorU, 0, v + 2.3, 1.5, 0.07, 0.42, "planks");
  for (const u of [-w / 2 + 0.12, -w / 6, w / 6, w / 2 - 0.12].filter((u) => Math.abs(u - doorU) > 0.7)) {
    f.box(u, 0.1, v + 1.98, 0.14, 2.55, 0.14, "trim");
    f.collide(u - 0.09, u + 0.09, v + 1.9, v + 2.07);
  }
  for (let u = -w / 2 + 0.2; u < w / 2 - 0.1; u += 0.19) if (Math.abs(u - doorU) > 0.85 && rnd() > 0.18) f.box(u, 0.12, v + 1.98, 0.045, 0.82, 0.045, "trim", 0, rnd() < 0.08 ? 0.35 : 0);
  for (const [a, b] of [[-w / 2, doorU - 0.85], [doorU + 0.85, w / 2]]) if (b - a > 0.3) f.box((a + b) / 2, 0.94, v + 1.98, b - a, 0.08, 0.1, "trim");
  f.box(0, 2.62, v + 1.1, w + 0.3, 0.09, 2.45, "shingle", 0.17);
  f.box(0, 2.42, v + 2.03, w, 0.14, 0.14, "trim");
}

export interface House {
  w: number; d: number; floors: number; wall: string; roof?: string; rise?: number;
  porch?: boolean; boards?: boolean; chimney?: boolean; ivy?: number; lit?: boolean;
  /** the door can be walked through: floor inside and per-wall collision */
  open?: boolean;
}
export function house(z: Zone, cx: number, cz: number, ry: number, o: House) {
  const f = frame(z, cx, cz, ry);
  const { w, d } = o, H = 2.95 * o.floors, boards = o.boards ?? true, rise = o.rise ?? 1.9;
  const doorU = o.open ? 0 : -w * 0.22, doorW = o.open ? 1.7 : 1.05;
  const faces: [turn: number, L: number, depth: number][] = [[0, w, d / 2], [Math.PI, w, d / 2], [Math.PI / 2, d, w / 2], [-Math.PI / 2, d, w / 2]];
  faces.forEach(([turn, L, depth], side) => {
    const face = frame(z, cx, cz, ry + turn);
    const holes: Hole[] = [];
    if (side === 0) holes.push({ u0: doorU - doorW / 2, u1: doorU + doorW / 2, y0: 0, y1: 2.3, door: true });
    const n = Math.max(1, Math.floor(L / 2.7));
    for (let fl = 0; fl < o.floors; fl++)
      for (let i = 0; i < n; i++) {
        const u = -L / 2 + ((i + 0.5) * L) / n;
        if (side === 0 && fl === 0 && Math.abs(u - doorU) < 1.45) continue;
        holes.push({ u0: u - 0.55, u1: u + 0.55, y0: 0.95 + fl * 2.95, y1: 2.35 + fl * 2.95 });
      }
    wall(face, L + 0.18, H, depth, holes, o.wall, boards);
    for (const h of holes) {
      if (h.door) continue;
      const lit = !!o.lit && side === 0 && h.y0 > 2;
      const r = rnd();
      windowUnit(face, depth, h, lit ? 0 : r < 0.45 ? 0 : r < 0.65 ? 1 : r < 0.8 ? 2 : 3);
      if (lit) face.box((h.u0 + h.u1) / 2, h.y0 + 0.05, depth - 0.15, 0.6, 0.9, 0.01, "lit");
      if (side === 0 && rnd() < 0.7) for (const s of [-1, 1] as const) if (rnd() < 0.8) shutter(face, depth, h, s);
    }
    for (const u of [-L / 2 - 0.06, L / 2 + 0.06]) face.box(u, 0, depth + 0.05, 0.14, H, 0.09, "trim");
    if (side !== 0) face.box(0, 0, depth + 0.02, L + 0.3, 0.34, 0.24, "stone");
    face.box(0, H - 0.14, depth + 0.08, L + 0.24, 0.18, 0.08, "trim");
    if (o.floors > 1) face.box(0, 2.82, depth + 0.1, L + 0.2, 0.12, 0.07, "trim");
  });
  // foundation either side of the door, frame and leaf
  for (const [a, b] of [[-w / 2, doorU - doorW / 2], [doorU + doorW / 2, w / 2]]) f.box((a + b) / 2, 0, d / 2 + 0.02, b - a, 0.34, 0.24, "stone");
  for (const s of [-1, 1]) f.box(doorU + s * (doorW / 2 + 0.06), 0, d / 2 + 0.08, 0.12, 2.36, 0.12, "trim");
  f.box(doorU, 2.3, d / 2 + 0.08, doorW + 0.24, 0.13, 0.12, "trim");
  if (!o.open) {
    f.box(doorU, 0.02, d / 2 - 0.06, doorW - 0.04, 2.26, 0.07, "planks");
    for (const [y, t] of [[0.28, 0.7], [1.18, 0.85]]) f.box(doorU, y, d / 2 - 0.01, doorW - 0.3, t, 0.025, "wood");
    f.put(new THREE.SphereGeometry(0.045, 10, 8), "brass", doorU + doorW * 0.34, 1.05, d / 2 + 0.03);
    f.collide(-w / 2 - 0.1, w / 2 + 0.1, -d / 2 - 0.1, d / 2 + 0.1, H);
  } else {
    f.box(0, -0.17, 0, w, 0.2, d, "wood");
    f.box(0, H, 0, w, 0.08, d, "planks");
    f.collide(-w / 2, doorU - doorW / 2, d / 2 - 0.12, d / 2 + 0.12);
    f.collide(doorU + doorW / 2, w / 2, d / 2 - 0.12, d / 2 + 0.12);
    f.collide(-w / 2, w / 2, -d / 2 - 0.12, -d / 2 + 0.12);
    for (const s of [-1, 1]) f.collide((s * w) / 2 - 0.12, (s * w) / 2 + 0.12, -d / 2, d / 2);
  }
  gable(f, w, d, H, rise, o.roof ?? "shingle", o.wall);
  if (o.porch) porch(f, Math.min(w, 8), d / 2 + 0.1, doorU);
  if (o.chimney ?? rnd() < 0.7) {
    const cu = w * 0.3;
    f.box(cu, H, -d * 0.18, 0.62, rise + 0.45, 0.62, "brick");
    f.box(cu, H + rise + 0.45, -d * 0.18, 0.8, 0.12, 0.8, "stone");
    for (const du of [-0.14, 0.14]) f.put(new THREE.CylinderGeometry(0.09, 0.11, 0.34, 8), "rust", cu + du, H + rise + 0.72, -d * 0.18);
  }
  // downspout, meter box, air conditioner and their cables
  f.put(new THREE.CylinderGeometry(0.045, 0.045, H, 8), "rust", w / 2 + 0.14, H / 2, d / 2 + 0.16);
  f.box(w / 2 + 0.16, 1.2, d * 0.2, 0.14, 0.5, 0.36, "steel");
  f.put(new THREE.CylinderGeometry(0.014, 0.014, H - 1.6, 5), "rubber", w / 2 + 0.17, 1.7 + (H - 1.6) / 2, d * 0.2);
  f.box(-w / 2 - 0.32, 0.45 + (o.floors - 1) * 1.6, -d * 0.15, 0.42, 0.52, 0.78, "trim");
  f.put(new THREE.TorusGeometry(0.19, 0.02, 6, 16).rotateY(Math.PI / 2), "rubber", -w / 2 - 0.54, 0.71 + (o.floors - 1) * 1.6, -d * 0.15);
  for (let k = 0; k < (o.ivy ?? 0); k++) {
    const side = k % 3, iw = 2 + rnd() * 2.4, ih = 1.6 + rnd() * (H - 1.2);
    const u = side === 0 ? (w / 2 - iw / 2) * (k % 2 ? 1 : -1) : (rnd() - 0.5) * Math.max(0, d - iw);
    const turn = side === 0 ? 0 : side === 1 ? Math.PI / 2 : -Math.PI / 2;
    const [x, zz] = frame(z, cx, cz, ry + turn).world(u, (side === 0 ? d / 2 : w / 2) + 0.17);
    ivy(z, x + z.origin[0], 0, zz + z.origin[1], iw, ih, ry + turn);
  }
  return { f, H, doorU };
}

/** parish church: steep nave, buttresses, lancet windows and a bell tower with spire */
export function church(z: Zone, cx: number, cz: number, ry: number) {
  const f = frame(z, cx, cz, ry);
  const w = 9, d = 13, H = 5.6;
  for (const turn of [0, Math.PI]) wall(frame(z, cx, cz, ry + turn), w, H, d / 2, [], "stone", false);
  for (const s of [-1, 1]) {
    const face = frame(z, cx, cz, ry + (s * Math.PI) / 2);
    const holes = [-4, -1.3, 1.4, 4.1].map((u) => ({ u0: u - 0.4, u1: u + 0.4, y0: 1.4, y1: 4 }));
    wall(face, d, H, w / 2, holes, "stone", false);
    for (const h of holes) {
      windowUnit(face, w / 2, h, rnd() < 0.5 ? 1 : 0);
      face.put(new THREE.ConeGeometry(0.56, 0.75, 4).scale(1, 1, 0.3), "trim", (h.u0 + h.u1) / 2, 4.4, w / 2 + 0.08);
    }
    for (const u of [-6, -2.65, 0.05, 2.75, 6]) {
      face.box(u, 0, w / 2 + 0.3, 0.42, 3.4, 0.5, "stone");
      face.box(u, 3.3, w / 2 + 0.2, 0.42, 1.1, 0.34, "stone", 0.25);
    }
  }
  f.collide(-w / 2 - 0.5, w / 2 + 0.5, -d / 2, d / 2, H);
  gable(frame(z, cx, cz, ry + Math.PI / 2), d, w, H, 3.6, "slate", "stone");
  const tv = d / 2 + 1.5;
  f.box(0, 0, tv, 3.6, 10.4, 3.2, "stone");
  f.collide(-1.9, 1.9, tv - 1.7, tv + 1.7, 10);
  for (const y of [3.6, 7.4, 10.4]) f.box(0, y, tv, 3.95, 0.22, 3.55, "trim");
  for (const s of [-1, 1]) for (const e of [-1, 1]) f.box(s * 1.82, 0, tv + e * 1.62, 0.36, 7.4, 0.36, "stone");
  for (const du of [-0.55, 0.55]) f.box(du, 8, tv + 1.6, 0.7, 1.9, 0.1, "dark");
  for (let y = 8.1; y < 9.8; y += 0.26) f.box(0, y, tv + 1.68, 1.9, 0.07, 0.12, "planks", 0.5);
  f.box(0, 0, tv + 1.62, 1.6, 2.6, 0.12, "planks");
  f.put(new THREE.TorusGeometry(0.85, 0.14, 8, 20, Math.PI), "trim", 0, 2.55, tv + 1.66);
  f.put(new THREE.CircleGeometry(0.62, 20), "pane", 0, 5.4, tv + 1.62);
  f.put(new THREE.TorusGeometry(0.66, 0.1, 6, 20), "trim", 0, 5.4, tv + 1.64);
  f.put(new THREE.ConeGeometry(2.45, 5.2, 8), "slate", 0, 13.2, tv);
  f.box(0, 15.6, tv, 0.09, 1.3, 0.09, "steel");
  f.box(0, 16.35, tv, 0.6, 0.09, 0.09, "steel");
  for (let k = 0; k < 4; k++) {
    const [x, zz] = f.world(k < 2 ? -w / 2 - 0.62 : w / 2 + 0.62, -4 + (k % 2) * 5.4);
    ivy(z, x, 0, zz, 2.6, 3 + rnd() * 2, ry + (k < 2 ? -Math.PI / 2 : Math.PI / 2));
  }
}

// ------------------------------------------------------------------ street furniture
type Section = [x: number, half: number, low: number, belt: number, roofHalf: number, roof: number];
/** loft through octagonal cross sections: sill, flank, belt line, roof rail */
const loft = (sections: Section[]) => {
  const rings = sections.map(([x, h, lo, belt, rh, top]) => [
    [x, lo, -h * 0.86], [x, lo + 0.16, -h], [x, belt, -h * 0.97], [x, top, -rh], [x, top, rh], [x, belt, h * 0.97], [x, lo + 0.16, h], [x, lo, h * 0.86],
  ]);
  const pos: number[] = [], uv: number[] = [];
  const tri = (...p: number[][]) => { for (const q of p) { pos.push(q[0], q[1], q[2]); uv.push(q[0] * 0.5, (q[1] + q[2]) * 0.5); } };
  for (let i = 0; i + 1 < rings.length; i++)
    for (let k = 0; k < 8; k++) {
      const a = rings[i][k], b = rings[i + 1][k], c = rings[i + 1][(k + 1) % 8], d = rings[i][(k + 1) % 8];
      tri(a, c, b); tri(a, d, c);
    }
  const first = rings[0], last = rings[rings.length - 1];
  for (let k = 1; k < 7; k++) { tri(first[0], first[k], first[k + 1]); tri(last[0], last[k + 1], last[k]); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return toCreasedNormals(g, Math.PI / 4.2);
};
/** abandoned vehicle with curved panels, glasshouse and pillars, arches and flat tyres */
export function vehicle(z: Zone, x: number, zz: number, ry: number, paint: string, kind: "sedan" | "wagon" | "pickup") {
  const p = (g: THREE.BufferGeometry, mat: string, u: number, y: number, v: number) => {
    z.add(g, mat, x + u * Math.cos(ry) + v * Math.sin(ry), y, zz - u * Math.sin(ry) + v * Math.cos(ry), ry);
  };
  p(loft([[-2.24, 0.6, 0.5, 0.68, 0.5, 0.74], [-2.18, 0.76, 0.4, 0.78, 0.66, 0.87], [-2.0, 0.85, 0.34, 0.86, 0.75, 0.96], [-1.45, 0.9, 0.3, 0.93, 0.79, 1.02], [-0.3, 0.91, 0.3, 0.92, 0.82, 1.0], [0.9, 0.9, 0.3, 0.93, 0.8, 1.02], [1.5, 0.89, 0.31, 0.88, 0.77, 0.99], [1.95, 0.84, 0.35, 0.8, 0.69, 0.9], [2.16, 0.74, 0.42, 0.71, 0.6, 0.8], [2.24, 0.58, 0.5, 0.62, 0.46, 0.68]]), paint, 0, 0, 0);
  const back = kind === "wagon" ? -2.05 : kind === "pickup" ? -0.45 : -1.45;
  const front = 1.0;
  p(loft([[back, 0.8, 0.96, 1.02, 0.7, 1.08], [back + 0.13, 0.82, 0.96, 1.04, 0.69, 1.35], [back + 0.32, 0.83, 0.96, 1.05, 0.66, 1.52], [(back + front) / 2, 0.84, 0.96, 1.05, 0.67, 1.56], [front - 0.62, 0.82, 0.96, 1.05, 0.66, 1.52], [front - 0.3, 0.81, 0.96, 1.04, 0.69, 1.33], [front, 0.8, 0.96, 1.02, 0.72, 1.08]]), "pane", 0, 0, 0);
  p(loft([[back + 0.24, 0.66, 1.5, 1.52, 0.6, 1.56], [front - 0.58, 0.66, 1.51, 1.53, 0.6, 1.58]]), paint, 0, 0, 0);
  for (const s of [-1, 1]) {
    for (const u of [back + 0.34, (back + front) / 2 - 0.1, front - 0.66]) p(new THREE.BoxGeometry(0.09, 0.56, 0.05).rotateX(s * -0.27), paint, u, 1.29, s * 0.75);
    for (const u of [-1.45, 1.42]) {
      p(new THREE.TorusGeometry(0.43, 0.055, 6, 14, Math.PI), "rubber", u, 0.36, s * 0.9);
      p(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 18).rotateX(Math.PI / 2).scale(1, 0.9, 1), "rubber", u, 0.3, s * 0.82);
      p(new THREE.CylinderGeometry(0.19, 0.19, 0.27, 12).rotateX(Math.PI / 2), "rust", u, 0.3, s * 0.82);
    }
    p(new THREE.BoxGeometry(0.16, 0.12, 0.3), "rubber", front - 0.08, 1.05, s * 1.0);
    p(new THREE.BoxGeometry(0.05, 0.11, 0.3), "pane", 2.23, 0.68, s * 0.45);
    p(new THREE.BoxGeometry(0.05, 0.14, 0.24), "red", -2.22, 0.68, s * 0.5);
    p(new THREE.BoxGeometry(0.02, 0.6, 0.012), "dark", 0.05, 0.66, s * 0.905);
  }
  if (kind === "pickup") for (const [u, v, w, d] of [[-1.3, 0.8, 1.75, 0.09], [-1.3, -0.8, 1.75, 0.09], [-2.14, 0, 0.09, 1.66]]) p(new THREE.BoxGeometry(w, 0.42, d), paint, u, 1.17, v);
  for (const u of [-2.26, 2.26]) p(new THREE.BoxGeometry(0.14, 0.14, 1.7), "rust", u, 0.48, 0);
  const c = Math.abs(Math.cos(ry)), sn = Math.abs(Math.sin(ry));
  const hx = c * 2.25 + sn * 0.98, hz = sn * 2.25 + c * 0.98;
  z.collide(x - hx, x + hx, zz - hz, zz + hz, 1.5);
}

/** timber poles with crossarms; wires sag between neighbours */
export function utilityPoles(z: Zone, points: [number, number][]) {
  points.forEach(([x, zz], i) => {
    z.add(new THREE.CylinderGeometry(0.11, 0.16, 8, 9), "bark", x, 4, zz);
    z.add(new THREE.BoxGeometry(1.6, 0.12, 0.12), "bark", x, 7.5, zz);
    z.collide(x - 0.16, x + 0.16, zz - 0.16, zz + 0.16);
    const n = points[i + 1];
    if (!n) return;
    for (const off of [-0.65, 0.65]) {
      const a = new THREE.Vector3(x + off, 7.6, zz), b = new THREE.Vector3(n[0] + off, 7.6, n[1]);
      const mid = a.clone().add(b).multiplyScalar(0.5);
      mid.y -= 0.9 + rnd() * 0.7;
      z.add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 14, 0.012, 3), "rubber");
    }
  });
}
export function hydrant(z: Zone, x: number, zz: number) {
  z.add(new THREE.CylinderGeometry(0.16, 0.19, 0.62, 12), "red", x, 0.31, zz);
  z.add(new THREE.SphereGeometry(0.17, 12, 6, 0, 6.3, 0, 1.57), "red", x, 0.62, zz);
  z.add(new THREE.CylinderGeometry(0.075, 0.075, 0.46, 8).rotateZ(Math.PI / 2), "rust", x, 0.42, zz);
  z.add(new THREE.CylinderGeometry(0.24, 0.24, 0.07, 12), "rust", x, 0.04, zz);
  z.collide(x - 0.2, x + 0.2, zz - 0.2, zz + 0.2, 0.8);
}
export function mailbox(z: Zone, x: number, zz: number, ry: number) {
  z.add(new THREE.BoxGeometry(0.1, 1.05, 0.1), "bark", x, 0.52, zz, 0, 0, (rnd() - 0.5) * 0.25);
  z.add(new THREE.CylinderGeometry(0.15, 0.15, 0.45, 12).rotateZ(Math.PI / 2), "rust", x, 1.1, zz, ry);
  z.add(new THREE.BoxGeometry(0.03, 0.24, 0.02), "red", x, 1.32, zz, ry);
}
/** weathered picket run with missing and leaning slats */
export function fence(z: Zone, x0: number, z0: number, x1: number, z1: number, solid = true) {
  const len = Math.hypot(x1 - x0, z1 - z0), along = Math.abs(x1 - x0) >= Math.abs(z1 - z0);
  for (let t = 0.1; t < len; t += 0.21) {
    if (rnd() < 0.16) continue;
    const k = t / len, x = x0 + (x1 - x0) * k, zz = z0 + (z1 - z0) * k, h = 0.85 + rnd() * 0.18;
    z.add(new THREE.BoxGeometry(along ? 0.11 : 0.03, h, along ? 0.03 : 0.11), "planks", x, h / 2, zz, 0, along ? 0 : (rnd() - 0.5) * 0.14, along ? (rnd() - 0.5) * 0.14 : 0);
  }
  for (const y of [0.28, 0.68]) z.box((x0 + x1) / 2, y, (z0 + z1) / 2, along ? len : 0.05, 0.08, along ? 0.05 : len, "planks");
  if (solid) z.collide(Math.min(x0, x1) - 0.06, Math.max(x0, x1) + 0.06, Math.min(z0, z1) - 0.06, Math.max(z0, z1) + 0.06, 1.1);
}
export function rubbish(z: Zone, x: number, zz: number) {
  for (let i = 0; i < 4; i++) z.add(new THREE.IcosahedronGeometry(0.2 + rnd() * 0.14, 1).scale(1, 0.72, 1), "rubber", x + (rnd() - 0.5) * 0.9, 0.15, zz + (rnd() - 0.5) * 0.9, rnd() * 6);
  for (let i = 0; i < 6; i++) z.add(new THREE.BoxGeometry(0.05 + rnd() * 0.9, 0.04, 0.1), "planks", x + (rnd() - 0.5) * 1.8, 0.04 + rnd() * 0.05, zz + (rnd() - 0.5) * 1.8, rnd() * 6);
}

/**
 * Hollow Creek as ONE continuous world: town entrance, square, Willow Row, gas station, school and
 * water plant are physically connected. Nothing here moves the player; "districts" only tell the story,
 * the encounter director and the HUD where she currently is.
 */
import * as THREE from "three";
import type { Hide, Zone, ZoneDef } from "./kit";
import type { Zone3 } from "./story";
import { buildGas, buildSchool, buildWater, litter } from "./zones-town";
import * as A from "./architecture";
import { Flora, grow, pushPlants, reseed, rnd, type Planting } from "./nature";
import { Atmosphere, Puddles } from "./atmosphere";
import { pbr, textureSize } from "./kit";

export const OUTDOOR = ["town", "residential", "gas", "school", "water"] as const;
export type District = (typeof OUTDOOR)[number];
export const isOutdoor = (z: Zone3): z is District => (OUTDOOR as readonly string[]).includes(z);

/** what co-op compares: every outdoor district is the same physical place */
export const placeOf = (z: Zone3): Zone3 => (isOutdoor(z) ? "town" : z);

type Rect = [x0: number, x1: number, z0: number, z1: number];
const inside = (r: Rect, x: number, z: number, pad = 0) => x > r[0] - pad && x < r[1] + pad && z > r[2] - pad && z < r[3] + pad;

/** where feet can go */
const WALK: Rect[] = [
  [-30, 30, -30, 30], // square
  [-99, -30, -16, 22], // Willow Row
  [30, 79, -25, 18], // gas station
  [-16, 16, 30, 80], // road into town
  [-14, 14, -66, -30], // north road
  [14, 30, -58, -42], // school approach
  [30, 66, -64, -36], // school
  [-16, 16, -98, -66], // water plant
];
const BOUNDS: Rect = [-102, 82, -101, 83];
const ROADS: Rect[] = [[-3.6, 3.6, -66, 80], [-99, 30, -0.2, 6.2], [3.6, 70, -7, -0.4], [3.6, 30, -52.2, -47.8]];
const INDOOR: Rect[] = [[30, 66, -64, -36], [-16, 16, -98, -66], [49, 63, -17, -9]];

export function districtAt(x: number, z: number): District {
  if (inside(WALK[6], x, z, 0.3)) return "school";
  if (z < -62 && Math.abs(x) < 17) return "water";
  if (x < -31) return "residential";
  if (x > 32 && z > -28) return "gas";
  return "town";
}

interface DistrictInfo { routes: [number, number][][]; spawns: Record<string, [number, number, number]> }
export interface Body { x: number; z: number; moving: boolean; size?: number }

export class Hollow {
  flora!: Flora;
  air!: Atmosphere;
  puddles!: Puddles;
  districts = {} as Record<District, DistrictInfo>;

  update(time: number, dt: number, eye: THREE.Vector3, bodies: Body[], quality: number) {
    pushPlants(time, bodies);
    this.air.update(time, eye);
    this.puddles.update(time, dt, eye);
    this.flora.cull(eye, quality);
  }
}

function build(z: Zone) {
  const w = new Hollow();
  z.hollow = w;
  reseed(4471);
  z.look = { sky: 0x04070c, fog: 0x0b1117, density: 0.026, hemiSky: 0x7690b8, hemiGround: 0x25241a, hemi: 1.45, sun: 1, sunColor: 0x9db6e4, exposure: 1.36, outdoor: true };
  z.bounds = [...BOUNDS];
  const blocked: Rect[] = [...INDOOR, [-13.8, -8.2, 65.5, 81]];
  const trees: { pine: Planting["pine"]; broad: Planting["broad"]; dead: Planting["dead"]; bush: Planting["bush"] } = { pine: [], broad: [], dead: [], bush: [] };
  const tree = (kind: "pine" | "broad" | "dead", x: number, zz: number, s = 0.8 + rnd() * 0.4) => {
    trees[kind].push([x, zz, s, rnd() * 6.28]);
    z.collide(x - 0.28 * s, x + 0.28 * s, zz - 0.28 * s, zz + 0.28 * s);
  };
  const home = (x: number, zz: number, ry: number, o: A.House) => {
    A.house(z, x, zz, ry, o);
    const turned = Math.abs(Math.sin(ry)) > 0.5;
    const hw = (turned ? o.d : o.w) / 2 + 0.3, hd = (turned ? o.w : o.d) / 2 + 0.3;
    blocked.push([x - hw, x + hw, zz - hd, zz + hd]);
  };
  const spawns = (d: District, list: DistrictInfo["spawns"], routes: DistrictInfo["routes"]) => (w.districts[d] = { spawns: list, routes });

  // ---------------- ground and roads
  z.box(-10, -0.22, -9, 200, 0.2, 200, "soil");
  for (const [x0, x1, z0, z1] of ROADS) z.box((x0 + x1) / 2, -0.19 - rnd() * 0.002, (z0 + z1) / 2, x1 - x0, 0.2, z1 - z0, "wetroad");
  for (let k = -62; k < 78; k += 3.4) if (rnd() > 0.3) z.box(0, 0.012, k, 0.11, 0.004, 1.3, "trim");
  // broken sidewalk slabs, heaved by roots
  for (const side of [-4.6, 4.6]) for (let k = -28; k < 76; k += 1.5) if (rnd() > 0.2 && !(k > -9 && k < 8)) z.add(new THREE.BoxGeometry(1.5, 0.09, 1.42), "stone", side + (rnd() - 0.5) * 0.15, 0.01, k, (rnd() - 0.5) * 0.08, (rnd() - 0.5) * 0.05, (rnd() - 0.5) * 0.07);
  for (let x = -96; x < -32; x += 1.5) for (const side of [-1.2, 7.2]) if (rnd() > 0.25) z.add(new THREE.BoxGeometry(1.42, 0.09, 1.3), "stone", x, 0.01, side, (rnd() - 0.5) * 0.07, (rnd() - 0.5) * 0.05);

  // ---------------- town square
  z.add(new THREE.TorusGeometry(2.4, 0.3, 12, 40).rotateX(Math.PI / 2), "stone", -9, 0.42, 9);
  z.add(new THREE.CylinderGeometry(2.45, 2.65, 0.4, 36, 1, true), "stone", -9, 0.2, 9);
  z.collide(-11.4, -6.6, 6.6, 11.4, 0.7);
  z.add(new THREE.LatheGeometry([[0.55, 0], [0.3, 0.3], [0.2, 1.1], [0.42, 1.5], [0.18, 1.7], [1.0, 1.95], [1.05, 2.1], [0.1, 2.05], [0.12, 2.6], [0, 2.75]].map(([r, y]) => new THREE.Vector2(r, y)), 24), "stone", -9, 0, 9);
  blocked.push([-11.8, -6.2, 6.2, 11.8]);
  // radio table
  z.box(-5.6, 0.72, 10, 1.1, 0.06, 0.7, "planks", true);
  for (const [dx, dz] of [[-0.5, -0.3], [0.5, -0.3], [-0.5, 0.3], [0.5, 0.3]]) z.box(-5.6 + dx, 0, 10 + dz, 0.06, 0.72, 0.06, "planks");
  z.box(-5.6, 0.78, 10, 0.46, 0.26, 0.18, "rust");
  z.box(-5.72, 0.86, 10.095, 0.12, 0.08, 0.01, "lit");
  z.pipe([-5.42, 1.04, 10], [-5.2, 1.6, 10], 0.008, "steel");
  z.act("t_radio", -5.6, 0.95, 10);
  z.lamp(-5.7, 1.3, 10.4, 0xffb56a, 1.6, 4, true, false);
  A.church(z, -19, -18, 0);
  blocked.push([-25, -13, -25, -6.6]);
  z.sign("NHÀ THỜ THÁNH AUBREY", -19, 3.3, -7.82, 0, 2.8, 0.45);
  home(17, -17, 0, { w: 12, d: 8, floors: 2, wall: "sidingA", roof: "slate", rise: 2.3, ivy: 4, boards: true, porch: false });
  z.sign("PHÒNG KHÁM HOLLOW CREEK", 19.5, 2.62, -12.75, 0, 3.6, 0.45, "#b8b8ac", "#5a1a16");
  home(20, 17, Math.PI, { w: 9, d: 8, floors: 1, wall: "brick", boards: false, porch: true, ivy: 2 });
  z.sign("TẠP HOÁ CÔ MAI", 20, 2.85, 10.55, Math.PI, 3, 0.45);
  home(-20, 20, Math.PI, { w: 10, d: 8, floors: 2, wall: "sidingB", porch: true, lit: true, ivy: 2 });
  z.lamp(-18, 4.4, 14.8, 0xffa04a, 3, 9, true, false);
  // notice board
  for (const dx of [-0.7, 0.7]) z.box(6.2 + dx, 0, 6.2, 0.1, 2.2, 0.1, "planks", true);
  z.box(6.2, 1.25, 6.2, 1.5, 0.95, 0.08, "planks");
  z.add(new THREE.BoxGeometry(1.8, 0.08, 0.5), "shingle", 6.2, 2.3, 6.2, 0, 0.2);
  z.sign("THÔNG BÁO SƠ TÁN\nRời thị trấn trước 6 giờ\n— Viện St. Aubrey —", 6.2, 1.72, 6.25, 0, 1.4, 0.85);
  z.act("t_notice", 6.2, 1.6, 6.4);
  for (const [x, zz, label, ry] of [[-6.5, -0.9, "← PHỐ LIỄU", 0], [6.5, 6.9, "TRẠM XĂNG →", 0], [5, -44, "TRƯỜNG TIỂU HỌC →", 0]] as [number, number, string, number][]) {
    z.box(x, 0, zz, 0.1, 2.3, 0.1, "rust", true);
    z.sign(label, x, 2.1, zz + 0.07, ry, 1.7, 0.42, "#2d4a3c", "#c8c4b4");
  }
  if (z.prop("painted_wooden_bench", -13, 5, 0.3)) z.collide(-13.8, -12.2, 4.7, 5.3, 0.8);
  z.prop("painted_wooden_bench", -4.5, 14, -2.2);
  A.utilityPoles(z, [[5.4, 76], [5.4, 58], [5.4, 40], [5.4, 22], [5.4, 4], [5.4, -18], [5.4, -40], [5.4, -60]]);
  A.utilityPoles(z, [[-92, -1.8], [-74, -1.8], [-56, -1.8], [-38, -1.8], [-20, -1.8]]);
  A.vehicle(z, -2.2, 17, 1.75, "paintgreen", "sedan");
  A.vehicle(z, 11, -4.5, 0.15, "red", "wagon");
  A.vehicle(z, -14, -2.8, 3.35, "sidingD", "pickup");
  A.hydrant(z, 4.4, 9);
  A.hydrant(z, -44, -0.8);
  A.rubbish(z, 13, 11);
  A.rubbish(z, -12, -6);
  A.rubbish(z, -60, 7.5);
  for (const [x, zz, dead] of [[-4.8, -20, 1], [4.9, 26, 1], [-4.8, 44, 0]] as [number, number, number][]) {
    if (!z.prop("street_lamp_01", x, zz)) z.cylinder(x, 0, zz, 0.08, 4, "rust");
    z.collide(x - 0.15, x + 0.15, zz - 0.15, zz + 0.15);
    if (!dead) z.lamp(x, 3.6, zz, 0xffc884, 6, 12, true, false);
  }
  for (const [kind, x, zz] of [["broad", -13, 17], ["dead", 12, 5], ["pine", 25, -27], ["pine", 27, 2], ["broad", -27, -3], ["pine", -27, 9], ["broad", 10, 24], ["dead", -10, -26], ["pine", 27, 27], ["pine", -28, 28], ["broad", 24, 7]] as ["pine" | "broad" | "dead", number, number][]) tree(kind, x, zz);
  litter(z, -26, 26, -26, 26, 120);
  spawns("town", { start: [0, 56, 0], drain: [-11, 71.6, 0], from_res: [-27, 3, -Math.PI / 2], from_gas: [27, -3, Math.PI / 2], from_school: [8, -50, Math.PI / 2], from_water: [0, -58, Math.PI] }, [[[-12, -4], [12, -4], [14, 12], [-14, 2]]]);

  // ---------------- the road in
  z.sign("HOLLOW CREEK\nDân số 412", -6.6, 1.7, 52.06, 0, 2.6, 1.2, "#2a3b30", "#c9c4ae");
  for (const dx of [-1.1, 1.1]) z.box(-6.6 + dx, 0, 52, 0.14, 2.4, 0.14, "planks", true);
  A.vehicle(z, 2.2, 62, 1.35, "sidingD", "wagon");
  home(-11, 40, Math.PI / 2, { w: 7, d: 6, floors: 1, wall: "sidingC", porch: true, ivy: 3 });
  A.fence(z, -6.6, 33, -6.6, 49);
  for (const [kind, x, zz] of [["pine", -9, 58], ["pine", 9, 66], ["broad", 10, 46], ["pine", 12, 34], ["broad", 8, 76], ["pine", 9, 55]] as ["pine" | "broad" | "dead", number, number][]) tree(kind, x, zz);

  // ---------------- the storm drain that empties beside the road (where the True ending washes up)
  const concrete = z.own(pbr("stone").clone());
  concrete.side = THREE.DoubleSide;
  for (let k = 0; k < 6; k++) {
    const ring = new THREE.Mesh(z.own(new THREE.CylinderGeometry(2.5, 2.5, 2.26, 22, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2)), concrete);
    ring.position.set(-11, 0, 67.2 + k * 2.32);
    ring.castShadow = ring.receiveShadow = true;
    z.group.add(ring);
    z.add(new THREE.TorusGeometry(2.56, 0.13, 8, 24, Math.PI), "rust", -11, 0, 66.1 + k * 2.32);
  }
  z.box(-11, 0, 80, 5.4, 2.8, 0.4, "stone", true);
  z.collide(-13.8, -13.3, 66, 80);
  z.collide(-8.7, -8.2, 66, 80);
  z.pool(-11.7, -10.3, 61, 79.6, 0.05);
  const flotsam = Array.from({ length: 7 }, () => z.mesh(new THREE.BoxGeometry(0.1 + rnd() * 0.5, 0.05, 0.08), "planks", -11 + (rnd() - 0.5), 0.07, 66 + rnd() * 13));
  z.tick.push((dt, t) => {
    flotsam.forEach((m, i) => {
      m.position.z -= dt * (0.35 + i * 0.04);
      m.rotation.y += dt * 0.2;
      m.position.y = 0.07 + Math.sin(t * 2 + i) * 0.012;
      if (m.position.z < 61.5) m.position.z = 79;
    });
  });
  z.lamp(-11, 2.2, 72, 0x8fb4d8, 2.6, 7, true, false);

  // ---------------- Willow Row
  const row: [number, number, number, A.House][] = [
    [-39, -10, 0, { w: 8, d: 7, floors: 2, wall: "sidingB", porch: true, ivy: 3 }],
    [-52, -10, 0, { w: 9, d: 6.5, floors: 1, wall: "sidingD", porch: true, rise: 2.3, ivy: 2 }],
    [-65, -10.5, 0, { w: 7.5, d: 7, floors: 2, wall: "sidingC", roof: "slate", rise: 2.5, lit: true, porch: true }],
    [-77, -9.5, 0, { w: 8, d: 6, floors: 1, wall: "brick", boards: false, ivy: 4 }],
    [-38, 15.5, Math.PI, { w: 7, d: 7, floors: 1, wall: "sidingA", roof: "slate", porch: true, ivy: 2 }],
    [-66, 15.5, Math.PI, { w: 9, d: 7, floors: 2, wall: "sidingA", porch: true, ivy: 4 }],
    [-80, 15, Math.PI, { w: 8, d: 6, floors: 1, wall: "sidingB", rise: 2.6, porch: true }],
    [-93, 14, Math.PI, { w: 8, d: 7, floors: 2, wall: "sidingD", ivy: 3 }],
  ];
  for (const [x, zz, ry, o] of row) home(x, zz, ry, o);
  z.lamp(-65, 4.6, -5.6, 0xffa04a, 3, 9, true, false);
  // house 4 stands open
  home(-52, 14, Math.PI, { w: 8, d: 7, floors: 1, wall: "sidingB", open: true, chimney: false, ivy: 2 });
  z.box(-49, 0, 16.4, 0.9, 1.85, 0.8, "china", true);
  z.box(-49.47, 1.25, 16.4, 0.02, 0.28, 0.22, "linen");
  z.act("r_note", -49.5, 1.35, 16.4);
  z.prop("dining_table", -53, 14.5, 0, { solid: true });
  z.prop("dining_chair_02", -53.9, 14.5, Math.PI / 2);
  z.box(-52.9, 0.78, 14.5, 0.24, 0.05, 0.3, "wine");
  z.act("r_diary", -52.9, 0.85, 14.5);
  z.box(-55.2, 0, 16.6, 0.6, 0.75, 0.6, "planks", true);
  z.box(-55.2, 0.75, 16.6, 0.22, 0.1, 0.18, "red");
  z.act("r_phone", -55.2, 0.9, 16.6);
  z.lamp(-52, 2.8, 14, 0xffd9a0, 4, 7, true);
  z.sign("NHÀ SỐ 4", -50.3, 2.55, 10.38, Math.PI, 0.8, 0.28);
  // the electrician's garage at the far end
  home(-91, -9, 0, { w: 7, d: 7, floors: 1, wall: "brick", boards: false, open: true, chimney: false, roof: "slate" });
  if (z.prop("metal_office_desk", -91, -11.4, 0)) z.collide(-91.8, -90.2, -11.8, -11);
  z.box(-91, 0.8, -11.4, 0.55, 0.24, 0.28, "red");
  z.act("r_toolbox", -91, 1, -11.2);
  for (let i = 0; i < 9; i++) z.prop("cardboard_box_01", -93.6 + rnd(), -11.6 + rnd() * 3, rnd() * 6, { y: (i % 3) * 0.28 });
  z.sign("ĐIỆN DÂN DỤNG — CHÚ BÌNH", -91, 2.62, -5.3, 0, 3.2, 0.4);
  z.lamp(-91, 2.7, -9, 0xc8e0ff, 3, 7, true);
  A.vehicle(z, -72, 1.6, 0.25, "paint", "sedan");
  A.vehicle(z, -57, 4.6, -0.1, "red", "pickup");
  A.vehicle(z, -84, -4.6, 1.5, "sidingD", "wagon");
  for (const x of [-42, -55, -68, -80]) A.mailbox(z, x + 2, -1.9, Math.PI / 2);
  for (const x of [-35, -62, -76, -89]) A.mailbox(z, x, 8.1, Math.PI / 2);
  for (const [x0, x1] of [[-46, -43], [-61, -57], [-73, -68]]) { A.fence(z, x0, -5, x1, -5); A.fence(z, x0, 10, x1, 10); }
  for (const [kind, x, zz] of [["pine", -45.5, -12], ["broad", -58.5, -13], ["pine", -71, -12], ["dead", -84, -13], ["pine", -45, 17], ["broad", -59.5, 18], ["pine", -73, 19], ["pine", -86.5, 18], ["broad", -33, -12], ["pine", -97, 3], ["dead", -46, 9.5]] as ["pine" | "broad" | "dead", number, number][]) tree(kind, x, zz);
  litter(z, -96, -32, -3, 9, 120);
  z.hides.push({ pos: new THREE.Vector3(-61, 0, -6.6), exit: new THREE.Vector3(-61, 0, -3), yaw: Math.PI });
  spawns("residential", { from_town: [-33, 3, Math.PI / 2] }, [[[-84, 3], [-70, 5], [-42, 2], [-70, 0]]]);

  // ---------------- gas station
  z.origin = [56, -4];
  buildGas(z);
  z.origin = [0, 0];
  for (const u of [49, 63]) z.box(u, 3.7, -13, 0.3, 0.45, 8.4, "trim");
  z.box(56, 3.7, -8.8, 14.4, 0.45, 0.2, "trim");
  z.box(56, 3.7, -17.2, 14.4, 0.45, 0.2, "trim");
  // canopy fascia, shop signage, window mullions and roof plant so the station reads as a building
  for (const [x, zz, ww, dd] of [[56, 6.6, 17.4, 0.18], [56, -3.4, 17.4, 0.18], [47.4, 1.6, 0.18, 10.2], [64.6, 1.6, 0.18, 10.2]]) {
    z.box(x, 4.32, zz, ww, 0.16, dd, "trim");
    z.box(x, 4.95, zz, ww, 0.14, dd, "rust");
  }
  for (let x = 49.5; x < 63; x += 1.4) z.box(x, 4.3, 1.6, 0.1, 0.12, 9.8, "rust");
  for (let x = 49.6; x < 63; x += 0.7) if (Math.abs(x - 56) > 1.6) z.box(x, 1.02, -8.94, 0.05, 2.3, 0.05, "rust");
  for (const x of [51.7, 60.3]) { z.box(x, 2.2, -8.93, 4.6, 0.07, 0.07, "trim"); z.box(x, 0.95, -8.9, 5.4, 0.1, 0.22, "trim"); }
  z.box(56, 2.75, -8.6, 14.8, 0.1, 1.2, "shingle");
  z.sign("CỬA HÀNG TIỆN LỢI", 56, 3.25, -8.9, 0, 4.6, 0.45, "#7c2a20", "#e6dcc2");
  for (const [x, zz] of [[52, -14], [59, -12]]) { z.box(x, 3.9, zz, 1.6, 0.8, 1.2, "steel"); z.cylinder(x + 1.3, 3.9, zz, 0.18, 1.1, "rust"); }
  for (const x of [49.1, 62.9]) for (let y = 0.2; y < 3.4; y += 0.5) z.box(x, y, -12.9, 0.2, 0.08, 8.2, "trim");
  A.vehicle(z, 45, 3, Math.PI / 2, "sidingA", "sedan");
  A.vehicle(z, 66, 9, 0.5, "sidingC", "pickup");
  A.rubbish(z, 47, -14);
  A.hydrant(z, 34, 7);
  for (const [kind, x, zz] of [["pine", 36, -20], ["broad", 76, 13], ["pine", 74, -20], ["dead", 38, 14], ["pine", 77, -6]] as ["pine" | "broad" | "dead", number, number][]) tree(kind, x, zz);
  litter(z, 36, 76, -8, 14, 80);
  z.hides.push({ pos: new THREE.Vector3(61, 0, -15), exit: new THREE.Vector3(59.5, 0, -12), yaw: Math.PI });
  spawns("gas", { from_town: [34, -3, -Math.PI / 2] }, [[[74, -20], [74, 11], [52, 12], [41, -8], [48, -20]]]);

  // ---------------- school: the interior, wrapped in a real facade
  z.origin = [48, -50];
  buildSchool(z);
  const school = { routes: z.routes, hides: z.hides.splice(-2) };
  z.origin = [0, 0];
  const facade = (cx: number, cz: number, ry: number, len: number, depth: number, H: number, door: boolean) => {
    const f = A.frame(z, cx, cz, ry);
    const holes: A.Hole[] = [];
    for (let u = -len / 2 + 2; u < len / 2 - 1; u += 3.4) if (!door || Math.abs(u) > 2.6) holes.push({ u0: u - 0.7, u1: u + 0.7, y0: 1.1, y1: 2.9 });
    A.wall(f, len + 0.5, H, depth + 0.2, door ? [...holes, { u0: -1.3, u1: 1.3, y0: 0, y1: 2.6 }] : holes, "brick", false);
    for (const h of holes) A.windowUnit(f, depth + 0.2, h, rnd() < 0.35 ? 3 : 0);
    f.box(0, H - 0.2, depth + 0.32, len + 0.7, 0.3, 0.2, "trim");
    for (let u = -len / 2; u <= len / 2; u += len / 4) if (!door || Math.abs(u) > 1.6) f.box(u, 0, depth + 0.38, 0.5, H - 0.2, 0.2, "stone");
  };
  facade(48, -50, -Math.PI / 2, 28, 18, 4.4, true);
  facade(48, -50, Math.PI / 2, 28, 18, 4.4, false);
  facade(48, -50, 0, 36, 14, 4.4, false);
  facade(48, -50, Math.PI, 36, 14, 4.4, false);
  A.gable(A.frame(z, 48, -50, 0), 36.6, 28.6, 4.4, 4, "slate", "brick");
  z.sign("TRƯỜNG TIỂU HỌC HOLLOW CREEK", 29.45, 3.3, -50, -Math.PI / 2, 5, 0.6);
  // electric gate across the approach: a physical barrier that slides open
  for (const [a, b] of [[-58, -51.6], [-48.4, -42]]) {
    for (let k = a; k <= b; k += 0.24) z.box(22, 0, k, 0.05, 2.3, 0.05, "rust");
    z.box(22, 1.9, (a + b) / 2, 0.08, 0.08, b - a, "rust");
    z.collide(21.9, 22.1, a, b, 2.4);
  }
  for (const k of [-51.6, -48.4]) z.box(22, 0, k, 0.4, 2.7, 0.4, "stone", true);
  const bars = new THREE.Group();
  for (let k = -51.3; k < -48.5; k += 0.24) { const b = z.mesh(new THREE.BoxGeometry(0.05, 2.2, 0.05), "rust", 22, 1.1, k); bars.add(b); }
  const rail = z.mesh(new THREE.BoxGeometry(0.08, 0.08, 2.9), "rust", 22, 1.9, -50);
  bars.add(rail);
  z.group.add(bars);
  const gate = z.collide(21.9, 22.1, -51.6, -48.4, 2.4);
  z.tick.push((dt, _t, flags) => {
    bars.position.z += ((flags.gate_school ? 3 : 0) - bars.position.z) * Math.min(1, dt * 1.4);
    gate.off = !!flags.gate_school;
  });
  z.box(21.6, 0.9, -47.9, 0.14, 0.5, 0.34, "steel");
  z.box(21.52, 1.12, -47.9, 0.02, 0.14, 0.2, "screen");
  z.act("t_keypad", 21.4, 1.2, -47.9);
  spawns("school", { from_town: [33, -50, -Math.PI / 2] }, school.routes.map((r) => r.map(([x, zz]) => [x + 48, zz - 50] as [number, number])));
  z.hides.push(...school.hides.map((h: Hide) => ({ ...h, pos: h.pos.clone().add(new THREE.Vector3(48, 0, -50)), exit: h.exit.clone().add(new THREE.Vector3(48, 0, -50)) })));
  for (const [kind, x, zz] of [["pine", 19, -56.5], ["broad", 18, -43.5], ["dead", 27, -56]] as ["pine" | "broad" | "dead", number, number][]) tree(kind, x, zz, 0.7);

  // ---------------- water plant
  z.origin = [0, -80];
  buildWater(z);
  z.origin = [0, 0];
  z.sign("TRẠM XỬ LÝ NƯỚC — HOLLOW CREEK", 0, 4.3, -65.76, 0, 7, 0.7, "#59605c", "#d8d6c8");
  for (const x of [-14.5, -9, -4, 4, 9, 14.5]) {
    z.box(x, 0, -65.75, 0.55, 7.2, 0.35, "stone");
    if (Math.abs(x) > 5) z.pipe([x + 1.2, 0, -65.6], [x + 1.2, 7.4, -65.6], 0.16);
  }
  z.box(0, 7.2, -65.8, 32.6, 0.5, 0.5, "trim");
  for (const x of [-11.5, 11.5]) {
    z.add(new THREE.CylinderGeometry(1.1, 1.4, 9, 16), "brick", x, 11.6, -92);
    z.add(new THREE.CylinderGeometry(2.3, 2.3, 3.2, 20), "rust", x * 1.9, 5.6, -62.5);
    for (const [dx, dz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) z.box(x * 1.9 + dx, 0, -62.5 + dz, 0.2, 4, 0.2, "rust");
  }
  const door = z.mesh(new THREE.BoxGeometry(2.6, 3, 0.16), "rust", 0, 1.5, -66);
  const shut = z.collide(-1.3, 1.3, -66.15, -65.85, 3);
  z.tick.push((dt, _t, flags) => {
    door.position.y += ((flags.water_open ? 4.4 : 1.5) - door.position.y) * Math.min(1, dt * 1.2);
    shut.off = !!flags.water_open;
  });
  z.box(1.85, 1, -65.78, 0.22, 0.36, 0.1, "steel");
  z.box(1.85, 1.22, -65.72, 0.08, 0.05, 0.02, "signal");
  z.act("t_to_water", 1.85, 1.2, -65.5);
  A.vehicle(z, -9, -59, 0.1, "paint", "pickup");
  A.rubbish(z, 8, -63);
  spawns("water", { from_town: [0, -68.5, 0], from_service: [-9, -71.6, Math.PI] }, [[[-6, -70], [6, -70]]]);

  // ---------------- edge of the walkable world: collision, then forest
  const open = (x: number, zz: number) => WALK.some((r) => inside(r, x, zz));
  for (let zz = BOUNDS[2] + 0.5; zz < BOUNDS[3]; zz++) {
    let start: number | null = null;
    for (let x = BOUNDS[0] + 0.5; x <= BOUNDS[1] + 1; x++) {
      const edge = x < BOUNDS[1] && !open(x, zz) && (open(x - 1, zz) || open(x + 1, zz) || open(x, zz - 1) || open(x, zz + 1));
      if (edge && start === null) start = x;
      if (!edge && start !== null) { z.collide(start - 0.5, x - 0.5, zz - 0.5, zz + 0.5); start = null; }
    }
  }
  for (let x = BOUNDS[0] - 8; x < BOUNDS[1] + 8; x += 3.3)
    for (let zz = BOUNDS[2] - 8; zz < BOUNDS[3] + 8; zz += 3.3) {
      const px = x + (rnd() - 0.5) * 2.8, pz = zz + (rnd() - 0.5) * 2.8;
      if (WALK.some((r) => inside(r, px, pz, 1.1)) || !WALK.some((r) => inside(r, px, pz, 17))) continue;
      const r = rnd(), s = 0.75 + rnd() * 0.7;
      (r < 0.74 ? trees.pine : r < 0.9 ? trees.broad : trees.dead).push([px, pz, s, rnd() * 6.28]);
    }
  // thickets along the boundary and against walls
  for (let i = 0; i < 2600 && trees.bush.length < 560; i++) {
    const r = WALK[(rnd() * 6) | 0];
    const x = r[0] - 1.5 + rnd() * (r[1] - r[0] + 3), zz = r[2] - 1.5 + rnd() * (r[3] - r[2] + 3);
    const nearEdge = !WALK.some((q) => inside(q, x, zz, -2.6));
    if (ROADS.some((q) => inside(q, x, zz, 1.6)) || blocked.some((q) => inside(q, x, zz, 0.2))) continue;
    if (nearEdge || blocked.some((q) => inside(q, x, zz, 1.5))) trees.bush.push([x, zz, 0.55 + rnd() * 0.9, rnd() * 6.28]);
  }

  // ---------------- undergrowth reclaiming everything that is not a floor
  const grass: Planting["grass"] = [], seedHeads: Planting["seed"] = [], fern: Planting["fern"] = [];
  const clear = (x: number, zz: number) => blocked.some((q) => inside(q, x, zz, 0.15));
  for (let x = BOUNDS[0]; x < BOUNDS[1]; x += 0.8)
    for (let zz = BOUNDS[2]; zz < BOUNDS[3]; zz += 0.8) {
      const px = x + (rnd() - 0.5), pz = zz + (rnd() - 0.5);
      if (!WALK.some((r) => inside(r, px, pz, 5)) || clear(px, pz)) continue;
      const road = ROADS.some((r) => inside(r, px, pz, -0.15));
      // patchy: thick drifts and bare mud rather than a lawn
      const patch = Math.sin(px * 0.23 + Math.sin(pz * 0.31) * 2) + Math.sin(pz * 0.19 - px * 0.11);
      if (road) { if (rnd() < 0.03) grass.push([px, pz, 0.18 + rnd() * 0.28, rnd() * 6.28]); continue; }
      if (rnd() > 0.68 + patch * 0.3) continue;
      const verge = ROADS.some((r) => inside(r, px, pz, 1.4)) ? 0.6 : 1;
      const k = rnd();
      (k < 0.76 ? grass : k < 0.89 ? seedHeads : fern).push([px, pz, (0.65 + rnd() * 0.8) * verge, rnd() * 6.28]);
    }
  w.flora = new Flora(z);
  grow(w.flora, { grass, seed: seedHeads, fern, ...trees });

  // ---------------- standing water
  w.puddles = new Puddles(z);
  for (const [x, zz, rx, rz] of [[1.4, 50, 1.6, 2.4], [-1.8, 33, 1.2, 1.5], [1.6, 20, 1.3, 2], [-2, 4, 2.2, 1.4], [2.2, -12, 1.2, 2.2], [-1.2, -33, 2, 2.6], [1.5, -54, 1.6, 1.8], [-6, 6, 1.6, 1.1], [-9, 9, 2.15, 2.15], [9, 8, 1.2, 1], [-19, 3, 3, 1.6], [-34, 1.4, 1.8, 1.1], [-47, 4.4, 2.4, 1.3], [-52.4, 8.4, 1.1, 0.9], [-63, 2, 1.6, 1.4], [-77, 3.8, 2.6, 1.5], [-91, -3.5, 1.6, 1.2], [14, -3.5, 2.4, 1.5], [33, -4, 2, 1.8], [50, 4, 2.8, 2], [61, -1, 1.5, 1.2], [13, -50, 2.2, 1.2], [26, -49, 1.5, 1.7], [-3, -63, 2.4, 1.4]]) w.puddles.add(x, zz, rx, rz);
  w.puddles.build();
  w.air = new Atmosphere(z, textureSize.mobile ? 1 : 3);

  z.routes = w.districts.town.routes;
  z.spawns = w.districts.town.spawns;
}

export const HOLLOW: ZoneDef = {
  models: ["street_lamp_01", "painted_wooden_bench", "cardboard_box_01", "dining_table", "dining_chair_02", "metal_office_desk", "drawer_cabinet", "korean_fire_extinguisher_01", "security_camera_01", "pipe_wrench"],
  next: ["service"],
  build,
};

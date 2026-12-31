/** ACT I and the water plant: Hollow Creek above ground. Each area has its own layout and landmarks. */
import * as THREE from "three";
import { type Zone, type ZoneDef } from "./kit";

let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function night(z: Zone, density = 0.028) {
  z.look = { sky: 0x0c121c, fog: 0x111823, density, hemiSky: 0x7f93b8, hemiGround: 0x2a241c, hemi: 1.5, sun: 1, sunColor: 0x9fb4e0, exposure: 1.3, outdoor: true };
  // moon
  const moon = new THREE.Mesh(z.own(new THREE.CircleGeometry(6, 32)), z.own(new THREE.MeshBasicMaterial({ color: 0xd9e3f2, fog: false })));
  moon.position.set(-60, 75, -140);
  moon.lookAt(0, 0, 0);
  z.group.add(moon);
}

/** gabled house with door, windows, chimney and porch; solid footprint */
function house(z: Zone, x: number, zz: number, w: number, d: number, h: number, face: 1 | -1, wall: string, lit = false) {
  z.box(x, 0, zz, w, h, d, wall, true);
  const rise = 1.5;
  const roof = new THREE.BufferGeometry();
  const hw = w / 2 + 0.35, hd = d / 2 + 0.35;
  const P = [[-hw, 0, -hd], [hw, 0, -hd], [hw, 0, hd], [-hw, 0, hd], [-hw, rise, 0], [hw, rise, 0]];
  const F = [0, 4, 5, 0, 5, 1, 3, 2, 5, 3, 5, 4, 0, 3, 4, 1, 5, 2];
  roof.setAttribute("position", new THREE.Float32BufferAttribute(F.flatMap((i) => P[i]), 3));
  roof.setAttribute("uv", new THREE.Float32BufferAttribute(F.flatMap((i) => [P[i][0] * 0.5, (P[i][2] + P[i][1]) * 0.5]), 2));
  roof.computeVertexNormals();
  z.add(roof, "roof", x, h, zz);
  const front = zz + (d / 2 + 0.02) * face;
  z.box(x - w * 0.22, 0, front, 1.1, 2.25, 0.08, "planks");
  z.box(x - w * 0.22 + 0.38, 1.05, front + 0.07 * face, 0.06, 0.06, 0.06, "brass");
  for (const wx of [0.18, 0.36, -0.42]) {
    for (let y = 1; y + 1 < h; y += 2.2) {
      const px = x + w * wx;
      z.box(px, y, front, 0.95, 1.1, 0.05, lit && wx === 0.18 && y === 1 ? "lit" : "window");
      for (const [dx, dy, bw, bh] of [[0, -0.05, 1.12, 0.09], [0, 1.1, 1.12, 0.09], [-0.52, 0, 0.09, 1.1], [0.52, 0, 0.09, 1.1], [0, 0, 0.04, 1.1], [0, 0.55, 0.95, 0.04]])
        z.box(px + dx, y + dy, front + 0.04 * face, bw, bh, 0.06, "white");
    }
  }
  z.box(x + w * 0.3, h, zz, 0.55, rise + 0.5, 0.55, "brick");
  z.box(x - w * 0.22, 0, front + 0.6 * face, 2, 0.12, 1.2, "planks");
  z.box(x - w * 0.22, 2.55, front + 0.55 * face, 2.1, 0.1, 1.2, "roof");
}

/** abandoned saloon car extruded from a side profile, with wheels and glass */
function car(z: Zone, x: number, zz: number, ry: number, mat: string) {
  const s = new THREE.Shape();
  const pts = [[-2.1, 0.35], [-2.1, 0.85], [-1.45, 0.98], [-0.85, 1.45], [0.55, 1.45], [1.25, 0.98], [2.05, 0.82], [2.12, 0.35]];
  s.moveTo(pts[0][0], pts[0][1]);
  for (const [px, py] of pts.slice(1)) s.lineTo(px, py);
  const body = new THREE.ExtrudeGeometry(s, { depth: 1.62, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.09, bevelSegments: 3 });
  body.translate(0, 0, -0.81);
  z.add(body, mat, x, 0, zz, ry);
  const win = new THREE.Shape();
  win.moveTo(-1.25, 1.0); win.lineTo(-0.8, 1.37); win.lineTo(0.5, 1.37); win.lineTo(1.05, 1.0);
  const glass = new THREE.ExtrudeGeometry(win, { depth: 1.83, bevelEnabled: false });
  glass.translate(0, 0, -0.915);
  z.add(glass, "window", x, 0, zz, ry);
  const c = Math.cos(ry), sn = Math.sin(ry);
  for (const [lx, lz] of [[-1.35, 0.8], [1.35, 0.8], [-1.35, -0.8], [1.35, -0.8]]) {
    z.add(new THREE.TorusGeometry(0.25, 0.11, 10, 20), "rubber", x + lx * c + lz * sn, 0.36, zz - lx * sn + lz * c, ry);
    z.add(new THREE.CylinderGeometry(0.17, 0.17, 0.16, 16).rotateX(Math.PI / 2), "steel", x + lx * c + lz * sn, 0.36, zz - lx * sn + lz * c, ry);
  }
  const hx = Math.abs(c) * 2.15 + Math.abs(sn) * 0.95, hz = Math.abs(sn) * 2.15 + Math.abs(c) * 0.95;
  z.collide(x - hx, x + hx, zz - hz, zz + hz, 1.5);
}

/** bare branching tree */
function tree(z: Zone, x: number, zz: number, size = 1) {
  const branch = (from: THREE.Vector3, dir: THREE.Vector3, len: number, r: number, depth: number) => {
    const to = from.clone().addScaledVector(dir, len);
    const g = new THREE.CylinderGeometry(r * 0.62, r, len, depth > 1 ? 8 : 5);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
    const mid = from.clone().add(to).multiplyScalar(0.5);
    z.add(g, "planks", mid.x, mid.y, mid.z);
    if (depth <= 0) return;
    for (let i = 0; i < 3; i++) {
      const d = dir.clone().add(new THREE.Vector3(rnd() - 0.5, rnd() * 0.55 - 0.1, rnd() - 0.5).multiplyScalar(1.5)).normalize();
      branch(from.clone().addScaledVector(dir, len * (0.62 + i * 0.19)), d, len * 0.66, r * 0.48, depth - 1);
    }
  };
  branch(new THREE.Vector3(x, 0, zz), new THREE.Vector3(0, 1, 0), 2.6 * size, 0.2 * size, 3);
  z.collide(x - 0.22, x + 0.22, zz - 0.22, zz + 0.22);
}

/** pebbles, paper and grass tufts left to gather */
function litter(z: Zone, x0: number, x1: number, z0: number, z1: number, n: number) {
  const pick = () => [x0 + rnd() * (x1 - x0), z0 + rnd() * (z1 - z0)];
  z.scatter(new THREE.DodecahedronGeometry(0.06), "paint", Array.from({ length: n }, () => { const [x, zz] = pick(); return [x, 0.02, zz, rnd() * 6, 0.4 + rnd()]; }));
  z.scatter(new THREE.PlaneGeometry(0.22, 0.3).rotateX(-Math.PI / 2), "linen", Array.from({ length: n >> 1 }, () => { const [x, zz] = pick(); return [x, 0.012 + rnd() * 0.004, zz, rnd() * 6, 0.6 + rnd() * 0.5]; }));
  z.scatter(new THREE.ConeGeometry(0.012, 0.22, 3), "drygrass", Array.from({ length: n * 2 }, () => { const [x, zz] = pick(); return [x, 0.1, zz, rnd() * 6, 0.5 + rnd(), (rnd() - 0.5) * 0.6]; }));
}

function perimeter(z: Zone, x0: number, x1: number, z0: number, z1: number) {
  z.bounds = [x0, x1, z0, z1];
  z.collide(x0 - 1, x0, z0, z1); z.collide(x1, x1 + 1, z0, z1); z.collide(x0, x1, z0 - 1, z0); z.collide(x0, x1, z1, z1 + 1);
  // a broken fence and dark woods beyond, instead of a visible edge
  for (let x = x0; x <= x1; x += 2.2) for (const zz of [z0, z1]) if (rnd() > 0.12) z.box(x, 0, zz, 0.12, 1.1 + rnd() * 0.3, 0.12, "planks");
  for (let zz = z0; zz <= z1; zz += 2.2) for (const x of [x0, x1]) if (rnd() > 0.12) z.box(x, 0, zz, 0.12, 1.1 + rnd() * 0.3, 0.12, "planks");
  const far: [number, number, number, number, number][] = [];
  for (let i = 0; i < 160; i++) {
    const side = i % 4, t = rnd(), off = 2 + rnd() * 12;
    const x = side < 2 ? x0 + t * (x1 - x0) : side === 2 ? x0 - off : x1 + off;
    const zz = side >= 2 ? z0 + t * (z1 - z0) : side === 0 ? z0 - off : z1 + off;
    far.push([x, 3.2, zz, rnd() * 6, 0.7 + rnd() * 0.8]);
  }
  z.scatter(new THREE.ConeGeometry(1.5, 7, 7), "dark", far);
}

function streetLamp(z: Zone, x: number, zz: number, dead = false) {
  if (!z.prop("street_lamp_01", x, zz)) z.cylinder(x, 0, zz, 0.08, 4, "steel");
  z.collide(x - 0.15, x + 0.15, zz - 0.15, zz + 0.15);
  if (!dead) z.lamp(x, 3.6, zz, 0xffc884, 16, 15, rnd() > 0.5, false);
}

export const TOWN_ZONES: Record<string, ZoneDef> = {
  town: {
    models: ["street_lamp_01", "painted_wooden_bench", "covered_car", "cardboard_box_01"],
    next: ["residential", "gas"],
    build(z) {
      seed = 101;
      night(z);
      perimeter(z, -30, 30, -30, 30);
      z.box(0, -0.2, 0, 90, 0.2, 90, "grass");
      z.box(0, -0.19, 0, 9, 0.2, 60, "asphalt");
      z.box(0, -0.185, 0, 60, 0.2, 8, "asphalt");
      for (let k = -28; k < 30; k += 3) z.box(0, 0.012, k, 0.12, 0.005, 1.4, "linen");
      // fountain at the centre
      z.add(new THREE.TorusGeometry(2.4, 0.28, 10, 36).rotateX(Math.PI / 2), "paint", -9, 0.4, 9);
      z.cylinder(-9, 0, 9, 2.4, 0.3, "paint", true, 36);
      z.cylinder(-9, 0.3, 9, 0.3, 1.7, "paint");
      z.add(new THREE.CylinderGeometry(0.9, 0.3, 0.25, 24), "paint", -9, 2.1, 9);
      // radio table by the fountain
      z.box(-5.6, 0.72, 10, 1.1, 0.06, 0.7, "planks", true);
      for (const [dx, dz] of [[-0.5, -0.3], [0.5, -0.3], [-0.5, 0.3], [0.5, 0.3]]) z.box(-5.6 + dx, 0, 10 + dz, 0.06, 0.72, 0.06, "planks");
      z.box(-5.6, 0.78, 10, 0.46, 0.26, 0.18, "rust");
      z.box(-5.72, 0.86, 10.095, 0.12, 0.08, 0.01, "lit");
      z.pipe([-5.42, 1.04, 10], [-5.2, 1.6, 10], 0.008, "steel");
      z.act("t_radio", -5.6, 0.95, 10);
      // church (north-west), clinic and shops around the square
      z.box(-17, 0, -15, 9, 6.5, 12, "brick", true);
      z.box(-17, 0, -7.6, 3.6, 11, 3.2, "brick", true);
      z.add(new THREE.ConeGeometry(2.7, 4.2, 4), "roof", -17, 13.1, -7.6, Math.PI / 4);
      z.box(-17, 13.6, -7.6, 0.14, 1.8, 0.14, "steel");
      z.box(-17, 14.6, -7.6, 0.9, 0.14, 0.14, "steel");
      for (let k = 0; k < 4; k++) z.box(-12.45, 1.4, -19 + k * 2.6, 0.06, 2.6, 0.8, "window");
      z.sign("NHÀ THỜ THÁNH AUBREY", -17, 3.2, -5.98, 0, 3, 0.5);
      house(z, 15, -16, 12, 8, 6.6, 1, "paintgreen");
      z.sign("PHÒNG KHÁM HOLLOW CREEK", 16.5, 3, -11.9, 0, 4.4, 0.55, "#d8d8d0", "#7a1c18");
      house(z, 20, 17, 9, 8, 4.4, -1, "brick");
      z.sign("TẠP HOÁ CÔ MAI", 20, 3.05, 12.9, Math.PI, 3.6, 0.6);
      house(z, -20, 20, 10, 8, 4.4, -1, "paint", true);
      // notice board
      z.box(6.2, 0, 6.2, 0.12, 2.1, 0.12, "planks", true);
      z.box(6.2, 1.25, 6.2, 1.5, 0.95, 0.08, "planks");
      z.sign("THÔNG BÁO SƠ TÁN\nRời thị trấn trước 6 giờ\n— Viện St. Aubrey —", 6.2, 1.72, 6.25, 0, 1.4, 0.85);
      z.act("t_notice", 6.2, 1.6, 6.4);
      // roads out
      const post = (x: number, zz: number, ry: number, label: string, id: string) => {
        z.box(x, 0, zz, 0.1, 2.3, 0.1, "steel", true);
        z.sign(label, x, 2.1, zz + 0.07 * Math.cos(ry), ry, 1.7, 0.42, "#2d4a3c", "#e8e4d4");
        z.act(id, x, 1.5, zz, 2.4);
      };
      post(-27, 4.6, 0, "PHỐ LIỄU ←", "t_to_res");
      post(27, -4.6, 0, "TRẠM XĂNG →", "t_to_gas");
      // school gate (north-east)
      z.wall(5.5, -27, 9.5, -27, 2.4, "brick", 0.5);
      z.wall(13.5, -27, 18, -27, 2.4, "brick", 0.5);
      for (let k = 9.7; k < 13.4; k += 0.3) z.box(k, 0.15, -27, 0.06, 2, 0.06, "rust");
      z.sign("TRƯỜNG TIỂU HỌC HOLLOW CREEK", 11.5, 2.75, -26.7, 0, 5, 0.55);
      z.box(14.1, 1.05, -26.68, 0.28, 0.42, 0.08, "steel");
      z.box(14.1, 1.3, -26.63, 0.18, 0.09, 0.02, "screen");
      z.act("t_keypad", 14.1, 1.25, -26.5);
      z.act("t_to_school", 11.5, 1.3, -26.3, 2.4);
      // water plant gate (south)
      z.wall(-8, 27, -2, 27, 3, "paint", 0.4);
      z.wall(2, 27, 8, 27, 3, "paint", 0.4);
      for (let k = -1.8; k <= 1.8; k += 0.28) z.box(k, 0.1, 27, 0.07, 2.6, 0.07, "steel");
      z.sign("TRẠM XỬ LÝ NƯỚC — KHU VỰC HẠN CHẾ", 0, 3.3, 26.78, Math.PI, 5, 0.55, "#c9a93a");
      z.act("t_to_water", 0, 1.3, 26.4, 2.4);
      // cars left mid-evacuation, luggage in the road
      car(z, 2.2, -8, Math.PI / 2 + 0.2, "red");
      car(z, -2, 17.5, Math.PI / 2 - 0.35, "paintgreen");
      car(z, 12, 2.4, 0.08, "steel");
      z.prop("covered_car", -14, 2.8, 0.1, { solid: true });
      for (let i = 0; i < 6; i++) z.prop("cardboard_box_01", 3 + rnd() * 3, -6 + rnd() * 6, rnd() * 6);
      for (const [x, zz] of [[-5.5, -4.8], [5.5, 4.8], [-5.5, 15], [5.5, -16], [-18, 4.8], [18, -4.8]]) streetLamp(z, x, zz, x === 5.5 && zz === -16);
      z.prop("painted_wooden_bench", -9, 13.2, Math.PI, { solid: true });
      z.prop("painted_wooden_bench", -12.8, 9, Math.PI / 2, { solid: true });
      for (const [x, zz] of [[-24, -24], [24, -25], [-25, 12], [25, 25], [8, 14], [-7, -20], [27, 9]]) tree(z, x, zz, 0.8 + rnd() * 0.5);
      litter(z, -28, 28, -28, 28, 140);
      z.spawns = { start: [0, 22, 0], from_res: [-25, 3, -Math.PI / 2], from_gas: [25, -3, Math.PI / 2], from_school: [11.5, -24, Math.PI], from_water: [0, 23.5, 0] };
    },
  },

  residential: {
    models: ["street_lamp_01", "cardboard_box_01", "dining_table", "dining_chair_02", "metal_office_desk"],
    next: ["town"],
    build(z) {
      seed = 211;
      night(z, 0.034);
      perimeter(z, -34, 34, -18, 18);
      z.box(0, -0.2, 0, 90, 0.2, 60, "grass");
      z.box(0, -0.19, 0, 68, 0.2, 6, "asphalt");
      // two facing rows; no two neighbours alike
      const walls = ["paint", "brick", "paintgreen", "paint", "brick"];
      [-25, -13, -1, 11, 23].forEach((x, i) => {
        house(z, x, -12, 7 + (i % 3), 6, 3.4 + (i % 2) * 2.2, 1, walls[i], i === 2);
        if (i !== 3) house(z, x + 3, 12, 6.5 + ((i + 1) % 3), 6, 5.6 - (i % 2) * 2.2, -1, walls[(i + 2) % 5]);
      });
      // house 4 is open: a kitchen with the fridge note and the diary
      z.box(14, -0.17, 12, 8, 0.2, 7, "wood");
      z.wall(10, 15.5, 18, 15.5, 3, "cream");
      z.wall(10, 8.5, 10, 15.5, 3, "cream");
      z.wall(18, 8.5, 18, 15.5, 3, "cream");
      z.wall(10, 8.5, 12.4, 8.5, 3, "paint");
      z.wall(14.6, 8.5, 18, 8.5, 3, "paint");
      z.box(14, 3, 12, 8.4, 0.2, 7.4, "planks");
      z.box(17.3, 0, 14.6, 0.9, 1.85, 0.8, "china", true);
      z.box(16.83, 1.25, 14.6, 0.02, 0.28, 0.22, "linen");
      z.act("r_note", 16.8, 1.35, 14.6);
      z.prop("dining_table", 13, 12.5, 0, { solid: true });
      z.prop("dining_chair_02", 12.2, 12.5, Math.PI / 2);
      z.box(13.1, 0.78, 12.5, 0.24, 0.05, 0.3, "wine");
      z.act("r_diary", 13.1, 0.85, 12.5);
      z.box(10.5, 0, 14.8, 0.6, 0.75, 0.6, "planks", true);
      z.box(10.5, 0.75, 14.8, 0.22, 0.1, 0.18, "red");
      z.act("r_phone", 10.5, 0.9, 14.8);
      z.lamp(14, 2.8, 12, 0xffd9a0, 6, 8, true);
      z.sign("NHÀ SỐ 4", 14.6, 2.5, 8.35, Math.PI, 0.9, 0.3);
      // the electrician's garage at the far end
      z.box(29, -0.17, -10, 7, 0.2, 7, "paint");
      z.wall(25.5, -13.5, 32.5, -13.5, 3, "brick");
      z.wall(32.5, -13.5, 32.5, -6.5, 3, "brick");
      z.wall(25.5, -13.5, 25.5, -6.5, 3, "brick");
      z.box(29, 3, -10, 7.4, 0.15, 7.4, "rust");
      z.prop("metal_office_desk", 29.5, -12.6, 0, { solid: true });
      z.box(29.5, 0.8, -12.6, 0.55, 0.24, 0.28, "red");
      z.box(29.5, 1.04, -12.6, 0.3, 0.05, 0.05, "steel");
      z.act("r_toolbox", 29.5, 1, -12.4);
      for (let i = 0; i < 9; i++) z.prop("cardboard_box_01", 26.3 + rnd(), -12.8 + rnd() * 4, rnd() * 6, { y: (i % 3) * 0.28 });
      z.sign("ĐIỆN DÂN DỤNG — CHÚ BÌNH", 29, 2.7, -6.45, 0, 3.6, 0.45);
      z.lamp(29, 2.8, -10, 0xc8e0ff, 5, 8, true);
      car(z, -8, 1.6, 0.25, "paint");
      car(z, 6, -1.8, -0.1, "red");
      for (const [x, zz] of [[-20, -4], [-6, 4], [8, -4], [22, 4]]) streetLamp(z, x, zz, x === -6);
      for (const [x, zz] of [[-30, 6], [-19, 7], [-7, -7], [4, 7], [20, -7], [30, 9]]) tree(z, x, zz, 0.7 + rnd() * 0.4);
      litter(z, -32, 32, -8, 8, 120);
      z.box(-33, 0, 0, 0.1, 2.2, 0.1, "steel", true);
      z.sign("→ QUẢNG TRƯỜNG", -32.9, 2.1, 0, Math.PI / 2, 1.8, 0.42, "#2d4a3c", "#e8e4d4");
      z.act("r_back", -32.6, 1.5, 0, 2.4);
      z.routes = [[[-24, 0], [0, 2], [20, 0], [0, -2]]];
      z.hides = [{ pos: new THREE.Vector3(-7, 0, -4), exit: new THREE.Vector3(-7, 0, -2), yaw: Math.PI }];
      z.spawns = { from_town: [-30, 0, -Math.PI / 2] };
    },
  },

  gas: {
    models: ["covered_car", "cardboard_box_01", "korean_fire_extinguisher_01", "drawer_cabinet"],
    next: ["town"],
    build(z) {
      seed = 307;
      night(z, 0.032);
      perimeter(z, -22, 22, -20, 20);
      z.box(0, -0.2, 0, 70, 0.2, 60, "grass");
      z.box(0, -0.19, 4, 30, 0.2, 24, "asphalt");
      // canopy with pumps
      for (const [x, zz] of [[-7, 2], [7, 2], [-7, 9], [7, 9]]) z.cylinder(x, 0, zz, 0.18, 4.4, "steel", true);
      z.box(0, 4.4, 5.5, 17, 0.55, 10, "paint");
      z.box(0, 4.5, 10.55, 17, 0.35, 0.08, "red");
      z.sign("XĂNG DẦU ĐÈO ĐÔNG", 0, 4.68, 10.62, 0, 8, 0.36, "#8a1f18", "#f3e9d0");
      [-4, 0, 4].forEach((x, i) => {
        z.box(x, 0, 5.5, 1.1, 0.2, 2, "paint", true);
        z.box(x, 0.2, 5.5, 0.6, 1.45, 0.45, i === 1 ? "rust" : "red", true);
        z.box(x, 1.2, 5.74, 0.42, 0.28, 0.02, "screen");
        z.pipe([x + 0.32, 1.2, 5.5], [x + 0.55, 0.3, 5.9], 0.025, "rubber");
        z.sign(String(i + 1), x, 1.82, 5.5, 0, 0.3, 0.28);
      });
      z.lamp(-4, 4.2, 5.5, 0xdfeaff, 7, 11, true);
      z.lamp(4, 4.2, 5.5, 0xdfeaff, 7, 11, false);
      // fuel can by pump two
      z.box(0.85, 0.2, 6.2, 0.34, 0.42, 0.2, "red");
      z.box(0.85, 0.62, 6.2, 0.18, 0.08, 0.06, "rubber");
      z.act("g_fuel", 0.85, 0.5, 6.3);
      // shop with a counter
      z.box(0, -0.17, -9, 14, 0.2, 8, "lab");
      z.wall(-7, -13, 7, -13, 3.4, "paint");
      z.wall(-7, -13, -7, -5, 3.4, "paint");
      z.wall(7, -13, 7, -5, 3.4, "paint");
      z.wall(-7, -5, -1.4, -5, 1, "paint");
      z.wall(1.4, -5, 7, -5, 1, "paint");
      for (let x = -7; x <= 7; x += 2.8) z.box(x, 1, -5, 0.08, 2.4, 0.08, "steel");
      z.box(0, 3.4, -9, 14.4, 0.3, 8.4, "rust");
      for (const x of [-4.5, -2.2, 2.2]) {
        z.box(x, 0, -10, 0.5, 1.5, 3, "steel", true);
        for (let y = 0.45; y < 1.5; y += 0.42)
          for (let k = 0; k < 7; k++) if (rnd() > 0.4) z.box(x + (rnd() - 0.5) * 0.2, y, -11.3 + k * 0.42, 0.22, 0.16 + rnd() * 0.18, 0.2, ["red", "linen", "brass", "sage"][k % 4]);
      }
      z.box(5, 0, -8, 1, 1.05, 3, "planks", true);
      z.box(4.9, 1.05, -8, 0.3, 0.04, 0.42, "wine");
      z.act("g_receipt", 4.9, 1.15, -8);
      z.lamp(0, 3.1, -9, 0xbfffd8, 5, 10, true);
      z.prop("korean_fire_extinguisher_01", 6.6, -5.6, 0);
      z.prop("drawer_cabinet", 6.3, -12.3, 0, { solid: true });
      // generator in a shed behind the shop
      z.box(11.5, -0.17, -10, 5, 0.2, 5, "paint");
      z.box(11.8, 0, -10.6, 2.2, 1.1, 1.1, "paintgreen", true);
      z.cylinder(11.1, 1.1, -10.6, 0.12, 0.9, "rust");
      for (let k = 0; k < 7; k++) z.box(11 + k * 0.26, 0.2, -10.02, 0.1, 0.65, 0.04, "dark");
      z.box(12.5, 0.75, -10.02, 0.3, 0.22, 0.05, "rust");
      z.box(12.5, 0.82, -9.98, 0.05, 0.05, 0.04, "signal");
      z.pipe([12.9, 0.7, -10.6], [13.8, 0.1, -12], 0.03, "rubber");
      z.act("g_gen", 12.3, 0.9, -9.9, 2.2);
      z.sign("MÁY PHÁT DỰ PHÒNG", 11.8, 1.7, -11.18, 0, 2, 0.35, "#c9a93a");
      car(z, -11, 6, Math.PI / 2, "steel");
      z.prop("covered_car", 13, 3, Math.PI / 2, { solid: true });
      for (let i = 0; i < 5; i++) z.prop("cardboard_box_01", -6 + rnd(), -12 + rnd() * 2, rnd() * 6);
      for (const [x, zz] of [[-18, -12], [17, 12], [-15, 14], [19, -16]]) tree(z, x, zz);
      litter(z, -18, 18, -4, 16, 90);
      z.box(-20, 0, 14, 0.1, 2.2, 0.1, "steel", true);
      z.sign("← QUẢNG TRƯỜNG", -20, 2.1, 14.1, 0, 1.8, 0.42, "#2d4a3c", "#e8e4d4");
      z.act("g_back", -20, 1.5, 14.2, 2.4);
      z.spawns = { from_town: [-17, 13, -Math.PI / 2] };
    },
  },

  school: {
    models: ["painted_wooden_bench", "metal_office_desk", "drawer_cabinet", "cardboard_box_01"],
    next: ["town"],
    build(z) {
      seed = 401;
      z.look = { sky: 0x070a0f, fog: 0x0a0d12, density: 0.032, hemiSky: 0x93a2bd, hemiGround: 0x2a2118, hemi: 1, sun: 0, sunColor: 0xffffff, exposure: 1.2, outdoor: false };
      z.bounds = [-18, 18, -14, 14];
      z.room(-18, 18, -14, 14, 3.6, { floor: "wood", wall: "sage", skirt: "planks" });
      // central corridor: two classrooms north, music room and office south
      for (const zz of [-3, 3]) {
        z.wall(-18, zz, -12, zz, 3.6, "cream");
        z.wall(-10, zz, -2, zz, 3.6, "cream");
        z.wall(0.2, zz, 9, zz, 3.6, "cream");
        z.wall(11, zz, 18, zz, 3.6, "cream");
      }
      z.wall(-4, -14, -4, -3, 3.6, "cream");
      z.wall(-4, 3, -4, 14, 3.6, "cream");
      z.wall(6, 3, 6, 14, 3.6, "cream");
      const desk = (x: number, zz: number, turned = 0) => {
        z.box(x, 0.58, zz, 0.7, 0.05, 0.5, "warmwood");
        for (const [dx, dz] of [[-0.3, -0.2], [0.3, -0.2], [-0.3, 0.2], [0.3, 0.2]]) z.box(x + dx, 0, zz + dz, 0.04, 0.58, 0.04, "steel");
        z.box(x + turned, 0.34, zz + 0.5, 0.36, 0.04, 0.34, "planks");
        z.box(x + turned, 0.34, zz + 0.66, 0.36, 0.42, 0.04, "planks");
        z.collide(x - 0.35, x + 0.35, zz - 0.25, zz + 0.3, 0.65);
      };
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) desk(-15.5 + i * 2.7, -10 + j * 2.1, (rnd() - 0.5) * 0.3);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) if (rnd() > 0.3) desk(1 + i * 2.9 + (rnd() - 0.5), -10 + j * 2.1);
      // blackboards with the drawing
      z.box(-11, 1, -13.82, 6, 1.5, 0.05, "dark");
      z.sign("Ngày 5 tháng 9 — Chào mừng năm học mới!", -11, 2.1, -13.78, 0, 4.5, 0.45, "#10201a", "#dfe8e0");
      z.box(8, 1, -13.82, 6, 1.5, 0.05, "dark");
      z.box(8, 1.25, -13.76, 0.8, 0.6, 0.02, "linen");
      z.sign("NGƯỜI GÁC ĐÊM\nvà cánh cửa", 8, 1.55, -13.74, 0, 0.75, 0.55, "#e8e0cc", "#5a2a20");
      z.act("s_drawing", 8, 1.5, -13.5);
      // music room: upright piano
      z.box(-13, 0, 12.9, 1.7, 1.25, 0.6, "planks", true);
      z.box(-13, 0.72, 12.42, 1.55, 0.08, 0.34, "planks");
      for (let k = 0; k < 34; k++) z.box(-13.7 + k * 0.0425, 0.8, 12.4, 0.035, 0.02, 0.22, "china");
      for (let k = 0; k < 24; k++) if (k % 7 !== 2) z.box(-13.68 + k * 0.059, 0.82, 12.45, 0.022, 0.02, 0.13, "dark");
      z.act("s_piano", -13, 0.95, 12.2);
      for (let i = 0; i < 5; i++) z.prop("painted_wooden_bench", -15 + i * 2.2, 6 + (i % 2) * 1.6, rnd() * 0.5, { solid: true });
      // principal's office
      z.prop("metal_office_desk", 13, 10, Math.PI, { solid: true });
      z.box(13, 0.79, 10, 0.16, 0.012, 0.1, "screen");
      z.act("s_card", 13, 0.9, 9.8);
      z.prop("drawer_cabinet", 17.2, 12.5, -Math.PI / 2, { solid: true });
      z.prop("drawer_cabinet", 17.2, 11.4, -Math.PI / 2, { solid: true });
      z.sign("PHÒNG HIỆU TRƯỞNG", 10, 2.7, 2.86, Math.PI, 2, 0.34);
      // evacuation register in the corridor
      z.box(2, 0, -2.3, 1.4, 0.8, 0.6, "planks", true);
      z.box(2, 0.8, -2.3, 0.45, 0.04, 0.32, "wine");
      z.act("s_register", 2, 0.95, -2.2);
      // lockers, hanging lamps, tiny shoes
      for (let x = -17; x < -13; x += 0.55) z.box(x, 0, -2.6, 0.5, 1.7, 0.45, "paintgreen", true);
      z.scatter(new THREE.CapsuleGeometry(0.035, 0.09, 4, 8).rotateZ(Math.PI / 2), "rubber", Array.from({ length: 30 }, () => [-12 + rnd() * 26, 0.04, -2.4 + rnd() * 4.8, rnd() * 6, 0.8 + rnd() * 0.4]));
      for (const [x, zz, f] of [[-11, -8, false], [7, -8, true], [-11, 9, true], [13, 9, false], [-6, 0, true], [8, 0, false]] as [number, number, boolean][])
        z.lamp(x, 3.2, zz, 0xdbe6ff, 6, 10, f);
      for (let x = -16; x < 18; x += 3.2) z.box(x, 1.3, 13.85, 1.6, 1.4, 0.03, "window");
      litter(z, -16, 16, -2, 2, 30);
      z.act("s_back", -17.6, 1.3, 0, 2);
      z.sign("LỐI RA", -17.85, 2.6, 0, Math.PI / 2, 1, 0.3, "#1f5a3a", "#eef6ee");
      z.routes = [[[-14, 0], [-11, -3], [-7, -6], [-11, -3], [1.2, 0], [10, 0], [10, 4], [8, 6], [10, 3], [1, 0]]];
      z.hides = [{ pos: new THREE.Vector3(-16, 0, 1.9), exit: new THREE.Vector3(-16, 0, 0.6), yaw: 0 }, { pos: new THREE.Vector3(16.6, 0, 13), exit: new THREE.Vector3(15.4, 0, 12.4), yaw: Math.PI / 2 }];
      z.spawns = { from_town: [-15.5, 0, -Math.PI / 2] };
    },
  },

  water: {
    models: ["metal_office_desk", "cardboard_box_01", "security_camera_01", "pipe_wrench"],
    next: ["service"],
    build(z) {
      seed = 503;
      z.look = { sky: 0x070b0d, fog: 0x0a1114, density: 0.03, hemiSky: 0x8fb0b8, hemiGround: 0x1f1a14, hemi: 1, sun: 0, sunColor: 0xffffff, exposure: 1.2, outdoor: false };
      z.bounds = [-16, 16, -18, 14];
      z.room(-16, 16, -18, 14, 7, { floor: "paint", wall: "brick" });
      // three settling tanks with catwalk rails
      for (const x of [-10.5, 0, 10.5]) {
        z.add(new THREE.CylinderGeometry(3.6, 3.6, 1.5, 36, 1, true), "rust", x, 0.75, -8);
        z.add(new THREE.TorusGeometry(3.6, 0.09, 8, 40).rotateX(Math.PI / 2), "steel", x, 1.52, -8);
        for (let a = 0; a < Math.PI * 2; a += Math.PI / 9) z.cylinder(x + Math.cos(a) * 3.95, 0, -8 + Math.sin(a) * 3.95, 0.035, 1.05, "steel", false, 6);
        z.add(new THREE.TorusGeometry(3.95, 0.035, 6, 40).rotateX(Math.PI / 2), "steel", x, 1.05, -8);
        z.collide(x - 3.3, x + 3.3, -11.3, -4.7, 1.6);
        z.pool(x - 2.4, x + 2.4, -10.4, -5.6, 1.1);
      }
      for (let k = 0; k < 6; k++) z.pipe([-16, 3 + k * 0.55, -17.6 + (k % 2) * 0.4], [16, 3 + k * 0.55, -17.6 + (k % 2) * 0.4], 0.14 + (k % 3) * 0.04);
      for (const x of [-13, -5, 5, 13]) z.pipe([x, 0, -17], [x, 6.8, -17], 0.22);
      // valve board on the east wall
      z.box(15.7, 0.6, 3, 0.2, 1.8, 4.4, "paintgreen");
      ["XẢ", "LỌC", "BƠM", "LẮNG"].forEach((label, i) => {
        const zz = 1.35 + i * 1.1;
        z.add(new THREE.TorusGeometry(0.28, 0.035, 8, 24).rotateY(Math.PI / 2), "red", 15.45, 1.35, zz);
        for (let a = 0; a < 3; a++) z.add(new THREE.BoxGeometry(0.03, 0.54, 0.03).rotateX((a * Math.PI) / 3), "red", 15.45, 1.35, zz);
        z.sign(label, 15.58, 1.95, zz, -Math.PI / 2, 0.7, 0.25);
      });
      z.act("w_valves", 15.3, 1.35, 3, 2.6);
      z.prop("metal_office_desk", 9, 10, Math.PI, { solid: true });
      z.box(9, 0.8, 10, 0.34, 0.05, 0.42, "wine");
      z.act("w_log", 9, 0.95, 9.8);
      z.prop("pipe_wrench", 9.6, 10, 1, { y: 0.8 });
      z.prop("security_camera_01", -15.6, 8, Math.PI / 2, { y: 3.4 });
      // drain hatch under shallow water until the valves are set
      z.add(new THREE.TorusGeometry(1.1, 0.14, 10, 28).rotateX(Math.PI / 2), "rust", -9, 0.08, 6);
      z.cylinder(-9, 0, 6, 1.02, 0.05, "dark", false, 28);
      for (const dx of [-0.25, 0.25]) z.box(-9 + dx, 0.05, 6, 0.06, 0.55, 0.06, "steel");
      for (let k = 0; k < 3; k++) z.box(-9, 0.15 + k * 0.17, 6, 0.5, 0.04, 0.04, "steel");
      const flood = z.pool(-12, -6, 3, 9, 0.35);
      z.tick.push((dt, _t, flags) => {
        if (flags.hatch_open && flood.mesh.position.y > -0.2) flood.mesh.position.y -= dt * 0.16;
        flood.mesh.visible = flood.mesh.position.y > -0.19;
      });
      z.act("w_hatch", -9, 0.5, 6, 2.6);
      for (const [x, zz, f] of [[-9, 6, true], [9, 6, false], [0, 0, true], [-10, -8, false], [10, -8, true]] as [number, number, boolean][]) z.lamp(x, 4.8, zz, 0xcfe8e0, 16, 14, f);
      for (const [x, zz] of [[-14, 12], [-12.6, 12.4], [13.5, -2], [-14, -2]]) { z.cylinder(x, 0, zz, 0.45, 1.2, "rust", true); }
      for (let i = 0; i < 6; i++) z.prop("cardboard_box_01", 12 + rnd() * 2, 11 + rnd(), rnd() * 6);
      litter(z, -5, 5, -2, 12, 20);
      z.act("w_back", 0, 1.3, 13.6, 2.2);
      z.box(0, 0, 13.86, 2.2, 2.8, 0.05, "rust");
      z.sign("LỐI RA", 0, 3.1, 13.8, Math.PI, 1, 0.3, "#1f5a3a", "#eef6ee");
      z.spawns = { from_town: [0, 11.5, 0], from_service: [-9, 8.4, Math.PI] };
    },
  },
};

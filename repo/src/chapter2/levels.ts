import * as THREE from "three";
import { mats } from "../world/Materials";
import { blobMesh, noise3 } from "./sdf";
import { dressCourt, dressLobby, dressParking } from "./dressing";
import { mirrorPool, waterPlane } from "./water";
import { Level, m, bed, counter, shelf, palm, hedge, clutterShoes, cloneModel, type M } from "./kit";
import { facadeTower, skyline, traffic } from "./exterior";
import type { Zone2 } from "./story";

const PI = Math.PI;

function ceilLamps(l: Level, h: number, xs: number[], zs: number[], cool = false, power = 7, flickerAt = -1) {
  let i = 0;
  for (const x of xs) for (const z of zs) l.panel(x, h, z, cool, power, i++ === flickerAt);
}

// ---------------------------------------------------------------- scene 1
function office() {
  const l = new Level("office", { fog: 0x1a1420, density: 0.0016, sky: 0xbfc8e0, ground: 0x3a2e28, amb: 0.95, sun: 0.7, bg: 0x1d1830 });
  const b = l.b;
  l.bounds = [-6, 6, -5, 5];
  b.floor(m("parquet"), -6, 6, -5, 5);
  b.ceil(-6, 6, -5, 5, 3.4, m("paint"));
  l.glazing("x", -6, 6, -5, 3.4);
  l.glazing("z", -5, 5, -6, 3.4);
  b.wall("z", -5, 5, 6, [], { mat: m("walnut"), h: 3.4 });
  b.wall("x", -6, 6, 5, [{ c: 0, w: 1.3 }], { mat: m("paint"), h: 3.4 });
  l.door("office_exit", 0, 5, "x", "closed", "walnut", 1.3, "stairs");
  b.floor(m("carpet"), -2.8, 2.8, -3.4, 1.4, 0.006);
  // executive desk
  b.soft(m("walnut"), 0, 0.76, -1.6, 2.6, 0.07, 1.15, 0, 0.02);
  b.box(m("marble"), 0, 0.37, -2.05, 2.4, 0.72, 0.08);
  for (const x of [-1.15, 1.15]) b.box(m("walnut"), x, 0.37, -1.6, 0.12, 0.72, 0.95);
  b.collide(0, -1.6, 2.6, 1.15, 0, 0.8);
  for (const x of [-0.98, 0.98]) {
    b.box("black", x, 1.08, -1.95, 0.66, 0.4, 0.03);
    b.box("screen", x, 1.08, -1.93, 0.62, 0.36, 0.005);
    b.box("metalDark", x, 0.86, -1.95, 0.07, 0.14, 0.05);
  }
  l.paper(0.75, 0.81, -1.4);
  l.paper(0.95, 0.83, -1.55, -0.2);
  b.box("red", -0.95, 0.83, -1.4, 0.3, 0.06, 0.4, 0.2);
  l.textPlane(["ST. AUBREY", "CONFIDENTIAL"], -0.95, 0.865, -1.4, 0.26, 0.34, 0, "#6e1510").rotation.set(-PI / 2, 0, 0.2);
  // his chair: the cushion sits under the hips of the seated clip (SEAT in cinematics.ts)
  l.model("modern_arm_chair_01", 0, -0.07, -2.55, 0, 1, true);
  l.model("modern_arm_chair_01", -1.2, 0, 0.1, PI - 0.3, 1, true);
  l.model("modern_arm_chair_01", 1.2, 0, 0.1, PI + 0.3, 1, true);
  shelf(l, 5.75, -2.4, 2.4, true);
  shelf(l, 5.75, 1.4, 2.4, true);
  l.model("sofa_03", -4.6, 0, 2.6, PI / 2, 1, true);
  l.model("modern_coffee_table_01", -3.3, 0, 2.6, PI / 2, 1, true);
  l.model("potted_plant_01", 4.9, 0, -4.2, 0, 1.4, true);
  l.model("potted_plant_02", -5.2, 0, -4.1, 1, 1.4, true);
  l.textPlane(["HALCYON MEDIA"], 5.88, 2.75, -0.5, 2.6, 0.42, -PI / 2, "#120f0c", "#d9b56c");
  for (const x of [-3, 0, 3]) { b.box(m("brass"), x, 3.0, -1, 0.05, 0.8, 0.05); b.ball(m("lamp"), x, 2.6, -1, 0.13); l.lamp(x, 2.4, -1, 0xffd09a, 5, 7); }
  l.lamp(0, 2.8, 3, 0xffe0c0, 6, 8);
  skyline(l, -48, 55, 190, 0x2a2440, 85);
  traffic(l, -69, -22);
  l.act("payment", -0.2, 1.1, -1.7, "laptop", "inspect", 2.6);
  l.spawn.start = [0, 2.2, 0];
  return l.finish();
}

// ---------------------------------------------------------------- scene 2
function flat() {
  const l = new Level("flat", { amb: 0.7, sun: 0.35, bg: 0x0a1020, density: 0.004, sky: 0x9fb0d0 });
  const b = l.b;
  l.bounds = [-5, 5, -4, 4];
  b.floor(m("parquet"), -5, 5, -4, 4);
  b.ceil(-5, 5, -4, 4, 3, m("paint"));
  b.wall("x", -5, 5, -4, [{ c: -2.4, w: 2.6, win: true }, { c: 3, w: 1.6, win: true }], { mat: m("paint"), h: 3 });
  b.wall("x", -5, 5, 4, [{ c: -0.5, w: 1.2 }], { mat: m("paint"), h: 3 });
  b.wall("z", -4, 4, -5, [], { mat: m("paint"), h: 3 });
  b.wall("z", -4, 4, 5, [], { mat: m("paint"), h: 3 });
  b.wall("z", -4, 4, 1, [{ c: 0.6, w: 1.5 }], { mat: m("paint"), h: 3, t: 0.12 });
  l.door("flat_exit", -0.5, 4, "x", "closed", "walnut", 1.2, "gateDoor");
  // bathroom door (closed, decorative)
  b.box("white", 4.86, 1.1, 2.6, 0.06, 2.2, 0.9);
  b.box("chrome", 4.82, 1.05, 2.25, 0.03, 0.03, 0.12);
  // living
  l.model("sofa_03", -3.2, 0, -0.1, PI / 2 * 0, 1, true);
  b.floor(m("carpet"), -4.3, -1.8, -0.2, 2.2, 0.006);
  l.model("modern_coffee_table_01", -3.1, 0, 1.3, 0, 1, true);
  l.model("television_02", -0.4, 0.55, -2.2, -0.3, 1);
  b.box(m("walnut"), -0.4, 0.27, -2.2, 1.2, 0.55, 0.45, -0.3);
  b.collide(-0.4, -2.2, 1.3, 0.6, 0, 0.8);
  counter(l, -4.65, -2.6, 2.6, true);
  // desk with laptop, camera
  l.model("metal_office_desk", -3.6, 0, 3.4, PI, 0.85, true);
  b.box("black", -4.0, 0.8, 3.35, 0.36, 0.015, 0.26);
  b.box("black", -4.0, 0.93, 3.49, 0.36, 0.25, 0.012, 0, -0.2);
  b.box("screen", -4.0, 0.93, 3.481, 0.33, 0.22, 0.002, 0, -0.2);
  const cam = l.model("Camera_01", -3.15, 0.78, 3.3, 2.6, 1);
  l.act("laptop", -4.0, 0.95, 3.35, "laptop");
  l.act("take_camera", -3.15, 0.95, 3.3, "camItem", "take", 2.3, cam);
  // shelf with torch
  b.box(m("walnut"), 0.75, 0.98, -0.9, 0.34, 0.04, 0.8);
  const torch = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.2, 14), mats.metalDark);
  body.rotation.x = PI / 2;
  torch.add(body);
  torch.position.set(0.75, 1.03, -0.85);
  l.group.add(torch);
  l.act("take_torch", 0.75, 1.05, -0.85, "torchItem", "take", 2.3, torch);
  // phone on the coffee table
  b.box("black", -3.1, 0.46, 1.3, 0.08, 0.012, 0.16, 0.4);
  l.act("phone", -3.1, 0.55, 1.3, "phone", "read", 2.4);
  // packing
  for (const [x, z, y] of [[-1.3, 2.8, 0], [-1.3, 2.2, 0], [-1.3, 2.8, 0.36]] as const) l.model("cardboard_box_01", x, y, z, x * 3, 1.1);
  for (const [x, z] of [[0.4, -3.4], [-4.4, 1.3]]) l.prop(l.model("cardboard_box_01", x, 0, z, x * 3, 1.1));
  b.collide(-1.3, 2.5, 0.6, 1.2, 0, 0.8);
  l.act("boxes", -1.3, 0.55, 2.5, "boxes");
  l.model("vintage_suitcase", 2.2, 0, -0.9, 0.7, 1);
  l.prop(l.model("vintage_suitcase", 4.2, 0, 1.2, -1.2, 0.9), 2);
  b.collide(2.2, -0.9, 0.6, 0.4, 0, 0.5);
  l.act("suitcase", 2.2, 0.45, -0.9, "suitcase");
  bed(l, 3.6, -2.7, 0);
  for (let i = 0; i < 7; i++) b.soft(m(i % 2 ? "carBlue" : "leather"), 3.2 + (i % 3) * 0.3, 0.6 + i * 0.012, -2.2 + (i % 2) * 0.3, 0.42, 0.05, 0.5, i);
  shelf(l, 4.8, 0.2, 1.4, true);
  l.textPlane(["AURELIA RESIDENCES", "A-0305"], -0.5, 2.55, 3.88, 1.1, 0.3, PI);
  ceilLamps(l, 3, [-2.5, 3], [0], false, 8);
  l.lamp(-4, 1.6, 3, 0xbfd4ff, 2, 4);
  skyline(l, -16, 30, 110, 0x101a30, 40);
  l.spawn.start = [-1.5, 0.5, 0.4];
  return l.finish();
}

// ---------------------------------------------------------------- courtyard
function court(high: boolean) {
  const l = new Level("court", { fog: 0x0d1524, density: 0.006, sky: 0x8aa0cc, ground: 0x2a261f, amb: 0.95, sun: 0.75, bg: 0x0b1222 });
  const b = l.b;
  l.bounds = [-30, 30, -11, 38];
  b.floor(m("pave"), -48, 48, -34, 33);
  b.floor("asphalt", -70, 70, 33, 44);
  for (let x = -65; x < 65; x += 6) b.box("white", x, 0.006, 38.5, 2.6, 0.01, 0.16);
  // towers
  facadeTower(l, 0, -20, 28, 18, 24, true);
  facadeTower(l, -40, -8, 18, 22, 30, false);
  facadeTower(l, 40, -6, 18, 20, 27, false);
  b.collide(0, -20, 28, 18, 0, 3);
  // grand entrance
  b.box(m("marble"), 0, 4.3, -8.4, 11, 0.45, 5);
  for (const x of [-5, 5]) { b.cyl(m("brass"), x, 2.1, -6.3, 0.16, 4.2, 14); b.collide(x, -6.3, 0.4, 0.4); }
  b.box(m("darkGlass"), 0, 2, -10.95, 9, 4, 0.1);
  b.box(m("lamp"), 0, 4.05, -6, 9, 0.04, 0.08);
  for (const x of [-4.5, -1.5, 1.5, 4.5]) b.box("metalDark", x, 2, -10.85, 0.1, 4, 0.1);
  l.textPlane(["AURELIA RESIDENCES · TOWER A"], 0, 4.3, -5.88, 8, 0.4, 0, "#15110c", "#e8c987");
  l.act("to_lobby", 0, 1.2, -10.6, "fLobby", "open", 2.6);
  for (const x of [-3, 3]) l.lamp(x, 3.6, -8, 0xffd09a, 22, 12);
  // pool with coping and fountain
  const poolW = 16, poolD = 10, cz = 9;
  for (const [x, z, w, d] of [[0, cz - poolD / 2, poolW + 0.6, 0.5], [0, cz + poolD / 2, poolW + 0.6, 0.5], [-poolW / 2, cz, 0.5, poolD], [poolW / 2, cz, 0.5, poolD]]) {
    b.box(m("marble"), x, 0.18, z, w, 0.36, d);
    b.box(m("coolLamp"), x, 0.05, z, w + 0.04, 0.03, d + 0.04);
  }
  b.collide(0, cz, poolW + 0.6, poolD + 0.6, 0, 0.6);
  // both pool surfaces exist: the graphics preset picks one, also mid-game
  const mirror = mirrorPool(poolW, poolD);
  const still = waterPlane(poolW, poolD, 0, 0.26, cz, { color: 0x0b3440, opacity: 1, rain: 0.6 });
  mirror.name = "pool_mirror";
  still.name = "pool_flat";
  mirror.position.set(0, 0.26, cz);
  mirror.visible = high;
  still.visible = !high;
  l.group.add(mirror, still);
  // under-water lights give the pool depth
  for (const x of [-5.5, 5.5]) l.lamp(x, 0.9, cz, 0x3fb8d8, 6, 8);
  b.cyl(m("marble"), 0, 0.5, cz, 1, 0.6, 24);
  b.cyl(m("coolLamp"), 0, 0.82, cz, 0.7, 0.04, 24);
  l.lamp(0, 1.6, cz, 0x6fd0e8, 14, 12);
  // landscaping
  for (const x of [-12.5, 12.5]) for (const z of [-3, 5, 13, 21]) palm(l, x, z, 3.6 + ((x + z) % 3) * 0.4);
  for (const [x, z, w, d] of [[-18, 3, 6, 2], [18, 3, 6, 2], [-18, 17, 6, 2], [18, 17, 6, 2], [-9, 23, 7, 1.4], [9, 23, 7, 1.4], [-24, 10, 2, 8], [24, 10, 2, 8]]) hedge(l, x, z, w, d);
  for (const [x, z, ry] of [[-10.5, 9, PI / 2], [10.5, 9, -PI / 2], [-5, 18, PI], [5, 18, PI]]) l.model("painted_wooden_bench", x, 0, z, ry, 1, true);
  for (const x of [-7, 7]) for (const z of [-1, 17, 27]) { l.model("street_lamp_01", x, 0, z, x < 0 ? PI / 2 : -PI / 2, 1); b.collide(x, z, 0.25, 0.25); l.lamp(x, 3.4, z, 0xffcf90, 12, 11); }
  // gate, fence, booth
  for (const x of [-4.2, 4.2]) {
    b.box(m("marble"), x, 1.7, 32, 0.9, 3.4, 0.9);
    b.box(m("lamp"), x, 3.5, 32, 0.5, 0.18, 0.5);
    b.collide(x, 32, 0.9, 0.9);
    l.lamp(x, 3.8, 31.5, 0xffd09a, 8, 8);
  }
  b.box(m("walnut"), 0, 3.6, 32, 9.3, 0.55, 0.5);
  l.textPlane(["AURELIA"], 0, 3.6, 31.72, 3.4, 0.45, PI, "#2b1c10", "#e8c987");
  for (let x = -30; x <= 30; x += 0.42) if (Math.abs(x) > 4.6) b.box("metalDark", x, 1.1, 32, 0.06, 2.2, 0.06);
  for (const s of [-1, 1]) { b.box("metalDark", s * 17.5, 2.1, 32, 25.8, 0.08, 0.1); b.collide(s * 17.5, 32, 26, 0.3); b.collide(s * 30, 11, 0.4, 44); b.box("concreteDark", s * 30, 0.6, 11, 0.4, 1.2, 44); }
  b.collide(0, 33.2, 9, 0.3);
  l.act("gate", 0, 1.2, 31.8, "gateDoor", "open", 3);
  // guard booth
  b.box("concreteDark", 9, 0.5, 29, 2.6, 1, 2.4);
  b.box("glass", 9, 1.75, 29, 2.5, 1.5, 2.3);
  b.box(m("walnut"), 9, 2.65, 29, 3, 0.22, 2.8);
  for (const sx of [-1.25, 1.25]) for (const sz of [-1.15, 1.15]) b.box("metalDark", 9 + sx, 1.75, 29 + sz, 0.08, 1.6, 0.08);
  b.collide(9, 29, 2.6, 2.4);
  b.box("black", 8.2, 1.25, 29, 0.05, 0.3, 0.45);
  l.paper(7.66, 1.05, 29, 0);
  l.lamp(9, 2.3, 29, 0xbfe0ff, 5, 5);
  l.act("guard_note", 7.6, 1.2, 29, "guardNote", "read", 2.4);
  l.model("security_camera_01", 7.6, 2.3, 27.8, -PI / 2, 1);
  // vehicles
  dressCourt(l);
  l.model("covered_car", 22, 0, 26, 0, 1, true);
  // forgotten things
  for (const [x, z] of [[-4, 0], [3.5, 21], [-11, 26]]) l.prop(l.model("cardboard_box_01", x, 0, z, x, 1));
  l.prop(l.model("vintage_suitcase", 2.6, 0, 24, 1.2, 1), 2);
  {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), mats.red);
    ball.position.set(-6, 0.16, 15);
    ball.castShadow = true;
    l.group.add(ball);
    l.prop(ball, 0.3);
  }
  l.textPlane(["TÒA A · TOWER A  ↑", "BÃI XE · PARKING  B1"], -7.5, 1.4, 25, 2.2, 0.8, 0);
  b.box("metalDark", -7.5, 0.6, 24.96, 0.1, 1.2, 0.06);
  skyline(l, 0, 75, 160, 0x141e36, 70);
  traffic(l, 0.3, 41.5);
  drizzle(l);
  l.spawn.fromLobby = [0, -8.6, PI];
  l.spawn.start = [0, -8.6, PI];
  l.patrol = [[-14, 2], [14, 2], [14, 26], [-14, 26]];
  return l.finish();
}

// ---------------------------------------------------------------- lobby
function lobby() {
  const l = new Level("lobby", { fog: 0x120e0a, density: 0.01, amb: 0.72, sky: 0xd8c4a0, sun: 0.15 });
  const b = l.b, H = 4.4;
  l.bounds = [-14.5, 21.5, -10.5, 10.5];
  b.floor(m("marble"), -14, 21, -10, 10);
  b.ceil(-14, 14, -10, 10, H, m("paint"));
  b.ceil(14, 21, -10, 10, 3.2, m("paint"));
  b.wall("z", -10, 10, -14, [], { mat: m("walnut"), h: H });
  b.wall("x", -14, 14, -10, [], { mat: m("walnut"), h: H });
  b.wall("x", -14, -2, 10, [], { mat: m("walnut"), h: H });
  b.wall("x", 2, 14, 10, [], { mat: m("walnut"), h: H });
  l.glazing("x", -2, -0.9, 10, H);
  l.glazing("x", 0.9, 2, 10, H);
  b.box(m("walnut"), 0, 3.35, 10, 1.8, 2.1, 0.12);
  l.door("lobby_exit", 0, 10, "x", "closed", "darkGlass", 1.8, "gateDoor");
  for (let x = -13; x <= 13; x += 2.6) b.box(m("brass"), x, H / 2, -9.88, 0.03, H, 0.02);
  // elevator
  for (const x of [-0.62, 0.62]) b.box("chrome", x, 1.25, -9.86, 1.2, 2.5, 0.06);
  b.box(m("brass"), 0, 2.6, -9.86, 2.7, 0.18, 0.1);
  b.box(m("redGlow"), 0, 2.85, -9.85, 0.3, 0.12, 0.02);
  b.box("black", 1.6, 1.2, -9.86, 0.16, 0.34, 0.04);
  b.box(m("greenGlow"), 1.6, 1.25, -9.83, 0.05, 0.05, 0.02);
  l.act("elevator", 0.6, 1.2, -9.6, "elevator", "open", 2.6);
  b.box("metalDark", 8, 1.2, -9.86, 1.3, 2.4, 0.06);
  l.textPlane(["CẦU THANG · STAIRS  ▲"], 8, 2.65, -9.87, 1.8, 0.28, 0, "#0d3a20", "#d8ffe0");
  l.act("stairs", 8, 1.2, -9.6, "stairs", "open", 2.6);
  // reception
  b.soft(m("marble"), -7, 0.55, -5, 5.4, 1.1, 0.9, 0, 0.04);
  b.box(m("lamp"), -7, 0.12, -4.52, 5.2, 0.06, 0.03);
  b.box(m("walnut"), -7, 1.14, -5, 5.6, 0.07, 1.05);
  b.collide(-7, -5, 5.6, 1.05, 0, 1.2);
  for (const x of [-8.4, -5.6]) { b.box("black", x, 1.4, -5.2, 0.5, 0.32, 0.03); b.box("screen", x, 1.4, -5.22, 0.46, 0.28, 0.004); }
  l.textPlane(["AURELIA"], -7, 3.1, -9.86, 3.6, 0.7, 0, "#2b1c10", "#e8c987");
  l.lamp(-7, 2.6, -6, 0xffd09a, 8, 7);
  // chandelier
  for (let i = 0; i < 60; i++) {
    const a = i * 2.4, r = 0.3 + (i % 9) * 0.22, y = H - 0.5 - Math.random() * 0.9;
    b.ball(m("lamp"), Math.cos(a) * r, y, Math.sin(a) * r, 0.045);
    b.box(m("brass"), Math.cos(a) * r, (H + y) / 2, Math.sin(a) * r, 0.006, H - y, 0.006);
  }
  l.lamp(0, 3, 0, 0xffd6a0, 26, 14);
  for (const [x, z] of [[-9, 4], [9, -3], [-9, -1], [9, 5]]) l.panel(x, H, z, false, 8, x > 0 && z < 0);
  // seating
  b.floor(m("carpet"), 5, 12, 1.4, 7, 0.006);
  l.model("sofa_03", 8.5, 0, 6, PI, 1, true);
  l.model("modern_coffee_table_01", 8.5, 0, 4.4, 0, 1.2, true);
  l.model("modern_arm_chair_01", 6.2, 0, 3.6, PI / 2, 1, true);
  l.model("modern_arm_chair_01", 10.8, 0, 3.6, -PI / 2, 1, true);
  for (const [x, z] of [[-12.8, 8.8], [12.8, 8.8], [-12.8, -8.8], [12.8, -8.8], [3, -9], [-2.8, -9]]) l.model("potted_plant_02", x, 0, z, x, 1.7, true);
  l.model("potted_plant_01", -4, 1.17, -5, 0, 0.6);
  // mailboxes
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) {
    b.box("metal", -13.82, 0.7 + j * 0.36, -1.4 + i * 0.52, 0.16, 0.33, 0.49);
    b.box("black", -13.73, 0.76 + j * 0.36, -1.4 + i * 0.52, 0.01, 0.02, 0.24);
  }
  b.collide(-13.82, -0.1, 0.3, 3.2);
  l.textPlane(["HỘP THƯ · MAIL"], -13.88, 2.3, -0.1, 2, 0.3, PI / 2);
  for (const [x, z] of [[-12.6, 1.4], [-12.9, 2.2], [-12.4, 2.6]]) l.prop(l.model("cardboard_box_01", x, 0, z, z * 2, 0.9));
  // directory + notice board
  b.box("metalDark", 4, 0.6, 7.8, 0.1, 1.2, 0.1);
  l.textPlane(["SƠ ĐỒ · BUILDING GUIDE", "R  Sân thượng / Roof", "12  1201–1204", "7  701–704", "L  Sảnh / Lobby", "B1  Bãi xe / Parking"], 4, 1.5, 7.8, 1.1, 1.1, PI);
  l.act("directory", 4, 1.45, 7.8, "directory", "read", 2.4);
  l.textPlane(["THÔNG BÁO · NOTICES", "Bảo trì thang máy 02/11", "Elevator maintenance", "Mất mèo / Lost cat: Bơ"], -13.88, 1.7, 5, 1.6, 1.1, PI / 2, "#6b5534", "#fff4da");
  l.prop(l.model("korean_fire_extinguisher_01", 13.6, 0, -8, 0, 1), 3);
  // staff rooms
  b.wall("z", -10, 10, 14, [{ c: -5, w: 1.2 }, { c: 5, w: 1.2 }], { mat: m("walnut"), h: H });
  b.wall("x", 14, 21, -10, [], { mat: m("paint"), h: 3.2 });
  b.wall("x", 14, 21, 0, [], { mat: m("paint"), h: 3.2 });
  b.wall("x", 14, 21, 10, [], { mat: m("paint"), h: 3.2 });
  b.wall("z", -10, 10, 21, [], { mat: m("paint"), h: 3.2 });
  l.door("security_door", 14, -5, "z", "locked", "metalDark", 1.2, "secDoor");
  l.door("mgmt_door", 14, 5, "z", "closed", "walnut", 1.2, "mgmtDoor");
  l.textPlane(["AN NINH · SECURITY"], 13.88, 2.55, -5, 1.6, 0.26, -PI / 2);
  l.textPlane(["BAN QUẢN LÝ · MANAGEMENT"], 13.88, 2.55, 5, 1.8, 0.26, -PI / 2);
  b.box("black", 13.86, 1.25, -4.1, 0.04, 0.24, 0.18);
  // security office: CCTV wall
  const feeds = document.createElement("canvas");
  feeds.width = 1024; feeds.height = 512;
  const g = feeds.getContext("2d")!;
  for (let i = 0; i < 16; i++) {
    const x = (i % 4) * 256, y = ((i / 4) | 0) * 128;
    g.fillStyle = "#0b1412"; g.fillRect(x, y, 256, 128);
    g.strokeStyle = "#54706a"; g.lineWidth = 2;
    for (let k = -3; k <= 3; k++) { g.beginPath(); g.moveTo(x + 128, y + 46); g.lineTo(x + 128 + k * 60, y + 128); g.stroke(); }
    g.strokeRect(x + 96, y + 30, 64, 40); g.strokeRect(x + 3, y + 3, 250, 122);
    g.fillStyle = "#9fd8c4"; g.font = "14px monospace"; g.fillText(`CAM ${String(i + 1).padStart(2, "0")}  21:4${i % 9}`, x + 10, y + 20);
    if (i === 6) { g.fillStyle = "#020403"; g.beginPath(); g.ellipse(x + 128, y + 78, 13, 34, 0, 0, 7); g.fill(); g.beginPath(); g.arc(x + 128, y + 40, 10, 0, 7); g.fill(); g.strokeStyle = "#ff5040"; g.strokeRect(x + 3, y + 3, 250, 122); }
  }
  const ft = new THREE.CanvasTexture(feeds);
  ft.colorSpace = THREE.SRGBColorSpace;
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.2), new THREE.MeshBasicMaterial({ map: ft }));
  wall.position.set(20.86, 1.8, -5);
  wall.rotation.y = -PI / 2;
  l.group.add(wall);
  b.box("metalDark", 20.9, 1.8, -5, 0.06, 2.36, 4.76);
  b.box(m("walnut"), 19.3, 0.74, -5, 0.9, 0.06, 4);
  for (const z of [-6.8, -3.2]) b.box("metalDark", 19.3, 0.37, z, 0.8, 0.72, 0.08);
  b.collide(19.3, -5, 0.9, 4, 0, 0.8);
  for (const z of [-6, -4.4]) { b.box("black", 19.45, 1.05, z, 0.05, 0.36, 0.6); b.box("screen", 19.42, 1.05, z, 0.004, 0.32, 0.56); }
  b.box("black", 19.1, 0.8, -3.5, 0.2, 0.06, 0.3);
  l.model("dining_chair_02", 18.2, 0, -5.8, PI / 2, 1);
  l.act("cctv", 19.6, 1.45, -5, "cctv", "inspect", 2.8);
  l.shots.push({ id: "ev_cctv", pos: new THREE.Vector3(20.8, 1.8, -5) });
  // emergency console
  b.box("metalDark", 17.5, 0.55, -9.5, 1.4, 1.1, 0.6);
  b.box(m("redGlow"), 17.1, 1.13, -9.4, 0.12, 0.05, 0.12);
  b.box("screen", 17.7, 1.35, -9.72, 0.6, 0.36, 0.02);
  b.collide(17.5, -9.5, 1.4, 0.6);
  l.textPlane(["KHẨN CẤP · EMERGENCY"], 17.5, 1.9, -9.87, 1.6, 0.26, 0, "#5a0c08", "#ffd8d0");
  l.act("console", 17.5, 1.2, -9.2, "console", "inspect", 2.4);
  l.model("drawer_cabinet", 15.2, 0, -9.3, 0, 1, true);
  l.act("drawer", 15.2, 0.85, -9.0, "drawer", "open", 2.2);
  l.panel(17.5, 3.2, -5, true, 8);
  // management office
  l.model("metal_office_desk", 18.6, 0, 6, -PI / 2, 1, true);
  shelf(l, 20.7, 2.4, 3, true);
  b.box("red", 18.5, 0.86, 5.6, 0.3, 0.07, 0.4, 0.4);
  l.act("mgmt_log", 18.5, 0.95, 5.6, "ev_log", "inspect", 2.4);
  l.shots.push({ id: "ev_log", pos: new THREE.Vector3(18.5, 0.9, 5.6) });
  b.box("black", 18.7, 0.88, 6.5, 0.16, 0.05, 0.22);
  l.act("tape", 18.7, 0.95, 6.5, "tape", "take", 2.4);
  l.panel(17.5, 3.2, 5, false, 6, true);
  l.spawn.fromCourt = [0, 8.3, 0];
  l.spawn.fromElevator = [0.3, -8.2, PI];
  l.spawn.fromStairs = [8, -8.2, PI];
  l.spawn.start = [0, 8.3, 0];
  l.patrol = [[-10, 3], [10, -6], [-10, -8], [4, 6]];
  dressLobby(l);
  l.act("resident", -4.4, 1.3, -3.3, "resident", "talk", 2.6);
  return l.finish();
}

// ---------------------------------------------------------------- residential floors
type Unit = { n: string; x0: number; north: boolean; theme: string };

function apartment(l: Level, u: Unit) {
  const b = l.b;
  const s = u.north ? -1 : 1;
  const x0 = u.x0, x1 = x0 + 10;
  const Z = (d: number) => s * (1.6 + d); // depth from the corridor wall
  const doorX = x0 + 3;
  b.floor(m(u.theme === "voss" ? "walnut" : "parquet"), x0, x1, Math.min(Z(0), Z(8)), Math.max(Z(0), Z(8)), 0.004);
  b.wall("z", Math.min(Z(0), Z(8)), Math.max(Z(0), Z(8)), x0, [], { mat: m("paint") });
  b.wall("z", Math.min(Z(0), Z(8)), Math.max(Z(0), Z(8)), x1, [], { mat: m("paint") });
  l.glazing("x", x0, x1, Z(8), 3.2);
  b.box("concrete", x0 + 5, -0.12, Z(8.8), 10, 0.18, 1.5);
  b.box("glass", x0 + 5, 0.55, Z(9.5), 10, 1.05, 0.02);
  b.box("chrome", x0 + 5, 1.1, Z(9.5), 10, 0.05, 0.06);
  b.wall("z", Math.min(Z(0), Z(8)), Math.max(Z(0), Z(8)), x0 + 6, [{ c: Z(2.6), w: 1.3 }], { mat: m("paint"), t: 0.14 });
  const id = "door_" + u.n;
  const initial = u.n === "702" ? "broken" : u.n === "1203" ? "locked" : "closed";
  l.door(id, doorX, s * 1.6, "x", initial, "walnut", 1.2, "a" + u.n);
  l.textPlane([u.n], doorX + 0.95, 1.6, s * 1.47, 0.42, 0.2, u.north ? 0 : PI, "#241a10", "#e8c987");
  l.lamp(x0 + 3, 2.7, Z(4), u.theme === "hideout" ? 0x88a0c0 : 0xffd6a0, u.theme === "silent" ? 3 : 8, 9, u.theme === "forced");
  l.lamp(x0 + 8, 2.6, Z(5), u.theme === "hideout" ? 0xff7060 : 0xbfd0ff, 4, 6);
  b.box(m("lamp"), x0 + 3, 3.18, Z(4), 0.7, 0.02, 0.7);
  if (u.theme === "locked") return;
  // shared furniture
  counter(l, x0 + 0.45, Z(2.2), 2.4, true);
  l.model("sofa_03", x0 + 2.6, 0, Z(5.2), u.north ? PI : 0, 1, true);
  l.model("modern_coffee_table_01", x0 + 2.6, 0, Z(6.5), 0, 1, true);
  b.floor(m("carpet"), x0 + 1.2, x0 + 4.2, Math.min(Z(4.8), Z(7)), Math.max(Z(4.8), Z(7)), 0.012);
  b.box(m("walnut"), x0 + 5.7, 0.25, Z(6), 0.45, 0.5, 1.5);
  l.model("television_02", x0 + 5.68, 0.5, Z(6), -PI / 2, 1);
  b.collide(x0 + 5.7, Z(6), 0.45, 1.5, 0, 0.9);
  bed(l, x0 + 8.6, Z(5.8), u.north ? 0 : PI, u.theme === "kids" ? "curtain" : "sheet");
  l.hide("hide_" + u.n, x0 + 9.45, Z(1.2), PI / 2);
  l.model("potted_plant_02", x0 + 0.6, 0, Z(7.3), x0, 1.3);
  l.textPlane(["▒"], x0 + 0.12, 1.8, Z(5.6), 1.2, 0.8, PI / 2, "#4a5a66", "#c8b89a");
  clutterShoes(l, doorX - 1.5, s * 1.25, u.theme === "kids" ? 4 : 2);
  const table = () => {
    l.model("dining_table", x0 + 4.6, 0, Z(2), PI / 2, 0.75, true);
    l.model("dining_chair_02", x0 + 3.9, 0, Z(2), PI / 2, 1);
  };
  switch (u.theme) {
    case "kids":
      table();
      for (let i = 0; i < 12; i++) b.box(m((["red", "yellow", "carBlue", "leaf"] as M[])[i % 4]), x0 + 2 + Math.random() * 2.5, 0.06, Z(3.4 + Math.random()), 0.1, 0.1, 0.1, i);
      b.ball("red", x0 + 1.5, 0.14, Z(4), 0.14);
      b.box("paper", x0 + 0.5, 1.7, Z(2.2), 0.02, 0.3, 0.22);
      l.act("family_note", x0 + 0.8, 1.4, Z(2.2), "family", "read");
      break;
    case "forced": {
      // splintered frame, overturned things, blood
      for (let i = 0; i < 14; i++) b.box(m("walnut"), doorX + (Math.random() - 0.5) * 1.8, 0.03, Z(Math.random() * 1.4), 0.04 + Math.random() * 0.2, 0.03, 0.03, Math.random() * 3);
      b.box(m("walnut"), x0 + 4.4, 0.35, Z(3), 1.3, 0.06, 0.8, 0.5, 1.3);
      b.decal("splat", doorX + 0.3, 0.02, Z(1.6), 1.6, 1.6, "up");
      b.decal("drag", x0 + 6, 0.022, Z(2.6), 2.4, 0.9, "up", 0.2);
      l.shots.push({ id: "ev_door", pos: new THREE.Vector3(doorX, 1.1, s * 1.6) });
      const bat = l.model("baseball_bat", x0 + 4.9, 0.06, Z(4.2), 1.1, 1);
      bat.rotation.z = PI / 2;
      l.act("w_bat", x0 + 4.9, 0.3, Z(4.2), "bat", "take", 2.3, bat);
      break;
    }
    case "silent":
      table();
      b.box("black", x0 + 4.6, 0.82, Z(2), 0.22, 0.1, 0.18);
      l.act("ringing", x0 + 4.6, 0.95, Z(2), "radio", "inspect");
      break;
    case "moved":
      for (let i = 0; i < 6; i++) l.prop(l.model("cardboard_box_01", x0 + 1.4 + (i % 3) * 0.55, i > 2 ? 0.34 : 0, Z(3.3), i, 1));
      break;
    case "shopping":
      for (let i = 0; i < 5; i++) l.loose(m(i % 2 ? "paper" : "carRed"), doorX + 0.5 + i * 0.22, 0.18, Z(0.5 + (i % 3) * 0.2), 0.2, 0.36, 0.16, i, 0.05);
      l.act("bags", doorX + 0.8, 0.45, Z(0.7), "bags", "inspect");
      break;
    case "voss":
      shelf(l, x0 + 5.75, Z(4), 1.8, true);
      l.model("metal_office_desk", x0 + 4, 0, Z(2.3), u.north ? 0 : PI, 0.9, true);
      for (let i = 0; i < 9; i++) l.paper(x0 + 3.6 + Math.random() * 0.8, 0.8 + i * 0.004, Z(2.1 + Math.random() * 0.4), Math.random() * 3);
      l.textPlane(["PROTOCOL LULLABY", "ST. AUBREY"], x0 + 4, 0.85, Z(2.3), 0.5, 0.36, 0, "#d8cfb4", "#701810").rotation.set(-PI / 2, 0, 0);
      l.shots.push({ id: "ev_research", pos: new THREE.Vector3(x0 + 4, 0.85, Z(2.3)) });
      b.box("black", x0 + 4.5, 0.84, Z(2.2), 0.14, 0.05, 0.2);
      l.act("sc_recording", x0 + 4.5, 0.95, Z(2.2), "recording", "inspect");
      l.brace(id, [doorX + 1.6, s * 2.05], [doorX, s * 2.05], 1.3, 0.55);
      break;
    case "hideout": {
      const names = ["VOSS ?", "HÀ ✕", "ORTEGA ✕", "PIKE ✕", "09 → 10 ?"];
      l.textPlane(names, x0 + 6.09, 1.7, Z(5.4), 2.6, 1.6, PI / 2, "#3a3732", "#a81a10");
      l.shots.push({ id: "ev_wall", pos: new THREE.Vector3(x0 + 6.1, 1.7, Z(5.4)) });
      b.soft(m("fabric"), x0 + 1.2, 0.12, Z(3.8), 0.8, 0.18, 1.9, 0.2);
      for (let i = 0; i < 14; i++) l.paper(x0 + 1.5 + Math.random() * 3, 0.02 + i * 0.001, Z(2.8 + Math.random() * 1.6), Math.random() * 3);
      l.paper(x0 + 2.6, 0.45, Z(6.5));
      l.act("kc_drawing", x0 + 2.4, 0.55, Z(6.4), "drawing", "inspect");
      l.paper(x0 + 1.2, 0.23, Z(3.8), 1);
      l.act("kc_letter", x0 + 1.2, 0.45, Z(3.8), "letter", "read");
      break;
    }
    default:
      table();
  }
}

function floorLevel(id: "f7" | "f12", num: string) {
  const top = id === "f12";
  const l = new Level(id, { fog: top ? 0x0b0d10 : 0x0e0c0a, density: top ? 0.024 : 0.018, amb: top ? 0.55 : 0.66, sky: 0xaab4c4, sun: 0.1 });
  const b = l.b;
  l.bounds = [-16.5, 16.5, -10, 10];
  b.floor(m("carpet"), -16, 16, -1.6, 1.6);
  b.floor("concrete", -16, 16, -9.6, -1.6, -0.006);
  b.floor("concrete", -16, 16, 1.6, 9.6, -0.006);
  b.ceil(-16, 16, -9.6, 9.6, 3.2, m("paint"));
  const themes: [string, string, string, string] = top ? ["shopping", "voss", "locked", "hideout"] : ["kids", "forced", "silent", "moved"];
  const units: Unit[] = [
    { n: num + "01", x0: -14, north: true, theme: themes[0] },
    { n: num + "02", x0: 2, north: true, theme: themes[1] },
    { n: num + "03", x0: -14, north: false, theme: themes[2] },
    { n: num + "04", x0: 2, north: false, theme: themes[3] },
  ];
  for (const s of [-1, 1]) {
    const gaps = units.filter((u) => u.north === s < 0).map((u) => ({ c: u.x0 + 3, w: 1.2 }));
    b.wall("x", -16, 16, s * 1.6, gaps, { mat: m("walnut") });
    // neighbouring doors that stay shut
    for (const x of [-1.5, 13.5]) {
      b.box(m("walnut"), x, 1.15, s * 1.48, 1.1, 2.3, 0.04);
      b.box(m("brass"), x + 0.38, 1.05, s * 1.44, 0.12, 0.03, 0.03);
      clutterShoes(l, x - 0.4, s * 1.28, 2);
    }
  }
  units.forEach((u) => apartment(l, u));
  b.wall("z", -1.6, 1.6, -16, []);
  b.wall("z", -1.6, 1.6, 16, []);
  b.wall("x", -16, -14, -9.6, []); b.wall("x", -16, -14, 9.6, []);
  // elevator (west) and stairs (east)
  for (const z of [-0.56, 0.56]) b.box("chrome", -15.86, 1.2, z, 0.05, 2.4, 1.08);
  b.box("black", -15.87, 1.2, 1.35, 0.03, 0.3, 0.14);
  b.box(m("greenGlow"), -15.84, 1.25, 1.35, 0.01, 0.05, 0.05);
  l.act("elevator", -15.6, 1.2, 0.4, "elevator", "open", 2.4);
  b.box("metalDark", 15.86, 1.15, 0, 0.05, 2.3, 1.2);
  l.textPlane(["EXIT · LỐI THOÁT"], 15.86, 2.55, 0, 1.2, 0.3, -PI / 2, "#0d3a20", "#c8ffd4");
  l.act("stairs", 15.6, 1.2, 0, "stairs", "open", 2.4);
  l.textPlane([`TẦNG ${num} · FLOOR ${num}`], -15.85, 2.75, 0, 1.6, 0.34, PI / 2);
  for (const x of [-11, -5, 1, 7, 13]) l.panel(x, 3.2, 0, top, top ? 4 : 6, x === 1 || (top && x === -5));
  l.lamp(15.3, 2.4, 0, 0x40ff80, 2, 4);
  l.lamp(-15, 2.4, -1, 0xff4030, 1.5, 4);
  for (const x of [-7.5, 9.5]) {
    const ext = l.model("korean_fire_extinguisher_01", x, 0, -1.3, 0, 1);
    if (x < 0 && !top) l.act("w_extinguisher", x, 0.5, -1.25, "extinguisher", "take", 2.2, ext);
    else l.prop(ext, 3);
  }
  l.model("security_camera_01", 12, 2.8, 1.45, PI, 1);
  l.prop(l.model("potted_plant_01", -2.8, 0, 1.25, 0, 1.3), 2.5);
  l.prop(l.model("cardboard_box_01", 0.2, 0, -1.3, 0.4, 1));
  l.prop(l.model("cardboard_box_01", 0.3, 0.34, -1.3, 0.1, 0.7), 0.6);
  for (let i = 0; i < 3; i++) l.loose("black", 14.4 + i * 0.3, 0.18, 1.3, 0.34, 0.36, 0.34, i, 0.14, 1);
  l.loose("plastic", 10.2, 0.12, -1.35, 0.09, 0.24, 0.09, 0, 0.045, 0.3);
  b.box("black", -3.6, 0.02, 0.4, 0.08, 0.012, 0.16, 1.1);
  l.textPlane(["SƠ TÁN · EVACUATION", "▲ cầu thang bộ / use stairs"], 0.9, 1.7, -1.49, 1, 0.5, 0, "#d8d0c0", "#8a1810");
  if (top) {
    l.textPlane(["ĐỪNG MỞ CỬA", "DON'T OPEN. HE KNOWS", "THE NAMES"], 8.2, 1.7, -1.49, 2.2, 1, 0, "#cfc8ba", "#6a0a06");
    l.shots.push({ id: "ev_message", pos: new THREE.Vector3(8.2, 1.7, -1.5) });
    b.decal("splat", 8, 0.02, -0.6, 1.4, 1.4, "up");
  } else {
    b.decal("drag", 6.5, 0.02, -0.4, 3.4, 1, "up", 0.1);
    b.decal("splat", 4.4, 0.022, -1, 0.8, 0.8, "up");
  }
  skyline(l, top ? -38 : -22, 45, 120, 0x141e36);
  l.spawn.fromElevator = [-14.2, 0, -PI / 2];
  l.spawn.fromStairs = [14.2, 0, PI / 2];
  l.spawn.start = [-14.2, 0, -PI / 2];
  l.patrol = [[-12, 0], [12, 0], [-11, -5], [5, 4], [5, -4], [-1, 0]];
  return l.finish();
}

// ---------------------------------------------------------------- stairwell
function stairs() {
  const l = new Level("stairs", { amb: 0.6, sky: 0xb8c4cc, density: 0.02 });
  const b = l.b;
  l.bounds = [-4, 4, -4, 4];
  b.floor("concrete", -4, 4, -4, 4);
  b.ceil(-4, 4, -4, 4, 9);
  for (const s of [-4, 4]) { b.wall("x", -4, 4, s, [], { mat: "concrete", h: 9 }); b.wall("z", -4, 4, s, [], { mat: "concrete", h: 9 }); }
  b.collide(0, 0, 2.6, 2.6);
  b.box("concreteDark", 0, 4.5, 0, 0.5, 9, 0.5);
  for (let i = 0; i < 44; i++) {
    const side = ((i / 11) | 0) % 4, k = (i % 11) / 11;
    const y = 2.5 + i * 0.145, p = -2.9 + k * 5.8;
    const [x, z] = side === 0 ? [p, -3.3] : side === 1 ? [3.3, p] : side === 2 ? [-p, 3.3] : [-3.3, -p];
    b.box("concreteDark", x, y, z, side % 2 ? 1.3 : 0.55, 0.16, side % 2 ? 0.55 : 1.3);
    b.box("black", x * 0.8, y + 0.9, z * 0.8, 0.06, 0.05, 0.06);
    b.box("black", x * 0.8, y + 0.5, z * 0.8, 0.025, 0.8, 0.025);
  }
  for (let i = 0; i < 7; i++) b.box("concreteDark", -0.9 + i * 0.3, 0.09 + i * 0.16, -1.55, 0.3, 0.18 + i * 0.32, 0.5);
  const doorway = (id: string, x: number, z: number, ry: number, label: string, text: string) => {
    const nx = Math.sin(ry), nz = Math.cos(ry);
    b.box("metalDark", x, 1.1, z, Math.abs(nz) * 1.2 + 0.06, 2.2, Math.abs(nx) * 1.2 + 0.06);
    b.box("chrome", x + nx * 0.07 + nz * 0.4, 1.05, z + nz * 0.07 - nx * 0.4, 0.08, 0.04, 0.08);
    l.textPlane([text], x + nx * 0.05, 2.45, z + nz * 0.05, 1.2, 0.34, ry, "#0d3a20", "#e0ffe8");
    l.act(id, x + nx * 0.2, 1.15, z + nz * 0.2, label, "open", 2.4);
  };
  doorway("go_lobby", 0, 3.86, PI, "fLobby", "L · SẢNH");
  doorway("go_b1", -3.86, 0, PI / 2, "fB1", "B1 · BÃI XE");
  doorway("go_f7", 3.86, 0, -PI / 2, "f7", "7F");
  doorway("go_f12", -1.8, -3.86, 0, "f12", "12F");
  doorway("go_roof", 1.8, -3.86, 0, "fRoof", "R · SÂN THƯỢNG");
  l.lamp(0, 2.9, 2.6, 0xdfe8ff, 9, 9);
  l.lamp(-2.6, 3, -2.4, 0xdfe8ff, 7, 9, true);
  l.lamp(2.6, 6, 0, 0xffd6a0, 8, 10);
  b.box("coolLamp" as never, 0, 3, 3.82, 0.6, 0.1, 0.05);
  l.spawn.start = [0, 2.4, 0];
  return l.finish();
}

// ---------------------------------------------------------------- roof
function roof() {
  const l = new Level("roof", { fog: 0x0e1628, density: 0.008, amb: 0.9, sun: 0.7, sky: 0x8aa0cc, bg: 0x0b1222 });
  const b = l.b;
  l.bounds = [-14, 14, -10, 10];
  b.floor(m("pave"), -14, 14, -10, 10);
  b.floor(m("walnut"), -5, 5, -3, 6, 0.01);
  for (const [axis, from, to, at] of [["x", -14, 14, -10], ["x", -14, 14, 10], ["z", -10, 10, -14], ["z", -10, 10, 14]] as const) {
    b.wall(axis, from, to, at, [], { mat: "concrete", h: 1.15, t: 0.35 });
  }
  b.box("concrete", -11, 1.4, -8, 4, 2.8, 3);
  b.collide(-11, -8, 4, 3);
  b.box("metalDark", -11, 1.15, -6.46, 1.2, 2.3, 0.06);
  l.textPlane(["CẦU THANG · STAIRS"], -11, 2.55, -6.45, 1.8, 0.26, 0, "#0d3a20", "#e0ffe8");
  l.act("stairs", -11, 1.2, -6.2, "stairs", "open", 2.4);
  // pergola terrace
  for (const x of [-4, 4]) for (const z of [-1.5, 4.5]) { b.box(m("walnut"), x, 1.5, z, 0.16, 3, 0.16); b.collide(x, z, 0.2, 0.2); }
  for (let z = -1.5; z <= 4.6; z += 0.5) b.box(m("walnut"), 0, 3.05, z, 8.6, 0.08, 0.1);
  for (let x = -3.6; x <= 3.6; x += 0.9) { b.ball(m("lamp"), x, 2.85, 1.5, 0.06); }
  l.lamp(0, 2.6, 1.5, 0xffd09a, 14, 11);
  l.model("dining_table", -1.8, 0, 1.5, 0, 0.8, true);
  l.model("painted_wooden_bench", 2.4, 0, 0.3, 0, 1, true);
  for (const [x, z, w, d] of [[-9, 8, 6, 1.4], [8, 8, 6, 1.4], [12.5, 2, 1.4, 6], [-12.5, 2, 1.4, 6]]) { hedge(l, x, z, w, d); l.lamp(x, 1, z, 0xffc880, 3, 4); }
  for (const x of [5, 8]) { b.box("metal", x, 0.6, -7.5, 2, 1.2, 1.6); b.cyl("black", x, 1.22, -7.5, 0.55, 0.06, 18); b.collide(x, -7.5, 2, 1.6); }
  b.cyl("rust", -5, 1.7, -7.5, 1.4, 2.4, 20); b.collide(-5, -7.5, 2.8, 2.8);
  b.box("metalDark", 11.5, 0.8, -8, 1.1, 1.6, 0.6);
  b.box(m("redGlow"), 11.2, 1.35, -7.68, 0.08, 0.08, 0.02);
  b.collide(11.5, -8, 1.1, 0.6);
  b.cyl("metalDark", 12.4, 3, -8.6, 0.06, 6, 8);
  for (const y of [4, 5, 5.8]) b.box("metal", 12.4, y, -8.6, 0.8, 0.05, 0.05);
  b.ball(m("redGlow"), 12.4, 6.1, -8.6, 0.09);
  l.act("relay", 11.5, 1.2, -7.6, "relay", "use", 2.4);
  l.lamp(11, 2, -7, 0xff8060, 3, 5);
  facadeTower(l, -36, -20, 16, 16, 20, false, -42);
  facadeTower(l, 34, -26, 16, 16, 23, false, -42);
  skyline(l, -48, 60, 150, 0x141e36, 90);
  l.spawn.fromStairs = [-11, -5, PI];
  l.spawn.start = [-11, -5, PI];
  l.patrol = [[11, -5], [11, 5], [0, 8], [-10, 5], [2, -5]];
  return l.finish();
}

// ---------------------------------------------------------------- parking
function parking() {
  const l = new Level("parking", { fog: 0x070a0a, density: 0.028, amb: 0.55, sky: 0x8aa0a0, sun: 0.05 });
  const b = l.b;
  l.bounds = [-22, 22, -15, 15];
  b.floor("asphalt", -22, 22, -15, 15);
  b.ceil(-22, 22, -15, 15, 3.1, "concreteDark" as never);
  b.wall("x", -22, 22, -15, [], { mat: "concrete" });
  b.wall("x", -22, 22, 15, [], { mat: "concrete" });
  b.wall("z", -15, 15, -22, [], { mat: "concrete" });
  b.wall("z", -15, 15, 22, [], { mat: "concrete" });
  for (const x of [-14, -7, 0, 7, 14]) for (const z of [-5, 5]) {
    b.box("concrete", x, 1.55, z, 0.6, 3.1, 0.6);
    b.box("yellow", x, 0.6, z, 0.63, 0.25, 0.63);
    b.collide(x, z, 0.6, 0.6);
  }
  for (let x = -10.5; x <= 17.5; x += 3.5) for (const z of [-11.5, 11.5]) b.box("white", x, 0.005, z, 0.1, 0.01, 5);
  dressParking(l);
  l.model("covered_car", 1.7, 0, -11.5, PI, 1, true);
  l.model("covered_car", 19, 0, 3, -PI / 2, 1, true);
  // the van
  b.soft("white", 14, 1.35, -11, 2.2, 2, 4.8, 0, 0.3);
  b.box("darkGlass" as never, 14, 1.85, -8.62, 1.9, 0.7, 0.06);
  for (const x of [13, 15]) for (const z of [-9.4, -12.6]) b.cyl("rubber", x, 0.38, z, 0.38, 0.3, 18, 0, PI / 2);
  l.textPlane(["ST. AUBREY", "CLINICAL TRANSPORT"], 12.88, 1.5, -11, 2.4, 0.9, -PI / 2, "#d5d6d2", "#2a3c44");
  b.collide(14, -11, 2.3, 5);
  l.act("van", 12.6, 1.2, -10.4, "ev_van", "inspect", 2.6);
  l.shots.push({ id: "ev_van", pos: new THREE.Vector3(12.85, 1.4, -11) });
  // pump room
  b.wall("x", -22, -14, -7, [{ c: -16, w: 1.4 }], { mat: "concrete" });
  b.wall("z", -15, -7, -14, [], { mat: "concrete" });
  l.door("pump_door", -16, -7, "x", "closed", "rust", 1.4, "hatch");
  l.textPlane(["PHÒNG BƠM · PUMP ROOM"], -16, 2.55, -6.88, 2, 0.3, 0, "#5a4a0c", "#fff0b0");
  for (const x of [-20.8, -19.2]) { b.cyl("rust", x, 0.6, -14, 0.5, 1.2, 16); b.cyl("metal", x, 2.1, -14.4, 0.14, 2, 10); b.collide(x, -14, 1, 1); }
  b.tube("rust", [[-21.7, 2.6, -8], [-19, 2.7, -12], [-15, 2.6, -14.6]], 0.12);
  b.cyl("rust", -18, 0.03, -11, 0.75, 0.06, 24);
  b.torus("metal", -18, 0.12, -11, 0.28, 0.035, PI / 2);
  for (let i = -2; i <= 2; i++) b.box("metalDark", -18 + i * 0.24, 0.075, -11, 0.05, 0.03, 1.2);
  l.act("hatch", -18, 0.45, -11, "hatch", "open", 2.4);
  const g = document.createElement("canvas");
  g.width = g.height = 256;
  const c = g.getContext("2d")!;
  c.strokeStyle = "#b02014"; c.lineWidth = 14;
  c.beginPath(); c.arc(128, 96, 62, -1.2, PI * 1.62); c.stroke();
  for (const y of [180, 205, 230]) { c.beginPath(); c.moveTo(60, y); c.lineTo(196, y); c.stroke(); }
  const t = new THREE.CanvasTexture(g);
  const sym = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.6, emissive: 0x200000 }));
  sym.position.set(-21.88, 1.6, -11);
  sym.rotation.y = PI / 2;
  l.group.add(sym);
  l.act("sc_symbol", -21.7, 1.6, -11, "symbol", "inspect", 2.6);
  l.paper(-14.6, 0.9, -13, 0.4);
  b.box("metalDark", -14.5, 0.43, -13, 0.6, 0.86, 1.2);
  b.collide(-14.5, -13, 0.6, 1.2);
  l.act("kc_photo", -14.7, 1.0, -13, "photo", "take", 2.3);
  // tools
  b.box("metalDark", -6, 0.45, 13.8, 1.4, 0.9, 0.7);
  b.collide(-6, 13.8, 1.4, 0.7);
  const wr = l.model("pipe_wrench", -6, 0.93, 13.8, 0.5, 1);
  l.act("w_wrench", -6, 1.05, 13.6, "wrench", "take", 2.3, wr);
  // lift + stairs
  for (const x of [-0.56, 0.56]) b.box("chrome", x, 1.2, 14.86, 1.08, 2.4, 0.05);
  l.act("elevator", 0.4, 1.2, 14.6, "elevator", "open", 2.4);
  b.box("metalDark", 9, 1.15, 14.86, 1.2, 2.3, 0.05);
  l.textPlane(["CẦU THANG · STAIRS"], 9, 2.55, 14.86, 1.8, 0.28, PI, "#0d3a20", "#e0ffe8");
  l.act("stairs", 9, 1.2, 14.6, "stairs", "open", 2.4);
  l.textPlane(["B1"], 4, 2.2, 14.86, 0.9, 0.9, PI, "#0c2a4a", "#ffffff");
  ceilLamps(l, 3.1, [-17, -3, 10], [-9, 9], true, 8, 2);
  l.panel(19, 3.1, 0, true, 6, true);
  l.panel(-18, 3.1, -11, false, 5, true);
  l.lamp(0.4, 2.4, 13, 0xffd6a0, 6, 7);
  l.spawn.fromElevator = [0.3, 13.2, 0];
  l.spawn.fromStairs = [9, 13.2, 0];
  l.spawn.start = [0.3, 13.2, 0];
  l.patrol = [[-10, 0], [10, 0], [18, -12], [-10, -9], [8, 8]];
  return l.finish();
}

// ---------------------------------------------------------------- the drain (chase)
function water(l: Level, w: number, d: number, z: number, y: number, color = 0x0a1c18, mirror = 0.6) {
  const mesh = waterPlane(w, d, 0, y, z, { color, opacity: 0.9, mirror });
  l.group.add(mesh);
  return mesh;
}

/** things that drift, and low cold mist lying on the water */
function sewerLife(l: Level, spanX: number, z0: number, z1: number, mist: number) {
  const mats_ = [0x3a2a1c, 0x5a5a4e, 0x8a8478].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.45 }));
  const bits = Array.from({ length: 26 }, (_, i) => {
    const o = new THREE.Mesh(i % 3 ? new THREE.BoxGeometry(0.28, 0.03, 0.1) : new THREE.CapsuleGeometry(0.04, 0.16, 3, 8), mats_[i % 3]);
    o.position.set(((i * 7.31) % 1) * spanX * 2 - spanX, 0.135, z0 + ((i * 3.77) % 1) * (z1 - z0));
    o.rotation.set(i % 3 ? 0 : PI / 2, i * 2.1, 0);
    l.group.add(o);
    return o;
  });
  // bubbles rise in small clusters
  const bubble = new THREE.MeshPhysicalMaterial({ color: 0x9ab8b0, roughness: 0.05, transparent: true, opacity: 0.35 });
  const foam = Array.from({ length: 18 }, (_, i) => {
    const o = new THREE.Mesh(new THREE.SphereGeometry(0.02 + (i % 3) * 0.012, 8, 6), bubble);
    o.position.set(Math.sin(i * 5.3) * spanX * 0.8, 0.12, z0 + ((i * 0.618) % 1) * (z1 - z0));
    l.group.add(o);
    return o;
  });
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, "rgba(190,220,210,.55)");
  grad.addColorStop(1, "rgba(190,220,210,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const fogMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: mist, depthWrite: false });
  const banks = Array.from({ length: 22 }, (_, i) => {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), fogMat);
    o.rotation.x = -PI / 2;
    o.position.set(Math.sin(i * 2.7) * spanX, 0.2 + (i % 4) * 0.07, z0 + ((i * 0.381) % 1) * (z1 - z0));
    l.group.add(o);
    return o;
  });
  l.anim.push((t, dt) => {
    bits.forEach((o, i) => {
      o.position.z += dt * (0.05 + (i % 4) * 0.02);
      if (o.position.z > z1) o.position.z = z0;
      o.position.y = 0.135 + Math.sin(t * 1.6 + i) * 0.012;
      o.rotation.y += dt * 0.08 * (i % 2 ? 1 : -1);
    });
    foam.forEach((o, i) => o.scale.setScalar(Math.max(0.01, Math.sin((t * 0.8 + i * 0.37) % PI))));
    banks.forEach((o, i) => (o.position.x += Math.sin(t * 0.25 + i) * dt * 0.18));
  });
}

/** a thin drizzle over the courtyard, the source of the rings in the puddles */
function drizzle(l: Level) {
  const n = 700, pos = new Float32Array(n * 6);
  for (let i = 0; i < n; i++) {
    const x = Math.random() * 56 - 28, y = Math.random() * 12, z = Math.random() * 52 - 8;
    pos.set([x, y, z, x + 0.015, y + 0.28, z], i * 6);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const rain = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0x9fb4d0, transparent: true, opacity: 0.22, depthWrite: false }));
  rain.frustumCulled = false;
  rain.name = "drizzle";
  l.group.add(rain);
  const p = geo.attributes.position as THREE.BufferAttribute;
  l.anim.push((_, dt) => {
    for (let i = 0; i < n; i++) {
      let y = p.getY(i * 2) - dt * 9;
      if (y < 0) y += 12;
      p.setY(i * 2, y);
      p.setY(i * 2 + 1, y + 0.28);
    }
    p.needsUpdate = true;
  });
}

function drain() {
  const l = new Level("drain", { fog: 0x030806, density: 0.05, amb: 0.6, sky: 0x6a9a86, sun: 0, bg: 0x020403 });
  const b = l.b;
  l.bounds = [-3, 3, -100, 5];
  b.floor("concreteDark" as never, -2.6, 2.6, -88, 5);
  b.ceil(-2.6, 2.6, -100, 5, 3.2, "concreteDark" as never);
  b.wall("z", -100, 5, -2.6, [], { mat: "concrete" });
  b.wall("z", -100, 5, 2.6, [], { mat: "concrete" });
  b.wall("x", -2.6, 2.6, 5, [], { mat: "concrete" });
  for (let z = 2; z > -100; z -= 6) {
    b.torus("rust", 0, 0.9, z, 2.5, 0.1, 0, 0, PI);
    l.lamp(z % 12 ? 2.2 : -2.2, 2.3, z, z % 18 ? 0xff5030 : 0x80ffb0, 6, 8, z % 24 === 2);
    b.box(z % 18 ? ("redGlow" as never) : ("greenGlow" as never), z % 12 ? 2.46 : -2.46, 2.3, z, 0.06, 0.14, 0.3);
  }
  for (const x of [-2.3, 2.3]) b.tube("rust", [[x, 2.6, 4], [x, 2.5, -40], [x * 0.95, 2.65, -90]], 0.13);
  // ladder
  for (let y = 0.3; y < 3.2; y += 0.32) b.box("rust", 0, y, 4.8, 0.55, 0.04, 0.05);
  // obstacles: weave round debris, duck under pipes
  for (const [x, z] of [[-1.2, -14], [1.2, -24], [-1.2, -46], [1.2, -58], [-1.1, -76]]) {
    for (let i = 0; i < 9; i++) b.box(i % 3 ? "concrete" : "rust", x + (Math.random() - 0.5) * 1.8, 0.15 + i * 0.11, z + (Math.random() - 0.5), 0.9 - i * 0.05, 0.3, 0.6, Math.random() * 3, Math.random() * 0.5);
    b.collide(x, z, 2.6, 0.9, 0, 1.4);
  }
  for (const z of [-35, -68]) {
    b.cyl("rust", 0, 1.45, z, 0.28, 5.2, 16, 0, PI / 2);
    b.box("yellow", 0, 1.45, z, 0.8, 0.6, 0.6);
    const col = b.collide(0, z, 5.2, 0.4, 0, 1.5);
    col.door = "lowpipe";
  }
  water(l, 5.2, 106, -48, 0.14);
  sewerLife(l, 2.2, -96, 2, 0.1);
  // the walkway that fails
  for (let z = -88; z > -100; z -= 0.6) b.box("rust", 0, -0.04, z, 5.2, 0.08, 0.5);
  for (const x of [-2.2, 2.2]) b.box("metalDark", x, 0.9, -94, 0.08, 0.08, 12);
  b.wall("x", -2.6, 2.6, -100, [], { mat: "concrete" });
  l.spawn.start = [0, 3.2, 0];
  return l.finish();
}

// ---------------------------------------------------------------- below St. Aubrey
let curled: THREE.BufferGeometry | null = null;
/** a subject curled in its tank; one mesh, shared by every jar */
function specimen(l: Level, x: number, z: number, turn: number) {
  const P = (a: number, b: number, c: number) => new THREE.Vector3(a, b, c);
  const seg = (a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number) => ({ a, b, ra, rb, bone: 0 });
  curled ??= blobMesh([
    seg(P(0, 0.55, 0.14), P(0, 0.5, 0.16), 0.17, 0.15),
    seg(P(0, 0.42, 0.06), P(0, 0.15, -0.12), 0.07, 0.15),
    seg(P(0, 0.15, -0.12), P(0, -0.25, -0.06), 0.15, 0.1),
    ...[-1, 1].flatMap((s) => [
      seg(P(s * 0.15, 0.3, 0), P(s * 0.2, -0.02, 0.18), 0.05, 0.035),
      seg(P(s * 0.2, -0.02, 0.18), P(s * 0.05, 0.3, 0.3), 0.035, 0.022),
      seg(P(s * 0.09, -0.26, -0.04), P(s * 0.15, 0.04, 0.26), 0.075, 0.045),
      seg(P(s * 0.15, 0.04, 0.26), P(s * 0.07, -0.4, 0.14), 0.045, 0.028),
    ]),
    seg(P(0, -0.25, -0.06), P(0.1, -0.85, 0.05), 0.022, 0.008),
    { ...seg(P(-0.06, 0.56, 0.3), P(-0.06, 0.56, 0.3), 0.04, 0.04), cut: true },
    { ...seg(P(0.06, 0.55, 0.3), P(0.06, 0.55, 0.3), 0.032, 0.032), cut: true },
  ], 0.02, 0.05, (p) => new THREE.Color(0xa89a8c).multiplyScalar(0.6 + noise3(p.x * 11, p.y * 11, p.z * 11) * 0.7), 0.012);
  const mesh = new THREE.Mesh(curled, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, clearcoat: 0.8, emissive: 0x0a2a1c }));
  mesh.position.set(x, 1.85, z);
  mesh.rotation.y = turn * 0.3;
  l.group.add(mesh);
  l.anim.push((t) => (mesh.position.y = 1.85 + Math.sin(t * 0.5 + turn) * 0.06));
}

function depths() {
  const l = new Level("depths", { fog: 0x061614, density: 0.028, amb: 1.25, sky: 0x5a9c92, ground: 0x101a14, sun: 0.1, bg: 0x020706 });
  const b = l.b;
  l.bounds = [-18, 18, -18, 18];
  b.floor("concreteDark" as never, -18, 18, -18, 18, -0.02);
  for (const s of [-18, 18]) { b.wall("x", -18, 18, s, [], { mat: "tileGreen", h: 11 }); b.wall("z", -18, 18, s, [], { mat: "tileGreen", h: 11 }); }
  water(l, 36, 36, 0, 0.12, 0x020a08, 0.28);
  sewerLife(l, 16, -17, 17, 0.14);
  for (let x = -12; x <= 12; x += 8) for (let z = -8; z <= 8; z += 16) {
    b.cyl("concrete", x, 5.5, z, 0.7, 11, 14);
    b.collide(x, z, 1.4, 1.4);
  }
  for (const y of [5.4, 7.8]) { b.box("rust", 0, y, -12, 34, 0.14, 1.6); b.box("metalDark", 0, y + 0.9, -11.25, 34, 0.06, 0.06); }
  b.tube("rust", [[-17, 8, 10], [-4, 6.4, 6], [6, 9, 9], [17, 7, 2]], 0.3);
  for (const x of [-15, -11.5, 11.5, 15]) {
    b.cyl("metalDark", x, 0.25, -15, 1, 0.5, 20);
    b.cyl("glass", x, 1.9, -15, 0.85, 2.8, 20);
    b.cyl("metalDark", x, 3.45, -15, 1, 0.3, 20);
    if (x !== 11.5) specimen(l, x, -15, x * 0.7);
    b.collide(x, -15, 2, 2);
    l.lamp(x, 3, -13.8, 0x50ffc0, 6, 7, x === 11.5);
  }
  for (const [x, z, ry] of [[-10, 3, 0.4], [-6, 9, -0.8], [9, 5, 1.2]]) {
    b.box("rust", x, 0.55, z, 0.9, 0.1, 2, ry);
    b.box("sheet", x, 0.66, z, 0.82, 0.12, 1.8, ry);
    for (const s of [-0.8, 0.8]) b.box("metalDark", x + Math.sin(ry) * s, 0.28, z + Math.cos(ry) * s, 0.8, 0.55, 0.06, ry);
    b.collide(x, z, 1.6, 1.8, 0, 0.8);
  }
  l.textPlane(["ST. AUBREY — SUBLEVEL 4", "DO NOT ILLUMINATE"], 0, 4, -17.86, 8, 1.6, 0, "#0c1a16", "#b8c8a8");
  l.glazing("x", -6, 6, -13.5, 3.6);
  for (const x of [8, 10, 12]) { b.box("metal", x, 0.9, -11, 1.6, 1.8, 0.7); for (const y of [0.5, 1, 1.5]) b.box("black", x, y, -10.63, 0.5, 0.06, 0.03); b.collide(x, -11, 1.6, 0.7); }
  l.act("deep_file", 10, 1.2, -10.5, "deepFile", "inspect", 2.6);
  l.lamp(10, 2.4, -9, 0xfff0c0, 7, 7);
  l.lamp(0, 5, 10, 0x80c8ff, 24, 18);
  l.lamp(-10, 4, -2, 0x60e0b0, 12, 12);
  l.lamp(0, 2.5, -15.5, 0xff3020, 6, 8, true);
  l.spawn.start = [0, 10, 0];
  return l.finish();
}

export function buildLevels(high: boolean): Record<Zone2, Level> {
  return {
    office: office(), flat: flat(), court: court(high), lobby: lobby(), f7: floorLevel("f7", "7"), f12: floorLevel("f12", "12"),
    stairs: stairs(), roof: roof(), parking: parking(), drain: drain(), depths: depths(),
  };
}

export { cloneModel };

import * as THREE from "three";
import type { World } from "./World";
import * as P from "./Props";
import { mats } from "./Materials";

/** Zone A–C: exterior, reception, patient ward and the west corridor. */
export function buildHospital(w: World) {
  const z = w.zones.surface, b = z.builder, host = w.host;
  const F = () => host.data.flags;

  // ---------- exterior ----------
  b.floor("asphalt", -24, 24, 10, 25, -0.001);
  b.floor("ground", -24, 24, 25, 42, -0.001);
  b.floor("asphalt", -2.5, 2.5, 25, 42, 0.004);
  for (const x of [-8, -4.5, 4.5, 8, 11.5]) b.box("white", x, 0.012, 14.5, 0.1, 0.004, 3.6);
  b.collide(-24, 26, 1, 34); b.collide(24, 26, 1, 34); b.collide(0, 41, 50, 1);
  // fence and gate
  for (const [a, c] of [[-24, -2], [2, 24]]) {
    b.collide((a + c) / 2, 24, c - a, 0.2, 0, 2.8, true);
    for (let x = a + 0.15; x < c; x += 0.24) { b.cyl("rust", x, 1.15, 24, 0.018, 2.3, 6); b.cyl("rust", x, 2.36, 24, 0.035, 0.14, 6, 0, 0, 0); }
    for (const y of [0.2, 2.1]) b.box("rust", (a + c) / 2, y, 24, c - a, 0.07, 0.06);
  }
  for (const x of [-2.25, 2.25]) { b.box("concrete", x, 1.45, 24, 0.55, 2.9, 0.55); b.ball("concreteDark", x, 3.05, 24, 0.24); b.collide(x, 24, 0.55, 0.55); }
  w.door({ id: "gate", zone: "surface", x: 0, z: 24, axis: "x", w: 3.9, h: 2.3, style: "gate", double: true, swing: 1, name: "OLD HOSPITAL GATE" });
  b.sign(["ST. AUBREY", "MEMORIAL HOSPITAL"], -4.6, 1.75, 24.1, 3.2, 1.05, 0, "#262f2c", "#b9c1b2");
  b.sign(["DANGER — NO ENTRY", "CONDEMNED BUILDING"], 3.8, 1.3, 24.08, 1.5, 0.6, 0, "#8a7420", "#14110a");

  // facade: three storeys with broken windows
  b.wall("x", -24, 24, 10, [{ c: 0, w: 2.4 }], { mat: "concrete", t: 0.4 });
  b.box("concrete", 0, 6.4, 9.95, 48, 6.4, 0.3);
  for (let x = -21; x <= 21; x += 3.5)
    for (const y of [1.8, 4.6, 7.4]) {
      if (y < 3 && Math.abs(x) < 3) continue;
      b.box("black", x, y, 10.17, 1.5, 1.7, 0.08);
      b.box("concreteDark", x, y - 0.92, 10.25, 1.75, 0.12, 0.2);
      b.box("metalDark", x, y, 10.23, 0.06, 1.7, 0.04);
      b.box("metalDark", x, y + 0.2, 10.23, 1.5, 0.06, 0.04);
      if ((x * 3 + y) % 2 > 0.6) b.box("glass", x - 0.36, y - 0.3, 10.25, 0.6, 0.8, 0.01, 0, 0, 0.3);
    }
  b.box("concreteDark", 0, 3.05, 10.8, 5.4, 0.22, 1.8);
  for (const x of [-2.5, 2.5]) { b.cyl("concrete", x, 1.5, 11.5, 0.14, 3, 12); b.collide(x, 11.5, 0.28, 0.28); }
  b.sign(["EMERGENCY · MAIN ENTRANCE"], 0, 3.45, 11.72, 4.6, 0.45, 0, "#4a1410", "#d8c8b8");
  w.door({ id: "entrance", zone: "surface", x: 0, z: 10, axis: "x", w: 2.3, style: "glass", double: true, swing: 1, name: "ENTRANCE DOORS" });

  P.car(b, -9, 16.5, 0.35, true);
  P.car(b, 9.8, 14.6, -0.08);
  P.car(b, 13.3, 20, 1.7);
  for (const [x, t, s] of [[-18, 14, 1.2], [-20, 21, 1], [17, 13, 1.1], [20, 22, 1.3], [-14, 30, 1.3], [12, 31, 1.1], [-7, 36, 0.9], [8, 38, 1.2], [-19, 37, 1.1], [19, 33, 1]]) P.tree(b, x, t, s);
  for (let i = 0; i < 44; i++) {
    const x = ((i * 7.31) % 44) - 22, zz = i % 2 ? 26 + ((i * 3.7) % 13) : 11 + ((i * 1.9) % 2);
    if (Math.abs(x) > 3.4 && Math.hypot(x - 14, zz - 27) > 3) P.bush(b, x, zz);
  }
  P.litter(b, -12, 12, 10.5, 24, 130, 3);
  P.barrel(b, 6, 11.2);
  P.crates(b, -6.5, 11, 3);
  for (const [x, t] of [[-3.6, 20], [5.4, 27]]) {
    b.cyl("metalDark", x, 1.9, t, 0.07, 3.8, 8);
    b.box("metalDark", x + 0.3, 3.75, t, 0.7, 0.08, 0.1);
    b.collide(x, t, 0.16, 0.16);
    w.lamp("surface", x + 0.6, 3.55, t, { color: 0xffd9a0, power: 22, range: 14, flicker: x < 0 ? 0.8 : 0.15, fixture: "bulb" });
  }
  w.lamp("surface", 0, 2.75, 11, { color: 0x9fc4d8, power: 7, range: 8, flicker: 0.4, fixture: "bulb" });
  // manhole used by the good ending
  b.cyl("metalDark", 14, 0.02, 27, 0.55, 0.04, 24);
  b.torus("rust", 14, 0.04, 27, 0.6, 0.06, Math.PI / 2);

  // ---------- reception ----------
  b.floor("floor", -9, 9, -4, 10);
  b.ceil(-9, 9, -4, 10);
  b.wall("z", -4, 10, -9, [], { low: "tileGreen" });
  b.wall("z", -4, 10, 9, [], { low: "tileGreen" });
  b.wall("x", -9, 9, -4, [{ c: 0, w: 1.6 }], { low: "tileGreen" });
  b.wall("x", -9, -1.2, 9.75, [], { low: "tileGreen", t: 0.08 });
  b.wall("x", 1.2, 9, 9.75, [], { low: "tileGreen", t: 0.08 });
  w.door({
    id: "ward", zone: "surface", x: 0, z: -4, axis: "x", w: 1.55, double: true, swing: 1, style: "steel", name: "PATIENT WARD DOORS",
    locked: true, lock: () => (F().got_floor_plan ? null : "Find the hospital floor plan first."),
  });
  b.sign(["PATIENT WARD ↑", "ROOMS 101 – 106"], 0, 2.72, -3.88, 2.2, 0.55);
  b.sign(["RECEPTION"], -4.6, 2.75, -3.88, 2, 0.4);
  // moonlit windows
  for (const x of [-6, 6]) {
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.6), new THREE.MeshBasicMaterial({ color: 0x3d5a78 }));
    glow.position.set(x, 1.95, 9.7);
    glow.rotation.y = Math.PI;
    z.group.add(glow);
    for (const dx of [-1.1, -0.37, 0.37, 1.1]) b.box("metalDark", x + dx, 1.95, 9.68, 0.06, 1.66, 0.05);
    for (const y of [1.14, 1.9, 2.76]) b.box("metalDark", x, y, 9.68, 2.26, 0.06, 0.05);
    w.lamp("surface", x, 2.2, 8.4, { color: 0x6f96c8, power: 7, range: 8, fixture: "none" });
  }
  // reception counter
  b.box("wood", -4.6, 0.55, 0.6, 4, 1.1, 0.25); b.box("metalDark", -4.6, 1.13, 0.55, 4.2, 0.07, 0.55);
  b.box("wood", -6.5, 0.55, -0.6, 0.25, 1.1, 2.2); b.box("metalDark", -6.5, 1.13, -0.6, 0.45, 0.07, 2.3);
  for (let x = -6.2; x < -2.7; x += 0.5) b.box("metalDark", x, 0.55, 0.74, 0.03, 0.9, 0.02);
  b.collide(-4.6, 0.6, 4.1, 0.4, 0, 1.15); b.collide(-6.5, -0.6, 0.4, 2.3, 0, 1.15);
  P.crt(b, -3.6, 1.165, 0.45, Math.PI);
  P.crt(b, -5.5, 1.165, 0.45, Math.PI + 0.3);
  P.phone(b, -2.9, 1.165, 0.6, 0.4);
  b.cyl("white", -4.4, 1.22, 0.7, 0.035, 0.1, 12);
  for (let i = 0; i < 9; i++) b.box("paper", -6 + i * 0.4, 1.17 + i * 0.0006, 0.6, 0.2, 0.002, 0.28, i * 1.7);
  P.chair(b, -4.3, -0.8, 0.4); P.chair(b, -5.4, -1.6, 2.2, true);
  for (const x of [-8.6, -7.6]) P.cabinet(b, x, -3.6, 0, "metal", 1.9);
  P.clock(b, -2.6, 2.6, -3.88, 0);
  for (const zz of [2.2, 4.4, 6.6]) { P.benchRow(b, 5.2, zz, Math.PI); }
  P.benchRow(b, 8.4, 4.4, -Math.PI / 2);
  P.extinguisher(b, 1.45, -3.75);
  b.box("wood", -8.86, 1.65, 4, 0.06, 1.1, 1.8);
  for (let i = 0; i < 8; i++) b.box("paper", -8.82, 1.4 + (i % 2) * 0.45, 3.35 + Math.floor(i / 2) * 0.42, 0.004, 0.34, 0.26, 0, 0, 0);
  for (const [x, zz] of [[-7.8, 8], [7.9, 8.6]]) { b.cyl("plastic", x, 0.25, zz, 0.2, 0.5, 12, 0, 0, 0.27); b.collide(x, zz, 0.5, 0.5, 0, 0.6); for (let i = 0; i < 12; i++) b.box("bark", x + Math.sin(i * 2) * 0.12, 0.65 + (i % 4) * 0.1, zz + Math.cos(i * 3) * 0.12, 0.015, 0.4, 0.015, 0, Math.sin(i) * 0.6, Math.cos(i) * 0.6); }
  P.wheelchair(b, 3.2, -2.2, 2.4);
  P.litter(b, -8.5, 8.5, -3.5, 9, 190, 5);
  b.decal("drag", 0.3, 0.006, -1.6, 1.3, 3.6, "up", 0.15);
  b.decal("crack", 8.88, 2.1, 1, 1.5, 1.5, -Math.PI / 2);
  w.lamp("surface", -4.5, 2.95, 1.5, { power: 8, flicker: 0.5 });
  w.lamp("surface", 2.5, 2.95, -1.5, { power: 6, flicker: 0.1 });
  w.item("surface", "closure_report", -3, 1.18, 0.45, 0.4);
  w.paperOnWall("surface", 8.88, 1.55, -1.2, -Math.PI / 2, "HOSPITAL\nFLOOR PLAN", 0.9, 0.9);
  w.item("surface", "floor_plan", 8.55, 0.99, -1.2, 1.2);
  b.box("wood", 8.6, 0.95, -1.2, 0.5, 0.05, 0.9); b.box("metalDark", 8.75, 0.47, -1.2, 0.08, 0.94, 0.7); b.collide(8.6, -1.2, 0.5, 0.9, 0, 1);
  w.use("surface", {
    id: "lobby_phone", at: [-2.9, 1.24, 0.6], size: [0.4, 0.3, 0.4], anim: "reach", name: "DESK TELEPHONE", prompt: "Press E to lift the handset",
    use: () => { host.audio.click(); host.toast("The line is dead. ...Someone is breathing on it."); },
  });

  // ---------- patient ward ----------
  b.floor("floor", -8, 8, -32, -4.1);
  b.ceil(-8, 8, -32, -4.1);
  const doorsAt = [-8, -16, -24];
  for (const side of [-1, 1]) {
    b.wall("z", -28, -4, side * 2, doorsAt.flatMap((c) => [{ c: c + 1.6, w: 1.3 }, { c: c - 1.6, w: 1.8, win: true }]), { low: "tile" });
    b.wall("z", -28, -4, side * 8, [], { low: "tileGreen" });
    for (const zz of [-12, -20, -28]) b.wall("x", side < 0 ? -8 : 2, side < 0 ? -2 : 8, zz, [], { low: "tileGreen" });
  }
  let num = 101;
  for (const c of doorsAt)
    for (const side of [-1, 1]) {
      w.door({ id: "r" + num, zone: "surface", x: side * 2, z: c + 1.6, axis: "z", w: 1.3, swing: (side > 0 ? 1 : -1) as 1 | -1, name: "ROOM " + num });
      b.sign([String(num)], side * 1.88, 1.95, c + 0.62, 0.34, 0.2, -side * Math.PI / 2, "#c8c4b0", "#1a1a18");
      const x = side * 6.2;
      // curtain rail and fabric folds
      b.box("chrome", side * 4.7, 2.45, c, 0.04, 0.04, 4.6);
      if (num !== 102) for (let i = 0; i < 9; i++) b.cyl("curtain", side * 4.7 + Math.sin(i * 2.1) * 0.05, 1.42, c - 2.1 + i * 0.16, 0.08, 2.05, 7);
      P.bed(b, x, c + 1.4, side * -Math.PI / 2, num === 104 || num === 105);
      P.bed(b, x, c - 1.7, side * -Math.PI / 2);
      P.ivStand(b, side * 7.3, c + 0.2);
      P.monitorHeart(b, side * 7.5, c - 0.5, -side * Math.PI / 2);
      P.drawerUnit(b, side * 7.6, c + 2.9, -side * Math.PI / 2);
      P.medCabinet(b, side * 7.85, c - 3, -side * Math.PI / 2);
      P.sink(b, side * 3.4, c - 3.68, 0);
      P.o2(b, side * 7.6, c + 3.6);
      P.chair(b, side * 3.6, c + 3.3, num * 1.3, num % 3 === 0);
      P.trolley(b, side * 3.4, c - 1.6, num);
      b.cyl("fabric", side * 7.4, 0.1, c - 1.2, 0.12, 0.2, 9);
      b.box("black", side * 5.2, 0.05, c + 2.4, 0.1, 0.09, 0.27, num);
      P.litter(b, side < 0 ? -7.8 : 2.2, side < 0 ? -2.2 : 7.8, c - 3.8, c + 3.8, 40, num);
      w.lamp("surface", side * 5, 2.95, c, { power: num % 2 ? 4 : 2.5, range: 7, flicker: num === 104 ? 0.9 : 0.25, color: 0xb7d4c8, fixture: "tube" });
      num++;
    }
  P.gurney(b, 1.35, -11.5, 0.06);
  P.wheelchair(b, -1.4, -19.5, 0.9);
  P.trolley(b, -1.5, -5.6, 1.6);
  P.extinguisher(b, -1.82, -12, "negative-x");
  for (const x of [-1.7, 1.55]) P.pipeRun(b, "z", -31.5, -4.2, x, 2.85, 0.07);
  b.tube("black", [[0.6, 3.2, -9], [0.3, 2.45, -10], [0.5, 2.7, -11.5], [0.9, 3.2, -12]], 0.014);
  b.box("ceiling", -0.9, 0.55, -26, 1.1, 0.04, 1.1, 0.3, 0.8, 0.2);
  P.litter(b, -1.9, 1.9, -31, -4.5, 160, 11);
  b.decal("foot", -0.4, 0.008, -13, 0.8, 2.4, "up", 0.1);
  b.decal("drops", 0.5, 0.009, -16, 0.7, 2.5, "up", -0.6);
  b.decal("scratch", -1.88, 1.25, -21.7, 0.9, 1.1, Math.PI / 2);
  b.decal("scratch", 1.88, 1.3, -12.9, 0.7, 0.9, -Math.PI / 2);
  b.decal("hand", -1.88, 1.45, -20.9, 0.35, 0.4, Math.PI / 2, 0.4);
  for (const zz of [-8, -18, -27]) w.lamp("surface", 0, 2.95, zz, { power: 7, flicker: zz === -18 ? 1 : 0.3 });
  w.use("surface", {
    id: "scratches", at: [-1.85, 1.3, -21.6], size: [0.4, 1.1, 1.3], name: "DEEP SCRATCHES", prompt: "Press E to examine",
    use: () => { host.setFlag("saw_scratches"); host.toast("Four parallel gouges... starting higher than your head."); },
  });
  const inspect = (room: string, x: number, y: number, zz: number, name: string, msg: string) =>
    w.use("surface", { id: "insp_" + room, at: [x, y, zz], size: [0.6, 0.5, 0.6], name, prompt: "Press E to inspect", use: () => { host.setFlag("room_" + room); host.toast(msg); } });
  inspect("101", -5.6, 0.75, -6.6, "PATIENT'S BED — ROOM 101", "The pillow still holds the shape of a head. It is faintly warm.");
  w.item("surface", "patient07", -7.55, 1.22, -13.1, 1.4);
  w.item("surface", "battery_a", 7.55, 1.22, -21.1, 0.4);
  w.item("surface", "battery_b", -7.55, 1.22, -5.1);

  // Room 102: the moving curtain
  const curtain = new THREE.Group();
  for (let i = 0; i < 15; i++) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 2.05, 7, 1, true), mats.curtain);
    m.position.set(Math.sin(i * 2.1) * 0.05, 1.42, i * 0.155);
    m.castShadow = true;
    curtain.add(m);
  }
  curtain.position.set(4.7, 0, -9.4);
  z.group.add(curtain);
  w.updaters.push((dt, t) => {
    const open = !!F().room_102;
    const target = open ? 0.28 : 1;
    curtain.scale.z += (target - curtain.scale.z) * Math.min(1, dt * 4);
    curtain.children.forEach((c, i) => (c.position.x = Math.sin(i * 2.1) * 0.05 + (open ? 0 : Math.sin(t * 1.7 + i * 0.4) * 0.035)));
  });
  w.use("surface", {
    id: "curtain", at: [4.7, 1.3, -8.3], size: [0.4, 1.8, 2.3], name: "BED CURTAIN", prompt: "It is moving. Press E to pull it back",
    active: () => !F().room_102, use: () => { host.audio.cloth(); host.setFlag("room_102"); host.toast("Nothing. The bed is empty."); },
  });

  // Room 104: the handprint
  inspect("104", 2.3, 1.6, -17.6, "BLOODIED WINDOW", "The handprint is on the OTHER side of the glass.");
  b.decal("drops", 2.13, 1.35, -17.3, 0.4, 0.8, Math.PI / 2);
  const hand = b.decal("hand", 1.96, 1.65, -17.85, 0.42, 0.5, -Math.PI / 2, -0.2);
  const hand2 = b.decal("hand", 2.06, 1.65, -17.85, 0.42, 0.5, Math.PI / 2, 0.2);
  w.refs.handprint = hand;
  w.syncers.push(() => (hand.visible = hand2.visible = !!F().sc_hand));
  w.updaters.push(() => (hand.visible = hand2.visible = !!F().sc_hand));
  b.decal("pool", 5.2, 0.008, -15.6, 1.4, 1.2, "up");
  b.decal("drag", 3.8, 0.009, -15.2, 0.9, 2.8, "up", 1.2);

  // ---------- west corridor ----------
  b.floor("floor", -24, -8, -32, -28);
  b.ceil(-24, -8, -32, -28);
  b.wall("x", -24, 2, -32, [], { low: "tile" });
  b.wall("x", -24, -8, -28, [], { low: "tile" });
  b.wall("x", -2, 2, -32.001, [], {});
  b.wall("z", -32, -28, 2, []);
  b.wall("z", -32, -28, -24, [], { mat: "concrete" });
  b.wall("z", -32, -28, -3, [{ c: -30, w: 1.6 }], { low: "tile" });
  w.door({
    id: "west", zone: "surface", x: -3, z: -30, axis: "z", w: 1.55, style: "barricade", swing: 1, name: "BARRICADED CORRIDOR", locked: true,
    lock: () => {
      const f = F();
      if (!f.got_closure_report) return "Boarded up. Something at the reception desk might explain why — read it first.";
      if (!f.got_patient07) return "Boarded up. First find out who was here (patient file, Room 103).";
      if (!(f.room_101 && f.room_102 && f.room_104)) return "Check the patient rooms first (101, 102, 104).";
      if (!f.saw_scratches) return "Examine the scratches in the ward corridor first.";
      return null;
    },
  });
  b.sign(["WEST WING — CLOSED", "UNSAFE FLOOR"], -2.88, 2.65, -30, 1.6, 0.45, Math.PI / 2, "#6a5a18", "#0e0c08");
  P.gurney(b, -11, -31.2, Math.PI / 2);
  P.cabinet(b, -14.5, -28.45, Math.PI);
  P.chair(b, -20.5, -31.3, 1, true);
  P.pipeRun(b, "x", -23.8, -4, -31.6, 2.8, 0.09);
  P.pipeRun(b, "x", -23.8, -4, -28.4, 2.95, 0.05, "metal");
  P.litter(b, -23.5, -4, -31.8, -28.2, 130, 17);
  b.decal("drag", -12, 0.008, -30, 1, 7, "up", Math.PI / 2);
  b.decal("crack", -18.5, 0.012, -30, 3.4, 3.4, "up");
  b.decal("crack", -17.6, 0.013, -29.4, 2.4, 2.4, "up", 2);
  b.sign(["⚠"], -23.87, 1.9, -30, 0.5, 0.5, Math.PI / 2, "#8a7420", "#14110a");
  w.lamp("surface", -8, 2.95, -30, { power: 5, flicker: 0.6 });
  w.lamp("surface", -20, 2.95, -30, { power: 5, flicker: 0.7 });

  // ---------- ground-floor power ----------
  w.item("surface", "fuse_g1", -2.1, 1.18, 0.45);
  w.item("surface", "fuse_g2", 7.55, 1.22, -20.6);
  b.box("metalDark", 0, 1.4, -31.86, 0.7, 0.9, 0.16);
  b.sign(["MAIN BREAKER"], 0, 2.05, -31.87, 0.8, 0.2, 0);
  const both = () => F().got_fuse_g1 && F().got_fuse_g2;
  w.use("surface", { id: "breaker", at: [0, 1.4, -31.75], size: [0.8, 1, 0.3], name: "MAIN BREAKER",
    prompt: () => (both() ? "Press E to restore power" : "Two fuses missing."), active: () => !F().surf_power,
    use: () => { if (!both()) return host.toast("Two fuses missing."); host.setFlag("surf_power"); host.audio.metal(new THREE.Vector3(0, 1.4, -31.8), 1); host.toast("Power restored to the ground floor."); } });
  for (const [x, zz, p] of [[-3, 3, 11], [3, -1.5, 9], [0, -13, 8], [0, -23, 8]]) w.lamp("surface", x, 2.95, zz, { power: p, needs: "surf_power", flicker: 0.15 });

  // ---------- equipment room + the tile ----------
  b.wall("z", -32, -28, -16, [{ c: -30, w: 1.5 }], { mat: "concrete" });
  w.door({ id: "equip", zone: "surface", x: -16, z: -30, axis: "z", w: 1.42, style: "steel", swing: -1, name: "EQUIPMENT ROOM", locked: true,
    lock: () => (F().surf_power ? null : "Magnetic lock. This floor has no power.") });
  b.sign(["EQUIPMENT ROOM"], -15.88, 2.7, -30, 1.5, 0.35, Math.PI / 2);
  for (const [x, zz] of [[-18, -31.55], [-22.6, -31.55], [-21.6, -28.45], [-17.6, -28.45]]) {
    for (const y of [0.15, 0.85, 1.55, 2.25]) b.box("metalDark", x, y, zz, 1.4, 0.05, 0.55);
    for (const dx of [-0.7, 0.7]) b.box("metalDark", x + dx, 1.2, zz, 0.05, 2.4, 0.55);
    for (let i = 0; i < 9; i++) b.box(i % 4 ? "wood" : "rust", x - 0.45 + (i % 3) * 0.45, 0.33 + Math.floor(i / 3) * 0.7, zz, 0.3 + Math.random() * 0.1, 0.2 + Math.random() * 0.2, 0.4, Math.random() * 0.3 - 0.15);
    b.collide(x, zz, 1.45, 0.6);
  }
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({ color: 0 }));
  hole.rotation.x = -Math.PI / 2;
  hole.position.set(-20, 0.009, -30);
  const tile = new THREE.Group();
  tile.position.set(-20.57, 0.035, -30);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.045, 1.14), mats.floor);
  slab.position.x = 0.57;
  tile.add(slab);
  const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.13, 4, 10), new THREE.MeshStandardMaterial({ color: 0x8d7a6c, roughness: 0.7 }));
  finger.rotation.z = Math.PI / 2;
  finger.position.set(-19.38, 0.025, -29.85);
  z.group.add(hole, tile, finger);
  (w as any).updaters.push(() => {
    const up = !!F().tile_lifted;
    tile.rotation.z += ((up ? 1.9 : 0) - tile.rotation.z) * 0.035;
    finger.position.y += ((up ? -0.2 : 0.025) - finger.position.y) * 0.03;
  });
  w.use("surface", { id: "tile", at: [-19.5, 0.12, -30], size: [0.9, 0.35, 1.2], anim: "drawer", name: "SOMETHING IS TRAPPED BENEATH THE TILE", prompt: "Press E to inspect",
    active: () => !F().tile_lifted && !F().fell,
    use: () => { host.setFlag("tile_lifted"); host.audio.metal(hole.position, 0.5); host.toast("No stairs. Only a long drop, and a hum from below."); } });
}

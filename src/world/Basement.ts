import * as THREE from "three";
import type { World } from "./World";
import * as P from "./Props";
import { mats } from "./Materials";
import type { MatName } from "./Materials";

/** Zone D: the sealed research level. */
export function buildBasement(w: World) {
  const b = w.zones.basement.builder, host = w.host, group = w.zones.basement.group;
  const F = () => host.data.flags;
  const has = (id: string) => !!F()["got_" + id];
  const lamp = (x: number, zz: number, o: Parameters<World["lamp"]>[4] = {}) => w.lamp("basement", x, 2.95, zz, o);

  b.floor("concreteDark", 70, 138, -18, 6);
  b.ceil(70, 138, -18, 6);

  const wallO = { mat: "concrete" as MatName, low: "tile" as MatName };
  b.wall("x", 80, 130, -8, [{ c: 86, w: 1.3 }, { c: 96, w: 1.3 }, { c: 106, w: 1.3 }, { c: 116, w: 1.3 }, { c: 122, w: 1.3 }, { c: 126.3, w: 3.4, win: true }], wallO);
  b.wall("x", 80, 130, -4, [{ c: 84, w: 1.3 }, { c: 92, w: 1.3 }, { c: 101, w: 1.3 }, { c: 109, w: 1.3 }, { c: 124, w: 1.3 }], wallO);
  for (const x of [80, 92, 100, 112, 120]) b.wall("z", -18, -8, x, [], { mat: "concrete" });
  b.wall("x", 80, 130, -18, [], { mat: "concrete" });
  for (const x of [80, 88, 96, 106, 118]) b.wall("z", -4, 6, x, [], { mat: "plaster" });
  b.wall("x", 80, 130, 6, [], { mat: "concrete" });
  b.wall("z", -18, -8, 130, [], { mat: "concrete" });
  b.wall("z", -4, 6, 130, [], { mat: "concrete" });
  b.wall("z", -8, -4, 130, [{ c: -6, w: 1.8 }], { mat: "metal", t: 0.3 });
  b.wall("z", -12, 0, 80, [{ c: -6, w: 1.4 }], { mat: "concrete" });

  const door = (id: string, x: number, zz: number, o: Partial<Parameters<World["door"]>[0]> = {}) =>
    w.door({ id, zone: "basement", x, z: zz, axis: "x", w: 1.3, style: "steel", swing: zz < -6 ? 1 : -1, ...o });
  door("fallroom", 101, -4, { name: "STORAGE DOOR" });
  door("lab", 109, -4, { name: "RESEARCH LAB" });
  door("archive", 124, -4, { name: "DATA ARCHIVE" });
  door("tech", 84, -4, { name: "TECHNICAL OFFICE" });
  door("secroom", 92, -4, { name: "SECURITY", locked: true, lock: () => (has("staff_badge") ? null : "Card reader. Requires a staff badge.") });
  door("biolab", 86, -8, { name: "BIO LAB" });
  door("iso", 96, -8, { name: "ISOLATION" });
  door("genroom", 106, -8, { name: "GENERATOR ROOM", locked: true, lock: () => (has("maint_key") ? null : "Locked. Requires the maintenance key.") });
  door("storage", 116, -8, { name: "STORAGE" });
  door("control", 122, -8, { name: "CONTROL ROOM", locked: true, lock: () => (F().power_on ? null : "Electronic lock. There is no power.") });
  door("pump", 80, -6, { axis: "z", w: 1.4, swing: -1, name: "PUMP ROOM", locked: true, lock: () => (!has("pump_key") ? "Locked. Requires the pump room key." : !F().at_reactor ? "Drain interlock engaged from the processor hall. Find the processor first." : null) });
  door("deep", 130, -6, {
    axis: "z", w: 1.75, swing: 1, double: true, name: "SECURITY DOOR — DEEP RESEARCH", locked: true,
    lock: () => (!F().power_on ? "No power." : !has("senior_card") ? "Requires the senior access card." : !F().code_ok ? "Enter the access code on the keypad." : null),
  });

  const sign = (t: string, x: number, zz: number, face: number) => b.sign([t], x, 2.62, zz, 1.5, 0.26, face, "#20302e", "#a9bab0");
  for (const [t, x] of [["BIO LAB", 86], ["ISOLATION", 96], ["GENERATOR", 106], ["STORAGE", 116], ["CONTROL", 122]] as const) sign(t, x, -7.88, 0);
  for (const [t, x] of [["TECH OFFICE", 84], ["SECURITY", 92], ["SHAFT", 101], ["RESEARCH LAB", 109], ["DATA ARCHIVE", 124]] as const) sign(t, x, -4.12, Math.PI);
  b.sign(["← PUMP ROOM"], 82, 2.62, -7.88, 1.4, 0.26, 0, "#20302e", "#a9bab0");
  b.sign(["DEEP RESEARCH →", "AUTHORIZED ONLY"], 128, 2.55, -4.12, 1.7, 0.45, Math.PI, "#4a1410", "#d8c8b8");

  // ---- corridor ----
  P.pipeRun(b, "x", 80, 130, -7.55, 2.8, 0.1);
  P.pipeRun(b, "x", 80, 130, -7.25, 2.95, 0.05, "metal");
  P.pipeRun(b, "x", 80, 130, -4.4, 2.9, 0.07, "rust");
  b.tube("black", [[95, 3.2, -5], [97, 2.5, -5.5], [99, 2.75, -5.2], [101, 3.2, -5]], 0.02);
  P.gurney(b, 113, -7.35, Math.PI / 2);
  P.barrel(b, 99, -4.45);
  P.trolley(b, 119, -4.4, 0.1);
  P.litter(b, 80.5, 129.5, -7.8, -4.2, 280, 23);
  for (const [x, o] of [[84, { flicker: 0.7 }], [95, { flicker: 0.2 }], [103, { flicker: 1 }], [114, { needs: "power_on" }], [125, { flicker: 0.3 }]] as const) lamp(x, -6, { power: 5, ...o });
  for (const x of [90, 110, 128]) lamp(x, -6, { red: true, color: 0xff2a1a, power: 4, range: 8, fixture: "bulb", flicker: 0.1 });

  // body at the west end (first reveal)
  P.corpse(b, 81.6, -5.1, Math.PI / 2);
  b.box("metal", 81, 0.82, -7.4, 1.4, 0.06, 0.6); for (const x of [80.4, 81.6]) b.box("metalDark", x, 0.4, -7.4, 0.05, 0.8, 0.5); b.collide(81, -7.4, 1.4, 0.6, 0, 0.85);
  P.chair(b, 82.4, -7.1, 2, true);
  b.decal("pool", 81.6, 0.006, -5.3, 2.2, 1.8, "up");
  b.decal("hand", 80.12, 1.2, -4.8, 0.4, 0.45, Math.PI / 2, -0.5);
  w.use("basement", {
    id: "body", at: [81.7, 0.35, -5.2], size: [1.3, 0.6, 0.9], anim: "pickup", name: "DR. T. ORTEGA — DECEASED", prompt: "Press E to check the papers in the coat",
    active: () => !F().first_reveal, use: () => { host.setFlag("body_checked"); host.toast("Notes, soaked through: \"It stands very still when you look at it.\""); },
  });

  // blood trail: research lab → corridor → isolation
  b.decal("drag", 108.8, 0.007, -3, 0.8, 2.6, "up", -0.2);
  for (let x = 107.5; x > 97; x -= 2.6) b.decal("drag", x, 0.007 + x * 0.000001, -5.6 - (107.5 - x) * 0.14, 0.75, 2.9, "up", Math.PI / 2 - 0.13);
  b.decal("drag", 96.1, 0.009, -8.6, 0.8, 2.4, "up", 0.1);
  b.decal("drops", 93.4, 0.01, -7.2, 0.5, 1.6, "up", 1.4);
  b.decal("hand", 95.2, 1.15, -7.87, 0.35, 0.42, 0, 0.6);
  w.use("basement", {
    id: "bloodtrail", at: [101, 0.1, -6.4], size: [3, 0.3, 1.6], name: "DRAG MARKS", prompt: "Press E to examine",
    use: () => { host.setFlag("saw_blood"); host.toast("Someone was dragged from the lab into Isolation. Still alive — the fingers clawed the floor."); },
  });

  // ---- fall shaft room ----
  for (let i = 0; i < 60; i++) {
    const a = i * 2.4, r = 0.9 + ((i * 0.31) % 2.2);
    b.box(i % 4 ? "concrete" : "wood", 101 + Math.cos(a) * r, 0.04 + (i % 5) * 0.02, 2.6 + Math.sin(a) * r * 0.8, 0.12 + (i % 3) * 0.12, 0.08 + (i % 4) * 0.04, i % 4 ? 0.2 : 1.1, a, (i % 6) * 0.08);
  }
  b.box("black", 101, 3.19, 2.6, 2.8, 0.03, 2.6);
  for (let i = 0; i < 12; i++) b.tube("rust", [[99.7 + i * 0.24, 3.2, 1.3 + (i % 3)], [99.8 + i * 0.22, 2.7 - (i % 4) * 0.12, 1.5 + (i % 3)]], 0.012);
  P.crates(b, 96.6, -3.2, 3);
  P.cabinet(b, 98, 5.6, Math.PI);
  P.barrel(b, 105.4, -3.3);
  w.locker("basement", "lk_shaft", 105.45, 3.2, -Math.PI / 2);
  w.item("basement", "battery_c", 96.9, 0, -2.3, 0.3);
  lamp(101, 1, { power: 3.5, color: 0x8fb4d8, range: 7, fixture: "bulb", flicker: 0.6 });

  // ---- research lab ----
  P.labBench(b, 108.6, 4, 0); P.labBench(b, 112.5, 1.2, 0.02); P.labBench(b, 115, 5.3, Math.PI);
  P.chair(b, 111, 2.6, 0.4, true); P.chair(b, 113.4, 2.4, 2.9);
  P.desk(b, 116.9, -1, -Math.PI / 2, "metal"); P.crt(b, 116.9, 0.79, -1.3, -Math.PI / 2, true);
  P.freezer(b, 106.55, 0, Math.PI / 2); P.freezer(b, 106.55, 1.1, Math.PI / 2);
  P.cabinet(b, 111.8, -3.6, 0); P.o2(b, 117.5, -3.4); P.o2(b, 117.2, -3.6, "rust");
  P.labCoat(b, 111.3, 0.2, 0.9);
  P.litter(b, 106.5, 117.5, -3.6, 5.6, 110, 31);
  b.decal("pool", 110.3, 0.006, 0.6, 1.6, 1.3, "up");
  b.decal("drag", 109.4, 0.0075, -1.2, 0.8, 3.4, "up", -0.35);
  w.item("basement", "staff_badge", 112.1, 0.94, 1.25, 0.7);
  w.item("basement", "tape1", 116.9, 0.8, -0.55, 1.9);
  w.item("basement", "fuse1", 108.9, 0.94, 3.85, 0.4);
  lamp(112, 1, { power: 6, flicker: 0.45 });

  // ---- data archive ----
  for (const x of [120.6, 122.2, 123.8]) P.serverRack(b, x, 1.4, 0);
  for (const x of [126, 127.6]) P.serverRack(b, x, -1.6, Math.PI);
  P.desk(b, 126, 4.6, Math.PI); P.crt(b, 125.6, 0.79, 4.8, Math.PI, true); P.chair(b, 126, 3.6, 0);
  P.drawerUnit(b, 129.6, 0.6, -Math.PI / 2); P.drawerUnit(b, 129.6, 1.2, -Math.PI / 2);
  P.crates(b, 118.6, -3.3, 3, "plastic");
  w.locker("basement", "lk_archive", 119.1, 5.55, Math.PI);
  P.litter(b, 118.5, 129.5, -3.5, 5.5, 130, 37);
  w.item("basement", "evelyn_notes", 126.45, 0.795, 4.45, 2.8);
  w.item("basement", "core1", 120.6, 2.01, 1.4);
  b.box("metal", 119, 0.9, 3.4, 0.6, 0.05, 0.6); b.box("metalDark", 119, 0.45, 3.4, 0.5, 0.86, 0.5); b.collide(119, 3.4, 0.6, 0.6, 0, 0.95);
  w.refs.item_core1.position.set(119, 0.925, 3.4);
  w.interactables.find((i) => i.id === "core1")!.pos.set(119, 1, 3.4);
  w.interactables.find((i) => i.id === "core1")!.box.setFromCenterAndSize(new THREE.Vector3(119, 1.02, 3.4), new THREE.Vector3(0.45, 0.4, 0.45));
  w.use("basement", {
    id: "keydrawer", at: [129.25, 0.82, 0.6], size: [0.5, 0.5, 0.6], anim: "drawer", name: "ARCHIVE DRAWER", prompt: "Press E to open",
    active: () => !F().drawer_key, use: () => { host.audio.metal(new THREE.Vector3(129.3, 0.8, 0.6), 0.15); host.setFlag("drawer_key"); },
  });
  const drawer = new THREE.Group();
  const dm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.44), mats.metal); drawer.add(dm);
  drawer.position.set(129.6, 0.78, 0.6); group.add(drawer);
  w.updaters.push((dt) => (drawer.position.x += ((F().drawer_key ? 129.12 : 129.6) - drawer.position.x) * Math.min(1, dt * 6)));
  w.item("basement", "maint_key", 129.12, 0.805, 0.6, 0.6, () => !!F().drawer_key);
  lamp(124, 1.5, { power: 4, color: 0x9fe0c0, flicker: 0.2 });

  // ---- security ----
  P.desk(b, 92, 4.9, Math.PI, "metal");
  for (const [x, y] of [[91.3, 0.8], [91.9, 0.8], [92.5, 0.8], [91.6, 1.25], [92.2, 1.25]]) P.crt(b, x, y, 5.45, Math.PI, true);
  b.box("metalDark", 91.9, 1.22, 5.5, 1.8, 0.04, 0.4);
  P.chair(b, 92.4, 3.8, 0.3);
  P.drawerUnit(b, 95.4, 4.6, -Math.PI / 2);
  for (const zz of [-2.6, -1.6]) P.cabinet(b, 88.4, zz, Math.PI / 2);
  P.litter(b, 88.5, 95.5, -3.5, 5.5, 60, 41);
  b.decal("hand", 92.9, 0.9, -3.87, 0.3, 0.35, 0);
  w.paperOnWall("basement", 95.87, 1.5, 1, -Math.PI / 2, "EMERGENCY\nPROTOCOL", 0.6, 0.8);
  w.item("basement", "containment_protocol", 95.3, 1.27, 4.3, 1.3);
  w.item("basement", "security_report", 91.45, 0.8, 4.7, 3.4);
  w.item("basement", "access_log", 92.75, 0.8, 4.7, 2.9);
  w.use("basement", {
    id: "terminal", at: [92, 1.05, 4.75], size: [0.7, 0.5, 0.5], anim: "keyboard", name: "SECURITY TERMINAL",
    prompt: () => (F().power_on ? "Press E to view cameras" : "No power."),
    use: () => (F().power_on ? host.puzzle("cameras") : host.audio.denied()),
  });
  w.use("basement", {
    id: "secdrawer", at: [95.05, 0.85, 4.6], size: [0.45, 0.4, 0.55], anim: "drawer", name: "DESK DRAWER", prompt: "Press E to open",
    active: () => !F().drawer_pump, use: () => { host.audio.metal(new THREE.Vector3(95, 0.8, 4.6), 0.15); host.setFlag("drawer_pump"); },
  });
  const d2 = dm.clone(); d2.position.set(95.4, 0.78, 4.6); group.add(d2);
  w.updaters.push((dt) => (d2.position.x += ((F().drawer_pump ? 94.92 : 95.4) - d2.position.x) * Math.min(1, dt * 6)));
  w.item("basement", "pump_key", 94.92, 0.805, 4.6, 1, () => !!F().drawer_pump);
  lamp(92, 1.5, { power: 3.5, flicker: 0.3 });

  // ---- technical office ----
  P.desk(b, 83, 4.7, Math.PI); P.chair(b, 83.2, 3.6, 0.2); P.crates(b, 86.2, 3.9, 4);
  P.cabinet(b, 80.45, 1, Math.PI / 2); P.cabinet(b, 80.45, 2, Math.PI / 2);
  w.paperOnWall("basement", 83, 1.7, 5.87, Math.PI, "DRAINAGE\nSCHEMATIC", 1.4, 0.9);
  w.locker("basement", "lk_tech", 87.45, -1.5, -Math.PI / 2);
  P.litter(b, 80.5, 87.5, -3.5, 5.5, 70, 43);
  w.item("basement", "sewer_blueprint", 82.6, 0.8, 4.55, 3);
  w.item("basement", "battery_d", 83.6, 0.8, 4.6);
  lamp(84, 1, { power: 4, flicker: 0.5, color: 0xffd9a0, fixture: "bulb" });

  // ---- bio lab ----
  P.specimenTank(b, 81.3, -12); P.specimenTank(b, 81.3, -14.2, true); P.specimenTank(b, 89.8, -9.6);
  P.surgeryTable(b, 85.6, -13.5, 0.1);
  P.trolley(b, 87, -13, 1.3); P.freezer(b, 84, -17.55, 0); P.freezer(b, 85.1, -17.55, 0);
  P.labBench(b, 88.4, -17.4, 0);
  b.box("metalDark", 81.2, 0.45, -16.8, 0.6, 0.9, 0.6); b.collide(81.2, -16.8, 0.6, 0.6, 0, 0.95);
  w.item("basement", "core2", 81.2, 0.91, -16.8);
  w.locker("basement", "lk_bio", 91.45, -14.5, -Math.PI / 2);
  b.decal("pool", 85.8, 0.006, -12.4, 2, 1.7, "up");
  b.decal("hand", 89.8, 1.4, -9.14, 0.34, 0.4, 0, -0.4);
  P.litter(b, 80.5, 91.5, -17.5, -8.5, 120, 47);
  lamp(86, -13.5, { power: 6, color: 0xa8ffd0, flicker: 0.5 });

  // ---- isolation: destroyed from inside ----
  b.box("glass", 93.6, 1.5, -13, 3, 2.4, 0.03);
  for (const x of [92.2, 95.1]) b.box("metal", x, 1.6, -13, 0.1, 3.2, 0.1);
  b.box("metal", 93.6, 2.78, -13, 3, 0.12, 0.12); b.collide(93.6, -13, 3, 0.12, 0, 2.8, true);
  b.box("metal", 98.4, 0.12, -13.6, 1.2, 0.07, 2.2, 0.5, 0.08);
  P.bed(b, 94, -16, Math.PI / 2, true); P.chair(b, 97.5, -16.5, 2, true); P.labCoat(b, 97, -11.2, 2.1);
  for (let i = 0; i < 26; i++) b.box("glass", 95.4 + (i % 7) * 0.3, 0.02, -13.5 + (i % 5) * 0.27, 0.2, 0.01, 0.08, i * 1.9, 0.1);
  b.decal("pool", 94.6, 0.006, -15, 2.4, 2, "up");
  b.decal("scratch", 92.12, 1.5, -15.4, 1.6, 1.7, Math.PI / 2);
  b.decal("scratch", 99.88, 1.7, -11, 1.2, 1.5, -Math.PI / 2, 0.3);
  b.decal("hand", 93.2, 1.3, -12.97, 0.34, 0.4, 0);
  w.item("basement", "valve_handle", 98.9, 0.02, -16.9, 0.4);
  lamp(96, -12, { red: true, color: 0xff3020, power: 4, fixture: "bulb", flicker: 0.6 });

  // ---- generator room ----
  P.barrel(b, 101, -17); P.barrel(b, 101.7, -17.2); P.barrel(b, 101, -16.2, "metal"); P.crates(b, 109.8, -10.2, 3, "metal");
  b.box("metalDark", 107, 0.15, -15.2, 3.4, 0.3, 1.7);
  b.box("metal", 106.5, 0.9, -15.2, 1.9, 1.2, 1.3); b.cyl("rust", 108.1, 0.9, -15.2, 0.55, 1.2, 18, 0, Math.PI / 2);
  for (let i = 0; i < 9; i++) b.box("metalDark", 105.8 + i * 0.17, 1.53, -15.2, 0.06, 0.08, 1.2);
  b.torus("rubber", 108.8, 0.9, -15.2, 0.3, 0.02, 0, Math.PI / 2);
  b.tube("rust", [[106, 1.5, -15.5], [106, 2.4, -16.2], [105, 2.7, -17.9]], 0.11);
  b.collide(107.1, -15.2, 3.6, 1.7, 0, 1.6);
  b.box("metal", 106, 1.15, -14.48, 0.9, 0.5, 0.08);
  for (let i = 0; i < 3; i++) { b.cyl(["yellow", "metal", "red"][i] as MatName, 105.75 + i * 0.25, 1.15, -14.42, 0.05, 0.06, 12, Math.PI / 2); }
  b.sign(["FUEL → COOLANT → IGNITION"], 106, 1.52, -14.42, 0.95, 0.14, 0, "#8a7420", "#14110a");
  b.box("metalDark", 100.16, 1.45, -13, 0.12, 0.9, 0.7);
  const fb = new THREE.Group(); const fbd = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.88, 0.68), mats.metal); fbd.position.z = 0.34; fb.add(fbd);
  fb.position.set(100.24, 1.45, -13.34); group.add(fb);
  w.updaters.push((dt) => (fb.rotation.y += ((F().fusebox_open ? -2.2 : 0) - fb.rotation.y) * Math.min(1, dt * 5)));
  const fuses = new THREE.Group();
  for (const dz of [-0.13, 0.13]) { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.18, 10), mats.bone); f.position.set(100.25, 1.45, -13 + dz); fuses.add(f); }
  group.add(fuses);
  w.updaters.push(() => (fuses.visible = !!F().fuses_in));
  for (const dz of [-0.13, 0.13]) for (const y of [1.33, 1.57]) b.box("chrome", 100.23, y, -13 + dz, 0.05, 0.05, 0.09);
  w.use("basement", {
    id: "fusebox", at: [100.3, 1.45, -13], size: [0.3, 0.9, 0.8], anim: "reach", name: "FUSE BOX",
    active: () => !F().fuses_in,
    prompt: () => {
      if (!F().fusebox_open) return "Press E to open";
      const n = 2 - +has("fuse1") - +has("fuse2");
      return n ? `${n === 2 ? "Two fuses" : "One fuse"} missing.` : "Press E to insert the fuses";
    },
    use: () => {
      if (!F().fusebox_open) { host.audio.metal(new THREE.Vector3(100.3, 1.4, -13), 0.2); host.setFlag("fusebox_open"); }
      else if (has("fuse1") && has("fuse2")) { host.audio.click(); host.setFlag("fuses_in"); host.toast("Both fuses seated. Now the generator."); }
      else host.audio.denied();
    },
  });
  w.use("basement", {
    id: "generator", at: [106, 1.15, -14.4], size: [1.1, 0.7, 0.4], anim: "keyboard", name: "AUXILIARY GENERATOR",
    active: () => !F().power_on,
    prompt: () => (!F().fuses_in ? "The fuse box is incomplete." : !F().belt_fitted ? (has("drive_belt") ? "Press E to fit the drive belt" : "The drive belt is missing.") : "Press E to start"),
    use: () => {
      if (!F().fuses_in) host.audio.denied();
      else if (!F().belt_fitted) {
        if (!has("drive_belt")) host.audio.denied();
        else { host.audio.metal(undefined, 0.3); host.setFlag("belt_fitted"); host.toast("Belt fitted."); }
      } else host.puzzle("generator");
    },
  });
  lamp(106, -12, { power: 3, color: 0xffc080, flicker: 0.7, fixture: "bulb" });
  lamp(107, -13, { power: 8, needs: "power_on" });

  // ---- storage ----
  for (const x of [113, 115.5, 118]) {
    for (const y of [0.45, 1.2, 1.95]) b.box("metal", x, y, -17.5, 2, 0.05, 0.7);
    for (const dx of [-0.95, 0.95]) b.box("metalDark", x + dx, 1.1, -17.5, 0.05, 2.2, 0.7);
    for (let i = 0; i < 5; i++) b.box(i % 2 ? "wood" : "plastic", x - 0.7 + i * 0.35, 0.65, -17.55, 0.26, 0.32 + (i % 3) * 0.04, 0.45, i * 0.1);
    b.collide(x, -17.5, 2, 0.72, 0, 2.2);
  }
  P.crates(b, 112.6, -10.3, 4); P.wheelchair(b, 118.6, -9.5, 4);
  w.locker("basement", "lk_store", 119.45, -13.5, -Math.PI / 2);
  w.item("basement", "drive_belt", 113.2, 1.23, -17.35);
  w.item("basement", "fuse2", 117.9, 1.23, -17.3, 0.8);
  w.item("basement", "battery_e", 115.4, 1.23, -17.3, 0.8);
  lamp(116, -13, { power: 3, flicker: 0.4 });

  // ---- control room ----
  b.box("metalDark", 126.3, 0.45, -9, 4, 0.9, 0.7); b.box("metal", 126.3, 0.93, -9.05, 4.1, 0.07, 0.85);
  b.collide(126.3, -9, 4.1, 0.85, 0, 0.95);
  for (let i = 0; i < 40; i++) b.box(i % 7 === 0 ? "red" : i % 5 === 0 ? "screen" : "black", 124.5 + (i % 20) * 0.19, 0.975, -9.2 + Math.floor(i / 20) * 0.22, 0.07, 0.03, 0.07);
  for (const x of [123.5, 125, 126.5, 128]) { P.desk(b, x, -17.3, 0, "metal"); P.crt(b, x, 0.79, -17.4, 0, true); }
  P.chair(b, 125, -10.4, 0.2, true); P.chair(b, 128, -10.5, 2.8);
  P.serverRack(b, 129.55, -14, -Math.PI / 2); P.serverRack(b, 129.55, -13.1, -Math.PI / 2);
  P.labCoat(b, 123.3, -13.6, 2);
  b.decal("pool", 124.2, 0.006, -14, 1.8, 1.4, "up");
  b.decal("drag", 122.4, 0.0075, -11, 0.8, 4, "up", 0.25);
  w.use("basement", {
    id: "console", at: [126.3, 1.02, -9.35], size: [1.6, 0.3, 0.45], anim: "keyboard", name: "CONTROL CONSOLE",
    prompt: () => (F().power_on ? "Press E to eject Dr. Vale's card" : "No power."),
    active: () => !F().console_booted,
    use: () => (F().power_on ? (host.audio.beep(), host.setFlag("console_booted")) : host.audio.denied()),
  });
  w.item("basement", "senior_card", 127.7, 0.975, -9.35, 0.3, () => !!F().console_booted);
  lamp(125, -12, { power: 5, color: 0x9fc8ff, needs: "power_on", flicker: 0.15 });
  lamp(123, -15, { power: 2.5, red: true, color: 0xff3020, fixture: "bulb" });

  // keypad by the deep door
  b.box("metalDark", 129.85, 1.35, -4.75, 0.08, 0.36, 0.26);
  b.box("screen", 129.8, 1.47, -4.75, 0.01, 0.07, 0.19);
  for (let i = 0; i < 12; i++) b.box("chrome", 129.8, 1.38 - Math.floor(i / 3) * 0.055, -4.81 + (i % 3) * 0.06, 0.015, 0.035, 0.04);
  w.use("basement", {
    id: "keypad", at: [129.75, 1.35, -4.75], size: [0.3, 0.45, 0.4], anim: "keyboard", name: "ACCESS KEYPAD",
    prompt: () => (F().power_on ? "Press E to enter code" : "No power."), active: () => !F().code_ok,
    use: () => (F().power_on ? host.puzzle("keypad") : host.audio.denied()),
  });

  // ---- pump room ----
  b.wall("x", 70, 80, -12, [], { mat: "concrete" });
  b.wall("x", 70, 80, 0, [], { mat: "concrete" });
  b.wall("z", -12, 0, 70, [{ c: -6, w: 1.6 }], { mat: "concrete", t: 0.3 });
  for (const zz of [-10.6, -1.6]) {
    b.cyl("rust", 76, 0.7, zz, 0.6, 2.4, 18, 0, Math.PI / 2); b.cyl("metalDark", 76, 0.15, zz, 0.3, 0.3, 10);
    b.tube("rust", [[77.2, 0.7, zz], [78.4, 0.7, zz], [78.4, 2.6, zz], [78.4, 2.9, -6]], 0.16);
    b.collide(76.5, zz, 3.8, 1.3, 0, 1.4);
  }
  b.cyl("rust", 71.2, 1.2, -9.2, 0.09, 1.9, 12, 0, Math.PI / 2);
  b.cyl("rust", 70.35, 1.8, -9.2, 0.18, 3, 14);
  b.sign(["MAIN DRAIN VALVE"], 70.17, 1.85, -9.2, 0.9, 0.18, Math.PI / 2, "#8a7420", "#14110a");
  const wheel = new THREE.Group();
  const rm = new THREE.MeshStandardMaterial({ color: 0x6a2a1a, metalness: 0.45, roughness: 0.65 });
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.028, 10, 32), rm));
  for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.48, 8), rm); s.rotation.z = (i * Math.PI) / 3; wheel.add(s); }
  wheel.position.set(72.22, 1.2, -9.2); wheel.rotation.y = Math.PI / 2; group.add(wheel);
  w.refs.wheel = wheel;
  const water = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 11.6), new THREE.MeshStandardMaterial({ color: 0x0c1a18, roughness: 0.05, metalness: 0.8, transparent: true, opacity: 0.82 }));
  water.rotation.x = -Math.PI / 2; water.position.set(75, 0.16, -6); group.add(water);
  w.updaters.push((dt, t) => {
    wheel.visible = !!F().valve_mounted;
    const y = F().drained ? -0.15 : 0.16 + Math.sin(t * 1.3) * 0.006;
    water.position.y += (y - water.position.y) * Math.min(1, dt * 0.5);
  });
  w.use("basement", {
    id: "valve", at: [72.3, 1.2, -9.2], size: [0.5, 0.6, 0.6], anim: "valve", name: "MAIN DRAIN VALVE",
    active: () => !F().drained,
    prompt: () => (F().valve_mounted ? (has("sewer_blueprint") ? "Press E to turn the valve" : "Which way drains it? Find the drainage blueprint.") : has("valve_handle") ? "Press E to fit the handle" : "The handle is missing."),
    use: () => {
      if (F().valve_mounted && !has("sewer_blueprint")) host.audio.denied();
      else if (F().valve_mounted) { host.setFlag("drained"); host.audio.splash(new THREE.Vector3(70, 0.5, -6)); host.audio.scrape(wheel.position); host.noise(wheel.position, 45); host.toast("The water drains away. The flood gate unseals."); }
      else if (has("valve_handle")) { host.audio.metal(wheel.position, 0.4); host.setFlag("valve_mounted"); }
      else host.audio.denied();
    },
  });
  door("flood", 70, -6, { axis: "z", w: 1.55, swing: -1, style: "flood", name: "FLOOD GATE", locked: true, lock: () => (F().drained ? null : "Held shut by water pressure.") });
  b.box("black", 68.9, 1.4, -6, 0.1, 2.9, 2.2);
  b.floor("concreteDark", 68.8, 70, -7, -5);
  b.wall("x", 68.9, 70, -7, [], { mat: "concrete" }); b.wall("x", 68.9, 70, -5, [], { mat: "concrete" });
  P.litter(b, 70.5, 79.5, -11.5, -0.5, 60, 53);
  lamp(74, -6, { power: 4, color: 0xffd9a0, flicker: 0.4, fixture: "bulb" });
  lamp(71, -9, { power: 3, red: true, color: 0xff3020, fixture: "bulb" });

  // ---- processor hall ----
  b.floor("concreteDark", 130, 162, -18, 6, 0.0);
  b.ceil(138, 162, -18, 6, 6);
  b.wall("x", 130, 138, -8, [], { mat: "metal" }); b.wall("x", 130, 138, -4, [], { mat: "metal" });
  b.wall("z", -18, -8, 138, [], { mat: "concrete", h: 6 }); b.wall("z", -4, 6, 138, [], { mat: "concrete", h: 6 });
  b.box("concrete", 138, 4.6, -6, 0.3, 2.8, 4);
  b.wall("z", -18, 6, 162, [], { mat: "concrete", h: 6 });
  b.wall("x", 138, 162, -18, [], { mat: "concrete", h: 6 }); b.wall("x", 138, 162, 6, [], { mat: "concrete", h: 6 });
  lamp(134, -6, { red: true, color: 0xff2a1a, power: 4, fixture: "bulb" });
  const cx = 152, cz = -6;
  b.cyl("metalDark", cx, 0.35, cz, 4.2, 0.7, 32); b.cyl("metal", cx, 0.85, cz, 3.2, 0.35, 32);
  b.cyl("metalDark", cx, 5.6, cz, 3, 0.8, 32);
  for (const y of [1.3, 4.9]) b.torus("rust", cx, y, cz, 2.4, 0.22, Math.PI / 2);
  for (let i = 0; i < 10; i++) {
    const a = ((i + 0.5) / 10) * Math.PI * 2, x = cx + Math.cos(a) * 2.6, zz = cz + Math.sin(a) * 2.6;
    b.cyl("metal", x, 3, zz, 0.16, 4.8, 10);
    b.tube("black", [[x, 5.6, zz], [cx + Math.cos(a) * 5, 5.9, cz + Math.sin(a) * 5], [cx + Math.cos(a) * 7.5, 2.5, cz + Math.sin(a) * 7.5], [cx + Math.cos(a) * 8.6, 0.1, cz + Math.sin(a) * 8.6]], 0.09);
  }
  b.collide(cx, cz, 7.4, 7.4, 0, 6);
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.25, 3), new THREE.MeshStandardMaterial({ color: 0x050505, emissive: 0x1a4038, emissiveIntensity: 0.5, roughness: 0.15, metalness: 0.9, flatShading: true }));
  core.position.set(cx, 3, cz); group.add(core); w.refs.core = core;
  const rings = new THREE.Group(); rings.position.copy(core.position); group.add(rings); w.refs.rings = rings;
  for (let i = 0; i < 3; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(1.55 + i * 0.22, 0.05, 10, 64), mats.chrome); t.rotation.set(i * 1.1, i * 0.7, 0); rings.add(t); }
  w.updaters.push((dt, t) => {
    const on = F().processor_started ? 1 : 0;
    core.rotation.y += dt * (0.08 + on * 1.4);
    rings.children.forEach((r, i) => { r.rotation.x += dt * (0.06 + on * 2) * (i + 1) * 0.5; r.rotation.y += dt * (0.04 + on * 1.3); });
    core.scale.setScalar(1 + Math.sin(t * (on ? 9 : 1.1)) * (on ? 0.08 : 0.012));
  });
  for (const zz of [-15, 3]) { for (let x = 141; x < 162; x += 4.2) P.serverRack(b, x + 1.5, zz + (zz < 0 ? -2.4 : 2.4), zz < 0 ? 0 : Math.PI); }
  // console
  b.box("metalDark", 144.6, 0.5, cz, 0.8, 1, 2.4); b.box("metal", 144.5, 1.05, cz, 1, 0.1, 2.5);
  for (let i = 0; i < 3; i++) b.cyl("black", 144.3, 1.12, cz - 0.4 + i * 0.4, 0.08, 0.06, 14);
  for (let i = 0; i < 24; i++) b.box(i % 6 === 0 ? "red" : "screen", 144.72, 1.11, cz - 1.1 + i * 0.095, 0.08, 0.02, 0.05);
  b.collide(144.6, cz, 1, 2.5, 0, 1.15);
  b.sign(["PROCESSOR CONTROL", "DO NOT ENGAGE"], 144.1, 0.7, cz, 1.2, 0.36, -Math.PI / 2, "#4a1410", "#d8c8b8");
  const cells = new THREE.Group();
  for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.18, 12), new THREE.MeshStandardMaterial({ color: 0x335544, emissive: 0x55ffaa, emissiveIntensity: 1.5 })); c.position.set(144.3, 1.2, cz - 0.4 + i * 0.4); cells.add(c); }
  group.add(cells);
  w.updaters.push(() => (cells.visible = !!F().cells_in));
  w.use("basement", {
    id: "processor", at: [144.25, 1.15, cz], size: [0.7, 0.4, 2.2], anim: "keyboard", name: "NUCLEAR PROCESSOR CONSOLE",
    active: () => !F().processor_started,
    prompt: () => {
      if (!F().power_on) return "No power.";
      const n = +has("core1") + +has("core2") + +has("core3");
      if (!F().cells_in) return n < 3 ? `Requires three isotope cells (${n}/3).` : "Press E to seat the isotope cells";
      if (!has("processor_warning") || !has("operating_procedure")) return "Read the warning and the procedure first.";
      return "Press E to enter authorization";
    },
    use: () => {
      const n = +has("core1") + +has("core2") + +has("core3");
      if (!F().power_on || n < 3) host.audio.denied();
      else if (!F().cells_in) { host.audio.metal(undefined, 0.5); host.setFlag("cells_in"); }
      else if (has("processor_warning") && has("operating_procedure")) host.puzzle("processor");
      else host.audio.denied();
    },
  });
  P.desk(b, 141, 1.5, Math.PI / 2, "metal"); P.chair(b, 142.2, 1.8, -1, true);
  P.desk(b, 158.5, -15.2, 0, "metal");
  P.labCoat(b, 143, -9, 1.2); P.corpse(b, 147.5, 2, 2.4);
  b.decal("pool", 147.3, 0.006, 1.8, 2.2, 2, "up");
  b.decal("drag", 148.5, 0.0075, -1, 1, 5, "up", 0.5);
  P.litter(b, 139, 161, -13, 2, 120, 59);
  w.item("basement", "processor_warning", 141, 0.8, 1.2, 1.4);
  w.item("basement", "operating_procedure", 144.55, 1.11, cz + 0.95, -1.4);
  w.item("basement", "tape2", 158.5, 0.8, -15.1);
  b.box("metal", 160.8, 0.45, 2, 0.6, 0.9, 0.6); b.collide(160.8, 2, 0.6, 0.6, 0, 0.95);
  w.item("basement", "core3", 160.8, 0.91, 2);
  for (const [x, zz] of [[142, -6], [152, 2.5], [152, -14], [160, -6]]) w.lamp("basement", x, 4.4, zz, { red: true, color: 0xff3a24, power: 14, range: 13, fixture: "bulb", flicker: 0.1 });
  w.lamp("basement", 147, 3.5, -6, { color: 0x8affd8, power: 7, range: 9, fixture: "none" });

  // lab timers: wind one and walk away to draw the entity elsewhere
  for (const [i, [x, y, zz]] of ([[119, 0.98, -4.4], [86.8, 0.95, -13], [116.9, 0.88, 0.1]] as const).entries()) {
    const clock = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 18), mats.red);
    body.rotation.x = Math.PI / 2;
    clock.add(body);
    for (const s of [-1, 1]) {
      const bell = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), mats.chrome);
      bell.position.set(s * 0.05, 0.072, 0);
      clock.add(bell);
    }
    clock.position.set(x, y, zz);
    group.add(clock);
    let fuse = 0;
    w.updaters.push((dt, t) => {
      clock.rotation.z = fuse > 0 && fuse < 2.5 ? Math.sin(t * 60) * 0.2 : 0;
      if (fuse <= 0) return;
      const before = fuse;
      fuse -= dt;
      if (before >= 2.5 && fuse < 2.5) host.audio.phone(clock.position);
      if (fuse <= 0) host.noise(clock.position, 45);
    });
    w.syncers.push(() => (fuse = 0));
    w.use("basement", {
      id: "timer" + i, at: [x, y, zz], size: [0.3, 0.3, 0.3], name: "LAB ALARM TIMER",
      prompt: "Press E to set it (rings in a few seconds — a distraction)", active: () => fuse <= 0,
      use: () => { host.audio.click(); fuse = 6; },
    });
  }
}

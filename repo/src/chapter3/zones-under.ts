/** ACT II to VI: Site Two beneath the town. */
import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Zone, ZoneDef } from "./kit";

let seed = 9;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function under(z: Zone, fog: number, density: number, sky = 0x8ea6ac, hemi = 0.9) {
  z.look = { sky: 0x020304, fog, density, hemiSky: sky, hemiGround: 0x1c1714, hemi, sun: 0, sunColor: 0xffffff, exposure: 1.2, outdoor: false };
}
/** ceiling and wall services that make a corridor read as machinery, not a box */
function conduits(z: Zone, x0: number, x1: number, zz: number, y: number) {
  z.pipe([x0, y, zz], [x1, y, zz], 0.11);
  z.pipe([x0, y - 0.3, zz + 0.08], [x1, y - 0.3, zz + 0.08], 0.05, "rubber");
  for (let x = x0 + 1; x < x1; x += 3) z.box(x, y - 0.42, zz, 0.08, 0.6, 0.35, "steel");
}
/** hospital bed with mattress, rails and restraints */
function bed(z: Zone, x: number, zz: number, ry = 0, linen = "linen") {
  const c = Math.cos(ry), s = Math.sin(ry);
  const put = (w: number, h: number, d: number, lx: number, y: number, lz: number, mat: string) =>
    z.add(new THREE.BoxGeometry(w, h, d), mat, x + lx * c + lz * s, y, zz - lx * s + lz * c, ry);
  put(0.95, 0.08, 2.05, 0, 0.5, 0, "steel");
  put(0.88, 0.14, 1.96, 0, 0.61, 0, linen);
  put(0.6, 0.1, 0.36, 0, 0.73, -0.72, "linen");
  put(0.97, 0.05, 0.1, 0, 0.7, -0.1, "rubber");
  put(0.97, 0.05, 0.1, 0, 0.7, 0.55, "rubber");
  put(0.95, 0.55, 0.05, 0, 0.75, -1.04, "steel");
  for (const lx of [-0.43, 0.43]) for (const lz of [-0.95, 0.95]) put(0.05, 0.5, 0.05, lx, 0.25, lz, "steel");
  const hx = Math.abs(c) * 0.5 + Math.abs(s) * 1.05, hz = Math.abs(s) * 0.5 + Math.abs(c) * 1.05;
  z.collide(x - hx, x + hx, zz - hz, zz + hz, 0.75);
}
/** glazed observation window set in a wall facing +z or -z */
function glazing(z: Zone, x: number, zz: number, w: number) {
  z.box(x, 1, zz, w, 1.6, 0.04, "glass");
  for (let dx = -w / 2; dx <= w / 2 + 0.01; dx += w / 3) z.box(x + dx, 1, zz, 0.07, 1.6, 0.1, "steel");
  z.box(x, 0.95, zz, w + 0.1, 0.08, 0.16, "steel");
  z.box(x, 2.6, zz, w + 0.1, 0.08, 0.16, "steel");
  z.collide(x - w / 2, x + w / 2, zz - 0.11, zz + 0.11);
}
function cabinet(z: Zone, x: number, zz: number, label?: string, face = 1) {
  z.box(x, 0, zz, 0.9, 1.75, 0.55, "steel", true);
  for (let y = 0.15; y < 1.7; y += 0.4) {
    z.box(x, y, zz + 0.285 * face, 0.82, 0.36, 0.015, "paintgreen");
    z.box(x, y + 0.24, zz + 0.3 * face, 0.22, 0.04, 0.02, "brass");
  }
  if (label) z.sign(label, x, 1.55, zz + 0.31 * face, face > 0 ? 0 : Math.PI, 0.62, 0.2);
}

export const UNDER_ZONES: Record<string, ZoneDef> = {
  service: {
    models: ["cardboard_box_01", "pipe_wrench", "metal_office_desk"],
    next: ["laba"],
    build(z) {
      seed = 601;
      under(z, 0x080a0a, 0.055, 0x7e8c86, 0.85);
      z.bounds = [-24, 24, -15, 15];
      z.box(0, -0.2, 0, 48, 0.2, 30, "paint");
      z.box(0, 3.4, 0, 48, 0.2, 30, "planks");
      z.wall(-24, -15, 24, -15, 3.4, "brick"); z.wall(-24, 15, 24, 15, 3.4, "brick");
      z.wall(-24, -15, -24, 15, 3.4, "brick"); z.wall(24, -15, 24, 15, 3.4, "brick");
      // a ring of tunnels around three solid cores, with side rooms
      z.box(-12, 0, 0, 10, 3.4, 12, "brick", true);
      z.box(3, 0, 0, 12, 3.4, 12, "brick", true);
      z.box(17, 0, 0, 8, 3.4, 12, "brick", true);
      // workshop (north-west) and store (south-east)
      z.wall(-18, -15, -18, -11, 3.4, "brick"); z.wall(-18, -9.2, -18, -9, 3.4, "brick");
      z.wall(12, 9, 12, 11, 3.4, "brick"); z.wall(12, 13, 12, 15, 3.4, "brick");
      z.prop("metal_office_desk", -22.5, -13.5, 0, { solid: true });
      z.box(-22.3, 0.8, -13.5, 0.5, 0.08, 0.09, "red");
      z.act("v_handle_a", -22.3, 0.95, -13.3, 2.2);
      z.box(21.5, 0, 13.6, 2, 0.9, 0.9, "rust", true);
      z.box(21.5, 0.9, 13.6, 0.5, 0.08, 0.09, "red");
      z.act("v_handle_b", 21.5, 1.05, 13.3, 2.2);
      // breaker wall
      z.box(-0.5, 0.6, -14.75, 3.6, 1.9, 0.2, "paintgreen");
      for (let k = 0; k < 8; k++) { z.box(-1.95 + k * 0.42, 1.2, -14.63, 0.24, 0.5, 0.06, "rubber"); z.box(-1.95 + k * 0.42, 1.85, -14.62, 0.08, 0.08, 0.04, k % 3 ? "signal" : "screen"); }
      z.sign("CẦU DAO CHÍNH", -0.5, 2.75, -14.6, 0, 2.6, 0.34, "#c9a93a");
      z.act("v_panel", -0.5, 1.4, -14.5, 2.2);
      z.sign("NÓ BÒ TRÊN ỐNG\nNÓ NHÌN BẰNG ĐÈN CỦA MÀY", -12, 1.7, 6.14, 0, 4, 1.1, "#3a302a", "#c9b8a0");
      z.act("v_note", -12, 1.6, 6.3);
      // lift
      z.box(23.7, 0, 0, 0.25, 2.8, 2.8, "steel");
      z.box(23.55, 0, 0, 0.05, 2.6, 0.04, "dark");
      z.box(23.6, 1.3, 1.75, 0.08, 0.3, 0.18, "screen");
      z.sign("THANG MÁY — CƠ SỞ HAI", 23.45, 3, 0, -Math.PI / 2, 2.6, 0.32, "#c9a93a");
      z.act("v_lift", 23.2, 1.3, 0, 2.4);
      for (const zz of [-14.6, -6.4, 6.4, 14.6]) conduits(z, -23.5, 23.5, zz, 2.95);
      for (const x of [-19.5, -4.5, 11]) for (let zz = -13; zz <= 13; zz += 6.5) z.pipe([x - 2, 3.2, zz], [x + 2, 3.2, zz], 0.07);
      for (const [x, zz] of [[-20, -10], [-3, -10], [13, -10], [-20, 10], [-3, 10], [15, 10], [-4.5, 0], [11, 0], [21.5, 0]] as [number, number][])
        z.lamp(x, 3, zz, x === -4.5 ? 0xff6a40 : 0xd7e6d8, 9, 12, (x + zz) % 3 === 0);
      for (let i = 0; i < 24; i++) z.prop("cardboard_box_01", (rnd() > 0.5 ? -22.8 : 22.6) + rnd() * 0.6, -8 + rnd() * 16, rnd() * 6);
      for (let k = 0; k < 7; k++) z.cylinder(-7 + k * 2.6, 0, 14.3, 0.38, 1.1, "rust", true);
      z.act("v_back", -23.4, 1.3, 2, 2.2);
      z.box(-23.85, 0, 2, 0.05, 3.3, 0.9, "rust");
      for (let k = 0; k < 9; k++) z.box(-23.75, 0.3 + k * 0.34, 2, 0.06, 0.05, 0.6, "steel");
      z.routes = [[[-20, -10], [11, -10], [11, 10], [-20, 10]]];
      z.hides = [{ pos: new THREE.Vector3(-23, 0, -5), exit: new THREE.Vector3(-21.5, 0, -5), yaw: -Math.PI / 2 }];
      z.spawns = { from_water: [-22, 2.5, -Math.PI / 2], from_laba: [21, 0, Math.PI / 2] };
    },
  },

  laba: {
    models: ["metal_office_desk", "drawer_cabinet", "dining_chair_02", "security_camera_01", "modern_arm_chair_01"],
    next: ["labb"],
    build(z) {
      seed = 701;
      under(z, 0x0b1210, 0.033, 0xbcd6ce, 1.05);
      z.bounds = [-20, 20, -12, 12];
      z.room(-20, 20, -12, 12, 3.3, { floor: "lab", wall: "labwall", ceil: "paint", skirt: "steel" });
      // central white corridor with three rooms north, two south
      z.wall(-20, -3, -15, -3, 3.3, "labwall"); glazing(z, -11.5, -3, 4.5); z.wall(-9.2, -3, -7, -3, 3.3, "labwall");
      z.wall(-5, -3, 4, -3, 3.3, "labwall"); z.wall(6, -3, 11, -3, 3.3, "labwall"); z.wall(13, -3, 20, -3, 3.3, "labwall");
      z.wall(-20, 3, -8, 3, 3.3, "labwall"); z.wall(-6, 3, 2, 3, 3.3, "labwall"); glazing(z, 5, 3, 6); z.wall(8, 3, 10, 3, 3.3, "labwall"); z.wall(12, 3, 20, 3, 3.3, "labwall");
      z.wall(-9, -12, -9, -3, 3.3, "labwall"); z.wall(8, -12, 8, -3, 3.3, "labwall"); z.wall(-1, 3, -1, 12, 3.3, "labwall");
      // observation room: chairs facing the glass, tape deck
      for (let i = 0; i < 4; i++) z.prop("dining_chair_02", -15 + i * 1.6, -5.5, Math.PI + (rnd() - 0.5));
      z.box(-17, 0, -10, 2.4, 0.82, 0.8, "steel", true);
      z.box(-17.3, 0.82, -10, 0.6, 0.24, 0.42, "rubber");
      for (const dx of [-0.14, 0.14]) z.add(new THREE.TorusGeometry(0.09, 0.02, 8, 20).rotateX(Math.PI / 2), "brass", -17.3 + dx, 1.08, -10);
      z.act("a_tape", -17.2, 1.05, -9.8, 2.2);
      z.sign("BUỒNG QUAN SÁT 112", -6, 2.75, -2.86, 0, 2, 0.3);
      // discovery room: borehole column behind a rail
      z.cylinder(0, 0, -8, 0.7, 3.3, "glass", true, 24);
      z.cylinder(0, 0, -8, 0.22, 3.3, "core", false, 12);
      for (let y = 0.3; y < 3.2; y += 0.55) z.add(new THREE.TorusGeometry(0.74, 0.04, 8, 30).rotateX(Math.PI / 2), "steel", 0, y, -8);
      z.lamp(0, 2.9, -7, 0xd080b0, 5, 8, true, false);
      z.box(-4, 0, -10.5, 1.8, 0.8, 0.7, "steel", true);
      z.box(-4, 0.8, -10.5, 0.42, 0.03, 0.3, "wine");
      z.act("a_origin", -4, 0.95, -10.3);
      z.sign("GIẾNG KHOAN 3 — 1987", 0, 2.7, -11.85, 0, 3, 0.35);
      // director's office at the far end
      z.prop("metal_office_desk", 15, -8.5, 0, { solid: true });
      z.prop("modern_arm_chair_01", 15, -10, 0);
      z.prop("drawer_cabinet", 18.8, -11, 0, { solid: true });
      z.act("a_drawer", 15, 0.9, -8.2);
      z.sign("GIÁM ĐỐC NGHIÊN CỨU", 12, 2.75, -2.86, 0, 2.2, 0.3);
      // wards with beds
      for (let i = 0; i < 4; i++) bed(z, -17.5 + i * 3.6, 9.5, 0);
      for (let i = 0; i < 4; i++) bed(z, 2.5 + i * 4.2, 9.5, 0);
      for (let i = 0; i < 3; i++) z.pipe([-15.7 + i * 3.6, 0, 9.5], [-15.7 + i * 3.6, 1.9, 9.5], 0.015, "steel");
      z.sign("MEN NGOAN NGỦ GIỎI", -10, 2.3, 11.85, Math.PI, 3.2, 0.5, "#e7ddc4", "#a23b52");
      for (let x = -16; x <= 16; x += 8) z.lamp(x, 3.05, 0, 0xe4fff4, 7, 9, x === 8);
      for (const [x, zz, f] of [[-14, -8, false], [-17, -9, true], [15, -8, false], [-10, 8, true], [8, 8, false]] as [number, number, boolean][]) z.lamp(x, 3.05, zz, 0xdcefe8, 5, 9, f);
      z.prop("security_camera_01", 19.7, 0, -Math.PI / 2, { y: 2.7 });
      z.act("a_back", -19.4, 1.3, 0, 2.2);
      z.box(-19.86, 0, 0, 0.06, 2.6, 2.2, "steel");
      z.act("a_to_labb", 19.3, 1.3, 0, 2.4);
      z.box(19.86, 0, 0, 0.06, 2.6, 2.2, "rust");
      z.sign("KHO LƯU TRỮ B", 19.75, 2.9, 0, -Math.PI / 2, 2, 0.3, "#c9a93a");
      z.routes = [[[-16, 0], [16, 0]], [[12, 0], [11, 7], [4, 8], [11, 6]]];
      z.hides = [{ pos: new THREE.Vector3(-19, 0, -11), exit: new THREE.Vector3(-18, 0, -10), yaw: -Math.PI * 0.75 }];
      z.spawns = { from_service: [-17.5, 0, -Math.PI / 2], from_labb: [17, 0, Math.PI / 2] };
    },
  },

  labb: {
    models: ["cardboard_box_01", "metal_office_desk"],
    next: ["isolation"],
    build(z) {
      seed = 809;
      under(z, 0x0a0c0c, 0.045, 0x9aa8a0, 0.85);
      z.bounds = [-16, 16, -18, 18];
      z.room(-16, 16, -18, 18, 4.4, { floor: "planks", wall: "brick", ceil: "paint" });
      // archive stacks: staggered gaps make a maze with sight lines to hide in
      const gaps = [-6, 7, -2, 10, -10, 3];
      gaps.forEach((gap, row) => {
        const zz = -11 + row * 4.4;
        for (let x = -13; x <= 13; x += 1.15) {
          if (Math.abs(x - gap) < 1.7) continue;
          z.box(x, 0, zz, 0.06, 2.5, 0.6, "rust");
          for (let y = 0.1; y < 2.5; y += 0.6) {
            z.box(x + 0.57, y, zz, 1.12, 0.035, 0.6, "steel");
            for (let k = 0; k < 4; k++) if (rnd() > 0.25) z.box(x + 0.17 + k * 0.27, y + 0.035, zz + (rnd() - 0.5) * 0.08, 0.2, 0.32 + rnd() * 0.16, 0.42, rnd() > 0.8 ? "wine" : rnd() > 0.5 ? "planks" : "linen");
          }
        }
        z.collide(-13.1, gap - 1.6, zz - 0.32, zz + 0.32);
        z.collide(gap + 1.6, 14.2, zz - 0.32, zz + 0.32);
      });
      cabinet(z, -12, -17.4, "09 – 10");
      for (const [i, x] of [-10.9, -9.8, -8.7, -7.6].entries()) cabinet(z, x, -17.4, `${11 + i * 2} – ${12 + i * 2}`);
      z.add(new THREE.TorusGeometry(0.2, 0.025, 8, 24, Math.PI * 1.7), "red", -12, 2.25, -17.85);
      for (let k = 0; k < 3; k++) z.box(-12, 1.82 + k * 0.08, -17.86, 0.42, 0.025, 0.02, "red");
      z.act("b_file10", -12, 1.1, -17, 2);
      z.prop("metal_office_desk", 11, -16, 0, { solid: true });
      z.box(11, 0.8, -16, 0.3, 0.02, 0.42, "china");
      z.act("b_hale", 11, 0.95, -15.8);
      for (const [x, zz, f] of [[-12, -15, false], [9, -15, true], [-6, -9, true], [7, -5, false], [-2, 0, true], [10, 4, false], [-10, 9, true], [3, 13, false]] as [number, number, boolean][]) z.lamp(x, 3.9, zz, 0xffdcae, 7, 9, f);
      for (let i = 0; i < 26; i++) z.prop("cardboard_box_01", -15 + rnd() * 1.2, -12 + rnd() * 26, rnd() * 6, { y: (i % 2) * 0.28 });
      z.scatter(new THREE.PlaneGeometry(0.21, 0.29).rotateX(-Math.PI / 2), "linen", Array.from({ length: 220 }, () => [-14 + rnd() * 28, 0.01 + rnd() * 0.01, -16 + rnd() * 32, rnd() * 6, 1]));
      z.act("b_back", 0, 1.3, 17.5, 2.2);
      z.box(0, 0, 17.86, 2.2, 2.8, 0.05, "rust");
      z.act("b_to_iso", 15.4, 1.3, -14, 2.4);
      z.box(15.86, 0, -14, 0.05, 2.8, 2.2, "steel");
      z.sign("KHU CÁCH LY", 15.75, 3.1, -14, -Math.PI / 2, 2, 0.32, "#8a1f18", "#f3e9d0");
      z.routes = [[[-6, 15], [3, -13], [7, -8.8], [-2, 0], [10, 2], [-10, 6.5], [3, 11]]];
      z.hides = [{ pos: new THREE.Vector3(15, 0, 8), exit: new THREE.Vector3(14, 0, 8), yaw: Math.PI / 2 }, { pos: new THREE.Vector3(-15, 0, -16), exit: new THREE.Vector3(-14, 0, -15), yaw: -Math.PI / 2 }];
      z.spawns = { from_laba: [0, 15.5, 0], from_iso: [13.5, -14, Math.PI / 2] };
    },
  },

  isolation: {
    models: ["dining_chair_02", "metal_office_desk"],
    next: ["flooded"],
    build(z) {
      seed = 907;
      under(z, 0x0c0e12, 0.04, 0xa8b4d0, 0.95);
      z.bounds = [-12, 12, -16, 14];
      z.room(-12, 12, -16, 14, 3.4, { floor: "lab", wall: "paint", skirt: "steel" });
      // numbered cells down both sides; cell 10 at the head of the hall
      for (const side of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          const zz = -7 + i * 5;
          z.wall(side * 5, zz - 2.5, side * 12, zz - 2.5, 3.4, "labwall");
          z.wall(side * 5, zz - 2.5, side * 5, zz - 0.8, 3.4, "labwall");
          z.wall(side * 5, zz + 0.8, side * 5, zz + 2.5, 3.4, "labwall");
          for (let k = -0.7; k <= 0.7; k += 0.2) z.box(side * 5, 0, zz + k, 0.05, 2.5, 0.05, "rust");
          z.collide(side * 5 - 0.1, side * 5 + 0.1, zz - 0.8, zz + 0.8);
          z.sign(String(side < 0 ? i * 2 + 1 : i * 2 + 2), side * 4.86, 2.8, zz, (-side * Math.PI) / 2, 0.5, 0.36);
          bed(z, side * 9.5, zz, Math.PI / 2, "paint");
        }
      }
      // cell 10
      z.wall(-5, -16, -5, -10.5, 3.4, "labwall"); z.wall(5, -16, 5, -10.5, 3.4, "labwall");
      glazing(z, -2.9, -10.5, 4); glazing(z, 2.9, -10.5, 4);
      z.sign("BUỒNG 10", 0, 2.9, -10.38, 0, 1.6, 0.4, "#e7ddc4", "#8a1f18");
      const gate = new THREE.Group();
      z.group.add(gate);
      for (let k = -0.8; k <= 0.8; k += 0.16) {
        const bar = new THREE.Mesh(z.own(new THREE.CylinderGeometry(0.022, 0.022, 2.6, 8)), new THREE.MeshStandardMaterial({ color: 0x70757a, metalness: 0.8, roughness: 0.4 }));
        z.own(bar.material as THREE.Material);
        bar.position.set(k, 1.3, -10.5);
        gate.add(bar);
      }
      const block = z.collide(-0.9, 0.9, -10.62, -10.38);
      z.tick.push((dt, _t, flags) => {
        if (!flags.linh_freed) return;
        block.off = true;
        gate.position.y = Math.min(2.7, gate.position.y + dt * 1.4);
      });
      z.box(1.35, 0.9, -10.3, 0.3, 0.5, 0.12, "rubber");
      z.box(1.35, 1.2, -10.23, 0.2, 0.1, 0.02, "screen");
      z.act("i_lock", 1.3, 1.2, -10, 2.2);
      bed(z, -3.2, -14, 0);
      // her drawings of the outside, the only colour down here
      ["BIỂN?", "ANH AN ☺", "MẶT TRỜI", "CHÓ"].forEach((t, i) => z.sign(t, -1.8 + i * 1.3, 1.6 + (i % 2) * 0.35, -15.86, 0, 0.9, 0.65, ["#bcd8e8", "#f0dca8", "#f3c27a", "#cfe0b4"][i], "#3a302a"));
      z.box(2.8, 0, -14.8, 0.9, 0.55, 0.6, "planks", true);
      z.box(-6.8, 0, 12.6, 1.4, 0.8, 0.7, "steel", true);
      z.box(-6.8, 0.8, 12.6, 0.45, 0.14, 0.3, "rust");
      z.act("i_tape", -6.8, 1, 12.3);
      for (let i = 0; i < 4; i++) z.lamp(0, 3.1, -7 + i * 5.5, 0xdde6ff, 6, 9, i % 2 === 1);
      z.lamp(0, 3.1, -13, 0xffd9b0, 6, 8, false);
      for (let i = 0; i < 14; i++) z.prop("dining_chair_02", -3.5 + rnd() * 7, 11.5 + rnd() * 1.6, rnd() * 6, { scale: 0.8 });
      z.act("i_back", 0, 1.3, 13.5, 2.2);
      z.box(0, 0, 13.86, 2.2, 2.8, 0.05, "steel");
      z.act("i_to_flood", 8, 1.3, 13.4, 2.4);
      z.box(8, 0, 13.86, 2.2, 2.8, 0.05, "rust");
      z.sign("KHU NGẬP — ĐƯỜNG XUỐNG LÕI", 8, 3.05, 13.8, Math.PI, 3.2, 0.3, "#c9a93a");
      z.routes = [[[0, 12], [0, -8]]];
      z.spawns = { from_labb: [0, 11.5, 0], from_flood: [8, 11.5, 0] };
    },
  },

  flooded: {
    models: ["cardboard_box_01"],
    next: ["core"],
    build(z) {
      seed = 1009;
      under(z, 0x061012, 0.042, 0x78a8b0, 0.95);
      z.bounds = [-18, 18, -22, 22];
      z.room(-18, 18, -22, 22, 6, { floor: "paint", wall: "brick" });
      // dry dock at each end, two side walkways, deep water between with stepping platforms
      const water = z.pool(-12.5, 12.5, -15, 15, 0.42);
      z.tick.push((dt, _t, flags) => { if (flags.pumps_on && water.mesh.position.y > 0.07) water.mesh.position.y -= dt * 0.05; });
      for (const x of [-12.7, 12.7]) for (let zz = -14; zz <= 14; zz += 2) z.cylinder(x, 0, zz, 0.04, 1.05, "steel", false, 6);
      for (const x of [-12.7, 12.7]) z.pipe([x, 1.05, -14], [x, 1.05, 14], 0.035, "steel");
      z.box(-6, 0, 4, 3, 0.2, 3, "grate"); z.box(2, 0, -2, 4, 0.2, 2.4, "grate"); z.box(7, 0, 7, 2.6, 0.2, 2.6, "grate"); z.box(-3, 0, -9, 3, 0.2, 3, "grate");
      for (const [x, zz] of [[-8, -5], [6, -10], [0, 9], [-9, 11], [9, 0]]) { z.cylinder(x, 0, zz, 0.7, 6, "rust", true); z.add(new THREE.TorusGeometry(0.75, 0.08, 8, 24).rotateX(Math.PI / 2), "steel", x, 1.4, zz); }
      // right walkway is fenced off; the nurses' passage is the way round
      for (let k = 12.8; k < 18; k += 0.3) z.box(k, 0, 6, 0.05, 2.8, 0.05, "rust");
      const mesh = z.collide(12.7, 18, 5.85, 6.15);
      z.tick.push((_dt, _t, flags) => { if (flags.linh_path) mesh.off = true; });
      const pump = (x: number, zz: number, id: string, label: string) => {
        z.box(x, 0, zz, 1.3, 0.9, 1.3, "paintgreen", true);
        z.cylinder(x, 0.9, zz, 0.42, 0.7, "rust", false, 20);
        z.pipe([x, 1.5, zz], [x, 1.5, zz - 3], 0.16);
        z.box(x, 0.55, zz + 0.67, 0.3, 0.22, 0.04, "signal");
        z.sign(label, x, 1.95, zz + 0.45, 0, 1, 0.3, "#c9a93a");
        z.act(id, x, 0.9, zz + 0.8, 2.2);
      };
      pump(-15.8, -8, "f_pump_a", "BƠM TRÁI");
      pump(15.8, -8, "f_pump_b", "BƠM PHẢI");
      z.act("f_linh", 15, 1.3, 6.6, 2.4);
      z.box(0, 0, -21.6, 3.4, 3.4, 0.4, "steel");
      z.add(new THREE.TorusGeometry(0.7, 0.09, 10, 32), "rust", 0, 1.6, -21.3);
      z.act("f_to_core", 0, 1.4, -20.8, 2.6);
      z.sign("LÕI — KHÔNG NÓI CHUYỆN QUÁ CỬA NÀY", 0, 3.9, -21.75, 0, 6, 0.5, "#8a1f18", "#f3e9d0");
      for (const [x, zz, f] of [[-15, 17, false], [15, 17, true], [-15, -2, true], [15, -2, false], [0, -18, false], [-15, -17, false], [15, -17, true], [0, 1, true]] as [number, number, boolean][]) z.lamp(x, 4.6, zz, 0x9fe0e8, 14, 14, f);
      for (let k = 0; k < 5; k++) z.pipe([-18, 4 + k * 0.35, -20 + k * 10], [18, 4 + k * 0.35, -20 + k * 10], 0.2);
      for (let i = 0; i < 14; i++) z.prop("cardboard_box_01", -17 + rnd() * 34, 17 + rnd() * 4, rnd() * 6);
      z.act("i_back", 0, -5, 30, 0.1);
      z.routes = [[[-6, -6], [6, 2], [-4, 10], [4, -10]]];
      z.spawns = { from_iso: [0, 19, 0], from_core: [0, -18.5, Math.PI] };
    },
  },

  core: {
    models: ["metal_office_desk"],
    next: ["escape"],
    build(z) {
      seed = 1103;
      under(z, 0x10070e, 0.028, 0xb098b8, 0.95);
      z.bounds = [-20, 20, -20, 20];
      // circular chamber
      z.cylinder(0, -0.2, 0, 20, 0.2, "grate", false, 64);
      const N = 40;
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2, x = Math.sin(a) * 18.5, zz = Math.cos(a) * 18.5;
        z.add(new THREE.BoxGeometry(3, 10, 0.4), i % 5 ? "brick" : "steel", x, 5, zz, a);
        z.collide(x - 1.4, x + 1.4, zz - 1.4, zz + 1.4, 10);
        if (i % 5 === 0) z.pipe([x * 0.96, 0, zz * 0.96], [x * 0.96, 10, zz * 0.96], 0.24);
      }
      // the core: a grown mass in a ribbed well
      const ico = new THREE.IcosahedronGeometry(2.3, 24);
      ico.deleteAttribute("uv");
      ico.deleteAttribute("normal");
      const smooth = mergeVertices(ico);
      ico.dispose();
      smooth.computeVertexNormals();
      const mass = z.mesh(smooth, "core", 0, 4.2, 0);
      const pos = mass.geometry.getAttribute("position"), base = Float32Array.from(pos.array as Float32Array);
      z.tick.push((_dt, t, flags) => {
        const beat = flags.core_off ? 0 : 1;
        for (let i = 0; i < pos.count; i++) {
          const x = base[i * 3], y = base[i * 3 + 1], w = base[i * 3 + 2];
          const k = 1 + Math.sin(x * 3.1 + t * 2 * beat) * Math.sin(y * 2.7 - t * 1.3 * beat) * Math.sin(w * 3.7) * 0.22 + Math.sin(t * 2.4) * 0.03 * beat;
          pos.setXYZ(i, x * k, y * k, w * k);
        }
        pos.needsUpdate = true;
        mass.geometry.computeVertexNormals();
        if (flags.core_off) mass.position.y = Math.max(2.4, mass.position.y - 0.01);
      });
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(Math.sin(a) * 1.4, 4, Math.cos(a) * 1.4), new THREE.Vector3(Math.sin(a) * 4, 6 - (i % 3), Math.cos(a) * 4), new THREE.Vector3(Math.sin(a + 0.2) * 3.6, 0.6, Math.cos(a + 0.2) * 3.6), new THREE.Vector3(Math.sin(a + 0.4) * 7, 0.05, Math.cos(a + 0.4) * 7)]);
        z.add(new THREE.TubeGeometry(curve, 30, 0.09 + (i % 3) * 0.04, 8), i % 2 ? "flesh" : "rubber");
      }
      z.add(new THREE.TorusGeometry(3.3, 0.35, 12, 48).rotateX(Math.PI / 2), "rust", 0, 0.3, 0);
      z.collide(-2.9, 2.9, -2.9, 2.9, 5);
      z.lamp(0, 7.5, 3, 0xe070b0, 26, 20, true, false);
      for (const [x, zz] of [[-12, 8], [12, 8], [-12, -8], [12, -8], [0, 14]]) z.lamp(x, 4.5, zz, 0xffd8c0, 14, 14, false);
      z.prop("metal_office_desk", 6, 13, Math.PI, { solid: true });
      z.box(6, 0.8, 13, 0.36, 0.06, 0.46, "wine");
      z.act("c_log", 6, 0.95, 12.8, 2);
      const line = (x: number, id: string, label: string) => {
        z.pipe([x, 0, -1], [x, 1.5, -1], 0.2);
        z.pipe([x, 0.5, -1], [x * 0.3, 0.3, -1], 0.2);
        z.add(new THREE.TorusGeometry(0.36, 0.05, 8, 24), "red", x, 1.35, -0.72);
        z.sign(label, x, 2.1, -0.75, 0, 0.9, 0.3, "#c9a93a");
        z.act(id, x, 1.3, -0.4, 2.2);
        z.collide(x - 0.25, x + 0.25, -1.3, -0.8);
      };
      line(-9, "c_line_a", "DƯỠNG CHẤT A");
      line(9, "c_line_b", "DƯỠNG CHẤT B");
      z.box(0, 0, 8, 1.4, 1, 0.8, "paintgreen", true);
      z.box(0, 1, 8, 0.1, 0.6, 0.1, "steel");
      z.box(0, 1.6, 8, 0.5, 0.09, 0.09, "red");
      z.act("c_lever", 0, 1.3, 8.5, 2.2);
      z.act("c_to_escape", 0, 1.4, -17, 2.6);
      z.box(0, 0, -18.1, 2.8, 3.2, 0.2, "steel");
      z.sign("THOÁT HIỂM", 0, 3.7, -17.9, 0, 2.4, 0.45, "#1f5a3a", "#eef6ee");
      z.routes = [[[-10, 10], [10, 10], [10, -10], [-10, -10]]];
      z.spawns = { from_flood: [0, 16, 0], from_escape: [0, -15, Math.PI] };
    },
  },

  escape: {
    models: ["cardboard_box_01"],
    next: ["mansion"],
    build(z) {
      seed = 1201;
      under(z, 0x100504, 0.035, 0xd09080, 0.9);
      z.bounds = [-7, 7, -62, 34];
      z.box(0, -0.2, -14, 14, 0.2, 96, "grate");
      z.box(0, 4.4, -14, 14, 0.2, 96, "paint");
      z.wall(-7, -62, -7, 34, 4.4, "brick"); z.wall(7, -62, 7, 34, 4.4, "brick");
      z.wall(-7, 34, 7, 34, 4.4, "brick"); z.wall(-7, -62, 7, -62, 4.4, "brick");
      // a long run with staggered wreckage, two shutter frames, rising levels of damage
      const debris = [[-3.5, 22, 4.5], [3, 14, 6], [-2.5, 4, 5], [3.8, -6, 4], [-3, -18, 6], [2.5, -28, 5.5], [-3.8, -38, 4], [3, -46, 5]];
      for (const [x, zz, w] of debris) {
        z.box(x, 0, zz, w, 0.9, 0.9, "rust", true);
        z.box(x + 0.6, 0.9, zz, w * 0.5, 0.5, 0.6, "planks");
        z.pipe([x - w / 2, 1.5, zz], [x + w / 2, 3.8, zz + 1], 0.12);
      }
      const shutter = (zz: number, flag: string, id: string) => {
        for (const x of [-4.6, 4.6]) z.box(x, 0, zz, 4.8, 4.4, 0.5, "steel", true);
        const door = new THREE.Group();
        z.group.add(door);
        const slab = z.mesh(new THREE.BoxGeometry(4.4, 4.2, 0.25), "rust", 0, 2.1, zz);
        door.add(slab);
        door.position.y = 3.9;
        const col = z.collide(-2.2, 2.2, zz - 0.2, zz + 0.2);
        col.off = true;
        z.tick.push((dt, _t, flags) => {
          if (flags[flag + "_broken"]) {
            col.off = true;
            door.position.y = 1.2;
            slab.rotation.set(-0.9, 0, 0.25);
            return;
          }
          if (!flags[flag]) return;
          door.position.y = Math.max(0, door.position.y - dt * 4.5);
          if (door.position.y < 1.6) col.off = false;
        });
        z.box(2.6, 1, zz - 0.45, 0.16, 0.4, 0.14, "red");
        z.act(id, 2.6, 1.3, zz - 0.8, 2.4);
        z.lamp(0, 4.1, zz + 1.2, 0xff5030, 10, 10, true);
      };
      shutter(-12, "shutter_1", "x_lever_1");
      shutter(-42, "shutter_2", "x_lever_2");
      for (let zz = 28; zz > -60; zz -= 8) {
        z.lamp((zz / 8) % 2 ? -6 : 6, 3.6, zz, zz % 16 === 4 ? 0xff4020 : 0xffb080, 9, 11, zz % 3 === 0);
        conduits(z, -6.8, -6.2, zz, 3.8);
      }
      for (const x of [-6.6, 6.6]) { z.pipe([x, 3.3, -62], [x, 3.3, 34], 0.2); z.pipe([x, 2.8, -62], [x, 2.8, 34], 0.08, "rubber"); }
      z.box(0, 0, -61.6, 4.2, 3.6, 0.4, "steel");
      z.add(new THREE.TorusGeometry(0.8, 0.1, 10, 32), "red", 0, 1.7, -61.35);
      z.sign("CỬA CHỐNG NỔ — LỐI LÊN MẶT ĐẤT", 0, 4, -61.3, 0, 5, 0.4, "#c9a93a");
      z.box(3.1, 0.7, -60.8, 0.14, 0.9, 0.14, "red");
      z.act("x_door", 0, 1.4, -60.4, 3);
      z.spawns = { from_core: [0, 29, 0] };
    },
  },
};

/**
 * Interiors of the gas station, school and water plant, embedded into the continuous Hollow Creek
 * world (see hollow.ts). Coordinates are local; the caller sets `zone.origin`.
 */
import * as THREE from "three";
import { type Zone } from "./kit";

let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** pebbles, paper and grass tufts left to gather */
export function litter(z: Zone, x0: number, x1: number, z0: number, z1: number, n: number) {
  const pick = () => [x0 + rnd() * (x1 - x0), z0 + rnd() * (z1 - z0)];
  z.scatter(new THREE.DodecahedronGeometry(0.06), "paint", Array.from({ length: n }, () => { const [x, zz] = pick(); return [x, 0.02, zz, rnd() * 6, 0.4 + rnd()]; }));
  z.scatter(new THREE.PlaneGeometry(0.22, 0.3).rotateX(-Math.PI / 2), "linen", Array.from({ length: n >> 1 }, () => { const [x, zz] = pick(); return [x, 0.012 + rnd() * 0.004, zz, rnd() * 6, 0.6 + rnd() * 0.5]; }));
  z.scatter(new THREE.ConeGeometry(0.012, 0.22, 3), "drygrass", Array.from({ length: n * 2 }, () => { const [x, zz] = pick(); return [x, 0.1, zz, rnd() * 6, 0.5 + rnd(), (rnd() - 0.5) * 0.6]; }));
}


export function buildGas(z: Zone) {
  seed = 307;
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
      z.lamp(-4, 4.2, 5.5, 0xdfeaff, 7, 11, true).needs = "power_town";
      z.lamp(4, 4.2, 5.5, 0xdfeaff, 7, 11, false).needs = "power_town";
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
      z.lamp(0, 3.1, -9, 0xbfffd8, 5, 10, true).needs = "power_town";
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
      z.prop("covered_car", 13, 3, Math.PI / 2, { solid: true });
      for (let i = 0; i < 5; i++) z.prop("cardboard_box_01", -6 + rnd(), -12 + rnd() * 2, rnd() * 6);
      z.box(-20, 0, 14, 0.1, 2.2, 0.1, "steel", true);
}

export function buildSchool(z: Zone) {
  seed = 401;
  z.box(0, -0.18, 0, 36, 0.2, 28, "wood");
  z.wall(-18, -14, 18, -14, 3.6, "sage"); z.wall(-18, 14, 18, 14, 3.6, "sage"); z.wall(18, -14, 18, 14, 3.6, "sage");
  z.wall(-18, -14, -18, -1.2, 3.6, "sage"); z.wall(-18, 1.2, -18, 14, 3.6, "sage");
  z.box(-18, 2.4, 0, 0.22, 1.2, 2.4, "sage");
  z.box(0, 3.6, 0, 36, 0.2, 28, "paint");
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
      z.routes = [[[-14, 0], [-11, -3], [-7, -6], [-11, -3], [1.2, 0], [10, 0], [10, 4], [8, 6], [10, 3], [1, 0]]];
      z.hides = [{ pos: new THREE.Vector3(-16, 0, 1.9), exit: new THREE.Vector3(-16, 0, 0.6), yaw: 0 }, { pos: new THREE.Vector3(16.6, 0, 13), exit: new THREE.Vector3(15.4, 0, 12.4), yaw: Math.PI / 2 }];
}

export function buildWater(z: Zone) {
  seed = 503;
  z.box(0, -0.18, -2, 32, 0.2, 32, "paint");
  z.wall(-16, -18, 16, -18, 7, "brick"); z.wall(-16, -18, -16, 14, 7, "brick"); z.wall(16, -18, 16, 14, 7, "brick");
  z.wall(-16, 14, -1.3, 14, 7, "brick"); z.wall(1.3, 14, 16, 14, 7, "brick");
  z.box(0, 3, 14, 2.6, 4, 0.22, "brick");
  z.box(0, 7, -2, 32, 0.2, 32, "rust");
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
}

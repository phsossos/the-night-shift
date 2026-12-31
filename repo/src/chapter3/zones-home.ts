/** Epilogue: the house on the hill, and (bad ending only) the reporter's room. */
import * as THREE from "three";
import type { Zone, ZoneDef } from "./kit";

let seed = 5;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** wall with window openings, daylight panes, frames and curtains */
function windowWall(z: Zone, x0: number, x1: number, zz: number, windows: number[], face: 1 | -1) {
  let x = x0;
  for (const w of [...windows, x1 + 1.2]) {
    const end = Math.min(x1, w - 1.2);
    if (end > x) z.box((x + end) / 2, 0, zz, end - x, 3.2, 0.24, "cream");
    if (w <= x1) {
      z.box(w, 0, zz, 2.4, 0.7, 0.24, "cream");
      z.box(w, 2.6, zz, 2.4, 0.6, 0.24, "cream");
      z.box(w, 0.7, zz - 0.1 * face, 2.4, 1.9, 0.02, "daylight");
      for (const dx of [-1.18, 0, 1.18]) z.box(w + dx, 0.7, zz, 0.08, 1.9, 0.14, "white");
      z.box(w, 0.66, zz + 0.1 * face, 2.6, 0.07, 0.3, "white");
      for (const dx of [-1.35, 1.35]) for (let k = 0; k < 3; k++) z.cylinder(w + dx + (k - 1) * 0.09, 0.15, zz + 0.2 * face, 0.06, 2.55, "linen", false, 8);
      z.box(w, 2.72, zz + 0.2 * face, 3.1, 0.04, 0.04, "brass");
    }
    x = w + 1.2;
  }
  z.collide(x0, x1, zz - 0.13, zz + 0.13);
}
function books(z: Zone, x: number, y: number, zz: number, len: number) {
  for (let k = 0; k < len; k += 0.055) if (rnd() > 0.12) z.box(x + k, y, zz, 0.04 + rnd() * 0.012, 0.2 + rnd() * 0.09, 0.17, ["wine", "fabric", "sage", "brass", "linen", "paintgreen"][Math.floor(rnd() * 6)]);
}
function shelf(z: Zone, x: number, zz: number, w: number) {
  z.box(x, 0, zz, w, 0.06, 0.32, "warmwood");
  for (let y = 0.45; y < 2.2; y += 0.42) { z.box(x, y, zz, w, 0.035, 0.32, "warmwood"); books(z, x - w / 2 + 0.06, y + 0.035, zz, w - 0.14); }
  for (const dx of [-w / 2, w / 2]) z.box(x + dx, 0, zz, 0.05, 2.2, 0.34, "warmwood");
  z.collide(x - w / 2, x + w / 2, zz - 0.18, zz + 0.18, 2.2);
}
function mug(z: Zone, x: number, y: number, zz: number, mat = "china") {
  z.add(new THREE.CylinderGeometry(0.045, 0.04, 0.1, 16, 1, true), mat, x, y + 0.05, zz);
  z.add(new THREE.CircleGeometry(0.043, 16).rotateX(-Math.PI / 2), "warmwood", x, y + 0.085, zz);
  z.add(new THREE.TorusGeometry(0.028, 0.008, 6, 12), mat, x + 0.058, y + 0.05, zz);
}
function frame(z: Zone, x: number, y: number, zz: number, ry: number, text: string, bg: string) {
  z.add(new THREE.BoxGeometry(0.62, 0.48, 0.035), "warmwood", x, y, zz, ry);
  z.sign(text, x + Math.sin(ry) * 0.025, y, zz + Math.cos(ry) * 0.025, ry, 0.52, 0.38, bg, "#3a302a");
}
function softBed(z: Zone, x: number, zz: number, cover: string) {
  z.box(x, 0, zz, 1.7, 0.34, 2.2, "warmwood", true);
  z.box(x, 0.34, zz, 1.62, 0.22, 2.12, "linen");
  z.box(x, 0.56, zz + 0.3, 1.66, 0.08, 1.5, cover);
  for (const dx of [-0.4, 0.4]) z.add(new THREE.CapsuleGeometry(0.11, 0.42, 6, 12).rotateZ(Math.PI / 2), "china", x + dx, 0.66, zz - 0.78);
  z.box(x, 0, zz - 1.16, 1.8, 1.15, 0.1, "warmwood");
}

export const HOME_ZONES: Record<string, ZoneDef> = {
  mansion: {
    models: ["sofa_03", "modern_arm_chair_01", "modern_coffee_table_01", "dining_table", "dining_chair_02", "television_02", "potted_plant_01", "potted_plant_02", "metal_office_desk", "drawer_cabinet", "covered_car", "painted_wooden_bench", "vintage_suitcase", "cardboard_box_01", "Camera_01"],
    next: [],
    build(z) {
      seed = 1301;
      z.look = { sky: 0x9cc4e4, fog: 0xbcd4e4, density: 0.004, hemiSky: 0xdfeeff, hemiGround: 0x8a7350, hemi: 1.7, sun: 2.4, sunColor: 0xffe4bc, exposure: 1.05, outdoor: true };
      z.bounds = [-19, 19, -13, 22];
      z.box(0, -0.22, 2, 90, 0.2, 80, "lawn");
      // ---- house, open to the sky at ceiling height so the afternoon sun reaches in
      z.box(0, -0.18, -4, 30, 0.2, 14, "warmwood");
      windowWall(z, -15, 15, -11, [-11, -4, 4, 11], 1);
      z.wall(-15, -11, -15, 3, 3.2, "cream");
      z.wall(15, -11, 15, 3, 3.2, "cream");
      windowWall(z, -15, -2.2, 3, [-11.5, -6], -1);
      windowWall(z, 0.2, 15, 3, [5, 11], -1);
      for (let x = -15; x <= 15; x += 3.75) z.box(x, 3.2, -4, 0.16, 0.2, 14, "warmwood");
      for (const zz of [-11, 3]) z.box(0, 3.2, zz, 30.4, 0.3, 0.4, "warmwood");
      // interior walls: bedrooms north, living spaces south
      const wallX = (a: number, b: number) => z.wall(a, -5, b, -5, 3.2, "cream", 0.16);
      wallX(-15, -12.6); wallX(-10.6, -5.2); wallX(-3.2, 2.8); wallX(4.8, 9.6); wallX(11.6, 15);
      for (const x of [-8, 0, 8]) z.wall(x, -11, x, -5, 3.2, x === 0 ? "sage" : "cream", 0.16);
      z.wall(-5, -5, -5, -1.4, 3.2, "cream", 0.16);
      // ---- protagonist's bedroom
      softBed(z, -12, -9.7, "fabric");
      z.box(-9.2, 0, -10.4, 0.6, 0.55, 0.5, "warmwood", true);
      z.lamp(-9.2, 1, -10.4, 0xffd2a0, 2, 4, false, false);
      z.cylinder(-9.2, 0.55, -10.4, 0.12, 0.28, "lit");
      shelf(z, -14.6 + 0.9, -5.3, 1.6);
      // ---- Linh's room: her colours, her drawings, her desk
      softBed(z, -6, -9.7, "sage");
      ["BIỂN", "VƯỜN CỦA EM", "CHỊ", "RÁI CÁ"].forEach((t, i) => z.sign(t, -3.6 + (i % 2) * 1.3, 1.45 + (i > 1 ? 0.65 : 0), -10.86, 0, 1.05, 0.55, ["#bfe0ee", "#d4e8b8", "#f6d0c0", "#e8d8b0"][i]));
      z.box(-1, 0.72, -7, 0.8, 0.05, 1.5, "warmwood");
      for (const dz of [-0.65, 0.65]) z.box(-1, 0, -7 + dz, 0.7, 0.72, 0.05, "warmwood");
      z.collide(-1.4, -0.6, -7.75, -6.25, 0.78);
      for (let i = 0; i < 9; i++) z.add(new THREE.CylinderGeometry(0.008, 0.008, 0.17, 6).rotateZ(Math.PI / 2), ["red", "sage", "brass", "fabric"][i % 4], -1.1 + rnd() * 0.2, 0.78, -7.5 + i * 0.08, rnd());
      z.box(-0.95, 0.77, -6.7, 0.32, 0.006, 0.42, "china");
      z.prop("dining_chair_02", -1.8, -7, Math.PI / 2);
      z.box(-6.9, 0.58, -8.9, 0.22, 0.04, 0.06, "linen");
      z.act("m_sleep", -4.2, 1.3, -5, 1.8);
      // ---- study
      z.prop("metal_office_desk", 4, -10, 0, { solid: true });
      z.box(3.8, 0.8, -10, 0.42, 0.012, 0.3, "china");
      z.act("m_study", 4, 0.95, -9.7);
      z.prop("Camera_01", 4.6, -10, 0.6, { y: 0.8 });
      shelf(z, 1.3, -5.3, 1.8);
      z.prop("drawer_cabinet", 7.4, -10.5, 0, { solid: true });
      // ---- garage wing with the covered car and unpacked boxes
      z.prop("covered_car", 12.4, -8, Math.PI / 2, { solid: true });
      z.prop("vintage_suitcase", 9, -10.4, 0.4);
      for (let i = 0; i < 6; i++) z.prop("cardboard_box_01", 9 + (i % 3) * 0.55, -6 - Math.floor(i / 3) * 0.55, rnd(), { y: 0 });
      z.act("m_boxes", 9.6, 0.7, -6.2, 2);
      // ---- living room
      z.box(-10, 0, -1, 4.6, 0.015, 3.6, "wine");
      z.prop("sofa_03", -10, 0.6, Math.PI, { solid: true });
      z.prop("modern_arm_chair_01", -13.2, -1.2, Math.PI / 2, { solid: true });
      z.prop("modern_coffee_table_01", -10, -1, 0, { solid: true });
      mug(z, -9.6, 0.45, -1);
      z.box(-10.4, 0.45, -1, 0.24, 0.05, 0.32, "fabric");
      z.act("m_book", -10.4, 0.65, -1, 2);
      z.box(-10, 0, -4.4, 2.2, 0.55, 0.55, "warmwood", true);
      z.prop("television_02", -10, -4.4, 0, { y: 0.55 });
      z.act("m_tv", -10, 0.95, -4, 2);
      shelf(z, -14.4 + 0.5, 2.6, 1.4);
      frame(z, -14.86, 1.8, -1, Math.PI / 2, "HAI CHỊ EM\nmùa hè đầu tiên", "#e9dfc6");
      // ---- memorial corner: photo, flower, candle and nothing grand
      z.box(-5.45, 0, -3, 0.55, 0.85, 1.1, "warmwood", true);
      frame(z, -5.3, 1.2, -3, -Math.PI / 2, "AN\n& LINH", "#d8cbb0");
      z.act("m_photo", -5.6, 1.2, -3, 1.6);
      z.cylinder(-5.55, 0.85, -2.62, 0.05, 0.12, "china");
      z.cylinder(-5.55, 0.95, -2.62, 0.006, 0.18, "leaf", false, 6);
      z.add(new THREE.IcosahedronGeometry(0.05, 1), "flower", -5.55, 1.16, -2.62);
      z.cylinder(-5.55, 0.85, -3.4, 0.035, 0.09, "china");
      z.add(new THREE.ConeGeometry(0.012, 0.04, 8), "lit", -5.55, 0.96, -3.4);
      z.act("m_memorial", -5.9, 0.9, -2.3, 1.7);
      // ---- dining and kitchen
      z.prop("dining_table", 4.6, -1, 0, { solid: true });
      z.prop("dining_chair_02", 3.6, -1, Math.PI / 2);
      z.prop("dining_chair_02", 5.6, -1, -Math.PI / 2);
      z.cylinder(4.6, 0.76, -1, 0.06, 0.18, "china");
      for (let i = 0; i < 7; i++) z.add(new THREE.IcosahedronGeometry(0.035, 1), i % 2 ? "flower" : "leaf", 4.6 + (rnd() - 0.5) * 0.16, 0.98 + rnd() * 0.1, -1 + (rnd() - 0.5) * 0.16);
      z.add(new THREE.CylinderGeometry(0.14, 0.12, 0.02, 24), "china", 4.2, 0.77, -1);
      z.add(new THREE.CylinderGeometry(0.14, 0.12, 0.02, 24), "china", 5, 0.77, -1);
      mug(z, 4.2, 0.76, -0.75);
      mug(z, 5, 0.76, -1.25, "sage");
      z.act("m_eat", 4.6, 0.9, -0.2, 2);
      z.box(11.6, 0, -4.5, 6.2, 0.9, 0.75, "sage", true);
      z.box(11.6, 0.9, -4.5, 6.3, 0.05, 0.8, "white");
      for (let x = 9; x < 14.6; x += 0.75) { z.box(x, 0.08, -4.11, 0.7, 0.74, 0.02, "sage"); z.box(x + 0.22, 0.66, -4.09, 0.03, 0.14, 0.03, "brass"); }
      z.box(10.4, 0.95, -4.5, 0.75, 0.015, 0.55, "rubber");
      z.add(new THREE.CylinderGeometry(0.17, 0.15, 0.05, 28, 1, true), "steel", 10.25, 0.99, -4.45);
      z.add(new THREE.SphereGeometry(0.045, 12, 8).scale(1.6, 0.3, 1.6), "china", 10.22, 0.985, -4.45);
      z.add(new THREE.SphereGeometry(0.025, 10, 8).scale(1, 0.6, 1), "egg", 10.22, 0.998, -4.45);
      z.box(10.6, 0.97, -4.45, 0.3, 0.025, 0.04, "rubber");
      z.act("m_breakfast", 10.4, 1.05, -4.1, 2);
      z.box(13.6, 0.95, -4.55, 0.3, 0.36, 0.24, "steel");
      z.cylinder(12.6, 0.95, -4.6, 0.09, 0.22, "china");
      for (let y = 1.7; y < 2.4; y += 0.36) { z.box(12.5, y, -4.8, 3.6, 0.04, 0.3, "warmwood"); for (let k = 0; k < 9; k++) mug(z, 11 + k * 0.38, y + 0.04, -4.8, k % 3 ? "china" : "sage"); }
      z.box(14.5, 0, 1.8, 0.9, 1.9, 0.8, "china", true);
      z.lamp(4.6, 2.5, -1, 0xffd8a8, 4, 6, false, false);
      z.add(new THREE.ConeGeometry(0.32, 0.26, 24, 1, true), "brass", 4.6, 2.55, -1);
      z.cylinder(4.6, 2.68, -1, 0.01, 0.6, "rubber");
      for (const [x, zz] of [[-14.3, -4.4], [-2.8, 2.4], [1.6, 2.4], [14.3, -1]]) { z.prop("potted_plant_01", x, zz, rnd() * 6); z.collide(x - 0.25, x + 0.25, zz - 0.25, zz + 0.25); }
      // ---- balcony / terrace over the valley
      z.box(8, -0.16, 5.6, 12, 0.22, 5, "planks");
      for (let x = 2; x <= 14; x += 0.5) if (x < 6.5 || x > 8.5) z.box(x, 0.06, 8, 0.06, 0.95, 0.06, "white");
      z.box(4.25, 1.01, 8, 4.6, 0.07, 0.12, "warmwood"); z.box(11.25, 1.01, 8, 5.6, 0.07, 0.12, "warmwood");
      z.collide(2, 6.5, 7.9, 8.1, 1.1); z.collide(8.5, 14, 7.9, 8.1, 1.1);
      z.prop("painted_wooden_bench", 11, 6.9, Math.PI, { solid: true });
      z.act("m_final", 11, 0.9, 6.3, 2);
      // ---- garden: path, beds of flowers, fruit trees
      z.box(-1, -0.19, 9, 2, 0.2, 12, "paint");
      z.box(-6, -0.19, 14, 12, 0.2, 1.6, "paint");
      const beds: [number, number][] = [[-7, 10], [-11, 10], [-7, 18], [-11, 18], [4, 14]];
      for (const [bx, bz] of beds) {
        z.box(bx, 0, bz, 2.8, 0.22, 1.4, "planks", true);
        z.scatter(new THREE.ConeGeometry(0.05, 0.3, 5), "leaf", Array.from({ length: 60 }, () => [bx - 1.3 + rnd() * 2.6, 0.33, bz - 0.6 + rnd() * 1.2, rnd() * 6, 0.6 + rnd() * 0.7, (rnd() - 0.5) * 0.5]));
        z.scatter(new THREE.IcosahedronGeometry(0.045, 1), "flower", Array.from({ length: 22 }, () => [bx - 1.3 + rnd() * 2.6, 0.42 + rnd() * 0.12, bz - 0.6 + rnd() * 1.2, 0, 0.6 + rnd()]));
      }
      z.cylinder(-5.2, 0.05, 11.2, 0.13, 0.26, "steel");
      z.pipe([-5.1, 0.2, 11.2], [-4.8, 0.36, 11.2], 0.02, "steel");
      z.act("m_plants", -6, 0.6, 11, 2.4);
      z.scatter(new THREE.ConeGeometry(0.008, 0.12, 3), "leaf", Array.from({ length: 5200 }, () => [-18 + rnd() * 36, 0.05, 8.6 + rnd() * 13, rnd() * 6, 0.6 + rnd(), (rnd() - 0.5) * 0.5]));
      for (const [x, zz] of [[-16, 8], [-17, 18], [12, 17], [17, 11], [-2, 20], [18, -10], [-18, -6]]) {
        z.cylinder(x, 0, zz, 0.18, 1.9, "planks", true, 9);
        // thousands of small leaves gathered round a crown instead of solid blobs
        const leaf = new THREE.CircleGeometry(0.11, 5).scale(1, 0.55, 1);
        z.scatter(leaf, "foliage", Array.from({ length: 1100 }, () => {
          const a = rnd() * Math.PI * 2, b = Math.acos(2 * rnd() - 1), r = 0.55 + Math.pow(rnd(), 0.4) * 0.95;
          return [x + Math.sin(b) * Math.cos(a) * r, 2.8 + Math.cos(b) * r * 0.75, zz + Math.sin(b) * Math.sin(a) * r, rnd() * 6, 0.7 + rnd() * 0.7, (rnd() - 0.5) * 2.4];
        }));
      }
      for (let x = -19; x <= 19; x += 0.45) z.box(x, 0, 21.8, 0.1, 0.85, 0.05, "white");
      z.box(0, 0.62, 21.83, 38, 0.08, 0.04, "white");
      z.scatter(new THREE.SphereGeometry(16, 20, 10), "grass", Array.from({ length: 9 }, (_, i) => [-72 + i * 18, -9 - (i % 3) * 2, 54 + (i % 2) * 14, 0, 1]));
      z.spawns = { start: [1.4, -1, Math.PI / 2], from_final: [11, 5, Math.PI] };
    },
  },

  room: {
    models: ["sofa_03", "metal_office_desk", "cardboard_box_01", "Camera_01", "drawer_cabinet", "vintage_suitcase"],
    next: [],
    build(z) {
      seed = 1401;
      z.look = { sky: 0x070a10, fog: 0x0a0d13, density: 0.02, hemiSky: 0x7488ac, hemiGround: 0x201810, hemi: 0.9, sun: 0, sunColor: 0xffffff, exposure: 1.1, outdoor: false };
      z.bounds = [-4, 4, -3.5, 3.5];
      z.room(-4, 4, -3.5, 3.5, 2.9, { floor: "wood", wall: "paint", skirt: "planks" });
      z.box(-1.2, 0.85, -3.37, 2.2, 1.4, 0.03, "window");
      for (const dx of [-1.1, 0, 1.1]) z.box(-1.2 + dx, 0.85, -3.33, 0.06, 1.4, 0.05, "white");
      for (let i = 0; i < 18; i++) z.box(-2 + rnd() * 1.6, 1 + rnd() * 0.5, -3.35, 0.03, 0.04, 0.005, "lit");
      z.act("n_window", -1.2, 1.4, -3);
      z.prop("metal_office_desk", 2.4, -2.7, 0, { solid: true });
      z.prop("Camera_01", 2.2, -2.7, 0.3, { y: 0.8 });
      z.act("n_camera", 2.2, 0.95, -2.4);
      z.box(2.9, 0.8, -2.6, 0.08, 0.012, 0.16, "screen");
      z.act("n_phone", 3.1, 0.9, -2.2, 1.4);
      z.prop("sofa_03", -2.6, 1.6, Math.PI / 2, { solid: true });
      for (let i = 0; i < 6; i++) z.prop("cardboard_box_01", 2.6 + (i % 3) * 0.45, 2.3 + Math.floor(i / 3) * 0.5, rnd());
      z.prop("vintage_suitcase", 1.2, 2.8, 0.2);
      for (let i = 0; i < 12; i++) z.sign("ST. AUBREY\nẢNH " + (i + 1), 3.86, 1.2 + (i % 3) * 0.45, -0.8 + Math.floor(i / 3) * 0.55, -Math.PI / 2, 0.42, 0.34);
      z.lamp(2.2, 1.7, -2.4, 0xffc98a, 4, 6, false, false);
      z.lamp(0, 2.65, 0.5, 0x9fb4e0, 2.5, 7, true);
      z.spawns = { start: [0, 1.5, 0] };
    },
  },
};

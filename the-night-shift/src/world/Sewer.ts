import * as THREE from "three";
import type { World } from "./World";
import * as P from "./Props";
import { canvasTex } from "./Materials";

/** walkable rectangles [x0,x1,z0,z1] — walls are generated around their union */
export const SEWER_RECTS = [
  [198, 202, -22, 6],
  [202, 213, -18, -15],
  [176, 198, -22, -18],
  [183, 187, -42, -22],
  [187, 212, -42, -38],
];

export function buildSewer(w: World) {
  const b = w.zones.sewer.builder, group = w.zones.sewer.group, host = w.host;
  const inside = (x: number, z: number) => SEWER_RECTS.some(([a, c, d, e]) => x > a && x < c && z > d && z < e);
  for (const [x0, x1, z0, z1] of SEWER_RECTS) {
    b.floor("concreteDark", x0, x1, z0, z1, -0.02);
    b.ceil(x0, x1, z0, z1, 2.9, "concrete");
  }
  const wall = (x: number, z: number, sx: number, sz: number) => {
    b.box("concrete", x, 1.45, z, sx, 2.9, sz);
    b.collide(x, z, sx, sz, 0, 2.9);
    b.box("concreteDark", x, 0.25, z, sx + (sx < sz ? 0.1 : 0), 0.5, sz + (sz < sx ? 0.1 : 0));
  };
  for (let x = 175; x < 214; x++)
    for (let z = -43; z < 7; z++) {
      if (!inside(x + 0.5, z + 0.5)) continue;
      if (!inside(x - 0.5, z + 0.5)) wall(x - 0.1, z + 0.5, 0.2, 1);
      if (!inside(x + 1.5, z + 0.5)) wall(x + 1.1, z + 0.5, 0.2, 1);
      if (!inside(x + 0.5, z - 0.5)) wall(x + 0.5, z - 0.1, 1, 0.2);
      if (!inside(x + 0.5, z + 1.5)) wall(x + 0.5, z + 1.1, 1, 0.2);
    }
  // arches and pipes
  for (let z = 3; z > -21; z -= 4) { b.torus("concreteDark", 200, 0.9, z, 2.05, 0.18, 0, 0, Math.PI); }
  for (let z = -25; z > -38; z -= 4) b.torus("concreteDark", 185, 0.9, z, 2.05, 0.18, 0, 0, Math.PI);
  P.pipeRun(b, "z", -21.5, 5.5, 201.6, 2.2, 0.24);
  P.pipeRun(b, "z", -21.5, 5.5, 198.35, 2.45, 0.1);
  P.pipeRun(b, "x", 176.5, 198, -18.4, 2.2, 0.24);
  P.pipeRun(b, "z", -41.5, -22, 183.4, 2.2, 0.28);
  P.pipeRun(b, "x", 187, 211.5, -41.6, 2.35, 0.2);
  P.pipeRun(b, "x", 187, 211.5, -38.35, 0.9, 0.12, "metal");
  for (let i = 0; i < 160; i++) {
    const r = SEWER_RECTS[i % 5];
    const x = r[0] + 0.3 + ((i * 0.618) % 1) * (r[1] - r[0] - 0.6), z = r[2] + 0.3 + ((i * 0.377) % 1) * (r[3] - r[2] - 0.6);
    b.box((["wood", "rust", "paper", "black", "plastic"] as const)[i % 5], x, 0.07, z, 0.06 + (i % 4) * 0.05, 0.03, 0.05 + (i % 3) * 0.09, i, (i % 7) * 0.1);
  }
  for (const [x, z] of [[212.3, -16.5], [177, -19]]) P.barrel(b, x, z);
  P.crates(b, 176.4, -21.6, 3);
  b.sign(["OUTFLOW C"], 201.88, 1.7, -4, 0.9, 0.22, -Math.PI / 2, "#8a7420", "#14110a");
  b.decal("hand", 198.12, 1.3, -12, 0.36, 0.44, Math.PI / 2, -0.7);
  b.decal("scratch", 185, 1.4, -41.88, 1.4, 1.5, 0, 0.5);

  // water
  const ripple = canvasTex(256, 256, (g) => {
    g.fillStyle = "#8080ff";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 260; i++) {
      const x = Math.random() * 256, y = Math.random() * 256, r = 4 + Math.random() * 14;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, Math.random() < 0.5 ? "rgba(170,128,255,.5)" : "rgba(90,128,255,.5)");
      gr.addColorStop(1, "rgba(128,128,255,0)");
      g.fillStyle = gr;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }, false);
  ripple.wrapS = ripple.wrapT = THREE.RepeatWrapping;
  const wm = new THREE.MeshStandardMaterial({ color: 0x0d1c16, roughness: 0.04, metalness: 0.85, transparent: true, opacity: 0.78, normalMap: ripple, normalScale: new THREE.Vector2(0.35, 0.35), depthWrite: false });
  for (const [x0, x1, z0, z1] of SEWER_RECTS) {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * (x1 - x0)) / 3, (uv.getY(i) * (z1 - z0)) / 3);
    const m = new THREE.Mesh(g, wm);
    m.rotation.x = -Math.PI / 2;
    m.position.set((x0 + x1) / 2, 0.09, (z0 + z1) / 2);
    m.receiveShadow = true;
    group.add(m);
  }
  w.updaters.push((dt) => { ripple.offset.y += dt * 0.12; ripple.offset.x += dt * 0.025; });

  // steam puffs
  const puff = canvasTex(64, 64, (g) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, "rgba(200,210,205,.5)");
    gr.addColorStop(1, "rgba(200,210,205,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
  });
  for (const [x, z] of [[201.4, -9], [190, -18.7], [183.8, -31]])
    for (let i = 0; i < 5; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, opacity: 0.12, depthWrite: false }));
      group.add(s);
      w.updaters.push((_dt, t) => {
        const k = (t * 0.35 + i / 5) % 1;
        s.position.set(x - k * 0.5, 2.1 - k * 0.3 + k * k, z + Math.sin(i * 3) * 0.2);
        s.scale.setScalar(0.3 + k * 1.3);
        s.material.opacity = 0.16 * (1 - k);
      });
    }

  w.lamp("sewer", 200, 2.6, 3, { power: 4, color: 0xffb060, fixture: "bulb", flicker: 0.5 });
  w.lamp("sewer", 200, 2.6, -18, { power: 2.5, red: true, color: 0xff3020, fixture: "bulb", flicker: 0.3 });
  w.lamp("sewer", 185, 2.6, -28, { power: 2, color: 0x80b0a0, fixture: "bulb", flicker: 1 });
  w.lamp("sewer", 210, 2.6, -40, { power: 5, color: 0x8fb4e8, fixture: "none" });
  w.item("sewer", "battery_f", 212.2, 0.09, -16.5);
  w.locker("sewer", "lk_sewer", 196, -41.45, 0);

  // ladder to the surface
  const lx = 211.6, lz = -40;
  for (const dz of [-0.28, 0.28]) b.cyl("rust", lx, 1.9, lz + dz, 0.028, 3.8, 8);
  for (let i = 0; i < 12; i++) b.cyl("rust", lx, 0.3 + i * 0.3, lz, 0.018, 0.56, 8, Math.PI / 2);
  b.box("black", 211.4, 2.89, lz, 1, 0.03, 1);
  const moon = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), new THREE.MeshBasicMaterial({ color: 0x5f7fa8 }));
  moon.rotation.x = Math.PI / 2;
  moon.position.set(211.4, 2.86, lz);
  group.add(moon);
  w.use("sewer", {
    id: "ladder", at: [211.5, 1.3, lz], size: [0.5, 1.8, 0.7], anim: "climb", name: "IRON LADDER", prompt: "Press E to climb",
    use: () => host.climb(),
  });
}

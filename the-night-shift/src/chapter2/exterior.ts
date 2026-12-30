import * as THREE from "three";
import { mats, canvasTex } from "../world/Materials";
import { m, type Level } from "./kit";

const rnd = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

/** A detailed residential tower: floor slabs, mullioned windows (some lit), glass balconies and a roof crown. */
export function facadeTower(l: Level, x: number, z: number, w: number, d: number, floors: number, main: boolean, baseY = 0) {
  const r = rnd(Math.abs(Math.round(x * 31 + z * 17)) + 7);
  const FH = 3.2, H = floors * FH;
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const lists = new Map<THREE.Material, THREE.Matrix4[]>();
  const put = (mat: THREE.Material, px: number, py: number, pz: number, sx: number, sy: number, sz: number) => {
    let a = lists.get(mat);
    if (!a) lists.set(mat, (a = []));
    a.push(new THREE.Matrix4().compose(new THREE.Vector3(px, py + baseY, pz), new THREE.Quaternion(), new THREE.Vector3(sx, sy, sz)));
  };
  const lit = [0xffc77a, 0xffe2b0, 0x9fc4ff].map((c) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(0.85) }));
  const all = mats as unknown as Record<string, THREE.MeshStandardMaterial>;
  put(all.facade, x, H / 2, z, w - 0.6, H, d - 0.6);
  for (let f = 1; f <= floors; f++) {
    const y = f * FH;
    put(all.facade, x, y, z, w + 0.1, 0.24, d + 0.1);
  }
  // four faces
  for (const [nx, nz, span, off] of [[0, 1, w, d / 2], [0, -1, w, d / 2], [1, 0, d, w / 2], [-1, 0, d, w / 2]]) {
    const bays = Math.max(3, Math.round(span / 3.4)), bw = span / bays;
    const along = (a: number, out: number): [number, number] => [x + nx * (off + out) + nz * a, z + nz * (off + out) + nx * a];
    for (let i = 0; i <= bays; i++) {
      const [px, pz] = along(-span / 2 + i * bw, -0.1);
      put(all.facade, px, H / 2, pz, nx ? 0.3 : 0.34, H, nx ? 0.34 : 0.3);
    }
    for (let f = 0; f < floors; f++) {
      if (main && nz === 1 && f < 2) continue;
      for (let i = 0; i < bays; i++) {
        const a = -span / 2 + (i + 0.5) * bw, y = f * FH;
        const [wx, wz] = along(a, -0.24);
        const glow = r() < (main ? 0.3 : 0.24);
        const ww = bw - 0.5;
        put(glow ? lit[(r() * 3) | 0] : all.darkGlass, wx, y + 1.45, wz, nx ? 0.04 : ww, 2.4, nx ? ww : 0.04);
        const [mx, mz] = along(a + (r() - 0.5) * ww * 0.5, -0.2);
        put(all.metalDark, mx, y + 1.45, mz, 0.06, 2.4, 0.06);
        if (glow && r() < 0.5) {
          const [cx, cz] = along(a - ww * 0.3, -0.215);
          put(all.curtain, cx, y + 1.45, cz, nx ? 0.02 : ww * 0.3, 2.4, nx ? ww * 0.3 : 0.02);
        }
        if ((i + (f % 4 === 0 ? 1 : 0)) % 2 === 0 && f > 0) {
          const [bx, bz] = along(a, 0.55);
          put(all.facade, bx, y + 0.12, bz, nx ? 1.25 : bw * 0.92, 0.16, nx ? bw * 0.92 : 1.25);
          const [gx, gz] = along(a, 1.15);
          put(all.glass, gx, y + 0.72, gz, nx ? 0.03 : bw * 0.92, 1, nx ? bw * 0.92 : 0.03);
          put(all.chrome, gx, y + 1.25, gz, nx ? 0.07 : bw * 0.94, 0.05, nx ? bw * 0.94 : 0.07);
          if (r() < 0.35) {
            const [px, pz] = along(a + (r() - 0.5) * bw * 0.6, 0.8);
            put(r() < 0.6 ? all.foliage : all.sheet, px, y + 0.5, pz, 0.35, 0.6, 0.35);
          }
        }
      }
    }
  }
  put(all.facade, x, H + 0.5, z, w + 0.6, 1, d + 0.6);
  put(all.metalDark, x, H + 2.2, z, w * 0.5, 2.4, d * 0.5);
  put(lit[1], x, H + 1.05, z, w + 0.66, 0.1, d + 0.66);
  for (const [mat, list] of lists) {
    const mesh = new THREE.InstancedMesh(unit, mat, list.length);
    list.forEach((mm, i) => mesh.setMatrixAt(i, mm));
    mesh.computeBoundingSphere();
    mesh.receiveShadow = !(mat as THREE.MeshBasicMaterial).transparent;
    l.group.add(mesh);
  }
}

/** Ring of distant city blocks with lit windows; unaffected by fog so it always reads. */
export function skyline(l: Level, baseY: number, radius: number, count: number, sky: number, height = 55) {
  const r = rnd(count + radius);
  const tex = canvasTex(64, 256, (g) => {
    g.fillStyle = "#0b101c";
    g.fillRect(0, 0, 64, 256);
    for (let y = 4; y < 252; y += 6)
      for (let x = 3; x < 60; x += 7) {
        const k = r();
        if (k < 0.7) continue;
        g.fillStyle = k < 0.9 ? "#ffca80" : k < 0.96 ? "#a8c8ff" : "#fff2d0";
        g.fillRect(x, y, 4, 3);
      }
  });
  const mat = new THREE.MeshBasicMaterial({ map: tex, fog: false });
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, count);
  const q = new THREE.Quaternion(), mm = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2, d = radius + r() * radius * 0.9, h = 10 + r() * r() * height;
    mesh.setMatrixAt(i, mm.compose(new THREE.Vector3(Math.cos(a) * d, baseY + h / 2, Math.sin(a) * d), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 3), new THREE.Vector3(5 + r() * 9, h, 5 + r() * 9)));
  }
  mesh.computeBoundingSphere();
  l.group.add(mesh);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(radius * 2.3, 24, 12), new THREE.MeshBasicMaterial({ color: sky, side: THREE.BackSide, fog: false, depthWrite: false }));
  dome.renderOrder = -1;
  l.group.add(dome);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(radius * 2.2, 32), new THREE.MeshBasicMaterial({ color: 0x07090f, fog: false }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = baseY - 0.3;
  l.group.add(ground);
}

/** Headlights and tail lights moving along a road. */
export function traffic(l: Level, y: number, z: number) {
  const cars: THREE.Mesh[] = [];
  const geo = new THREE.BoxGeometry(0.5, 0.1, 0.12);
  for (let i = 0; i < 16; i++) {
    const c = new THREE.Mesh(geo, mats[m(i % 2 ? "redGlow" : "lamp")]);
    c.position.set((Math.random() - 0.5) * 140, y + 0.4, z + (i % 2) * 2);
    cars.push(c);
    l.group.add(c);
  }
  l.anim.push((_, dt) => {
    cars.forEach((c, i) => {
      c.position.x += (i % 2 ? -1 : 1) * dt * (7 + (i % 5));
      if (Math.abs(c.position.x) > 70) c.position.x = -Math.sign(c.position.x) * 70;
    });
  });
}

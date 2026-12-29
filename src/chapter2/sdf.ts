import * as THREE from "three";

/** A tapered capsule of the implicit surface, rigidly owned by one bone. */
export interface Blob {
  a: THREE.Vector3;
  b: THREE.Vector3;
  ra: number;
  rb: number;
  bone: number;
  /** carve this shape out of the body instead of adding it */
  cut?: boolean;
  color?: number;
}

export function hash3(x: number, y: number, z: number) {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
}
export function noise3(x: number, y: number, z: number) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const f = (v: number) => v * v * (3 - 2 * v);
  const fx = f(x - ix), fy = f(y - iy), fz = f(z - iz);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  const h = (i: number, j: number, k: number) => hash3(ix + i, iy + j, iz + k);
  return l(l(l(h(0, 0, 0), h(1, 0, 0), fx), l(h(0, 1, 0), h(1, 1, 0), fx), fy), l(l(h(0, 0, 1), h(1, 0, 1), fx), l(h(0, 1, 1), h(1, 1, 1), fx), fy), fz);
}

function dist(bl: Blob, x: number, y: number, z: number) {
  const bx = bl.b.x - bl.a.x, by = bl.b.y - bl.a.y, bz = bl.b.z - bl.a.z;
  const px = x - bl.a.x, py = y - bl.a.y, pz = z - bl.a.z;
  const l2 = bx * bx + by * by + bz * bz;
  const t = l2 ? Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / l2)) : 0;
  return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (bl.ra + (bl.rb - bl.ra) * t);
}

/**
 * Surface-nets mesher over a smooth union of capsules. Vertices get skin weights from the nearest
 * capsules, so limbs bend smoothly instead of looking like separate primitives.
 */
export function blobMesh(blobs: Blob[], cell: number, k: number, colorAt: (p: THREE.Vector3, base: number) => THREE.Color, rough = 0) {
  const box = new THREE.Box3();
  for (const b of blobs) if (!b.cut) for (const [p, r] of [[b.a, b.ra], [b.b, b.rb]] as const) {
    box.expandByPoint(p.clone().addScalar(r));
    box.expandByPoint(p.clone().addScalar(-r));
  }
  box.expandByScalar(cell * 3 + k);
  const size = box.getSize(new THREE.Vector3());
  const nx = Math.ceil(size.x / cell) + 1, ny = Math.ceil(size.y / cell) + 1, nz = Math.ceil(size.z / cell) + 1;
  const field = new Float32Array(nx * ny * nz).fill(1);
  const idx = (i: number, j: number, l: number) => i + nx * (j + ny * l);
  // each capsule only touches the cells around it
  const stamp = (bl: Blob, fn: (old: number, d: number) => number) => {
    const r = Math.max(bl.ra, bl.rb) + k + cell * 3;
    const lo = (ax: "x" | "y" | "z") => Math.max(0, Math.floor((Math.min(bl.a[ax], bl.b[ax]) - r - box.min[ax]) / cell));
    const hi = (ax: "x" | "y" | "z", n: number) => Math.min(n - 1, Math.ceil((Math.max(bl.a[ax], bl.b[ax]) + r - box.min[ax]) / cell));
    for (let l = lo("z"); l <= hi("z", nz); l++)
      for (let j = lo("y"); j <= hi("y", ny); j++)
        for (let i = lo("x"); i <= hi("x", nx); i++) {
          const n = idx(i, j, l);
          field[n] = fn(field[n], dist(bl, box.min.x + i * cell, box.min.y + j * cell, box.min.z + l * cell));
        }
  };
  for (const bl of blobs) if (!bl.cut) {
    const kk = Math.min(k, Math.max(0.006, (bl.ra + bl.rb) * 0.45));
    stamp(bl, (o, d) => { const h = Math.max(kk - Math.abs(o - d), 0) / kk; return Math.min(o, d) - h * h * kk * 0.25; });
  }
  for (const bl of blobs) if (bl.cut) stamp(bl, (o, d) => Math.max(o, -d));
  if (rough)
    for (let l = 0; l < nz; l++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const n = idx(i, j, l);
      if (Math.abs(field[n]) < cell * 3) field[n] += (noise3(i * cell * 17, j * cell * 17, l * cell * 17) - 0.5) * rough;
    }

  const pos: number[] = [], index: number[] = [];
  const vert = new Int32Array(nx * ny * nz).fill(-1);
  const corners = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const v = new Float32Array(8);
  for (let l = 0; l < nz - 1; l++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0;
    for (let c = 0; c < 8; c++) {
      v[c] = field[idx(i + corners[c][0], j + corners[c][1], l + corners[c][2])];
      if (v[c] < 0) mask |= 1 << c;
    }
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, count = 0;
    for (const [a, b] of edges) {
      if (v[a] < 0 === v[b] < 0) continue;
      const t = v[a] / (v[a] - v[b]);
      sx += corners[a][0] + (corners[b][0] - corners[a][0]) * t;
      sy += corners[a][1] + (corners[b][1] - corners[a][1]) * t;
      sz += corners[a][2] + (corners[b][2] - corners[a][2]) * t;
      count++;
    }
    vert[idx(i, j, l)] = pos.length / 3;
    pos.push(box.min.x + (i + sx / count) * cell, box.min.y + (j + sy / count) * cell, box.min.z + (l + sz / count) * cell);
  }
  const step = [1, nx, nx * ny];
  for (let l = 1; l < nz - 1; l++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const n = idx(i, j, l);
    for (let axis = 0; axis < 3; axis++) {
      const m = n + step[axis];
      const inA = field[n] < 0;
      if (inA === field[m] < 0) continue;
      const u = step[(axis + 1) % 3], w = step[(axis + 2) % 3];
      const q = [vert[n - u - w], vert[n - w], vert[n], vert[n - u]];
      if (q.some((x) => x < 0)) continue;
      if (inA) index.push(q[0], q[1], q[2], q[0], q[2], q[3]);
      else index.push(q[0], q[2], q[1], q[0], q[3], q[2]);
    }
  }

  const count = pos.length / 3;
  const skinIndex = new Uint16Array(count * 4), skinWeight = new Float32Array(count * 4), color = new Float32Array(count * 3);
  const solids = blobs.filter((b) => !b.cut);
  const p = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    p.fromArray(pos, i * 3);
    const best = new Map<number, number>();
    let base = 0xffffff, bd = 1e9;
    for (const bl of solids) {
      const d = dist(bl, p.x, p.y, p.z);
      if (d < bd) { bd = d; base = bl.color ?? 0xffffff; }
      if (d > 0.12) continue;
      const wgt = 1 / Math.pow(Math.max(d + 0.03, 0.006), 3);
      best.set(bl.bone, Math.max(best.get(bl.bone) ?? 0, wgt));
    }
    const top = [...best].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = top.reduce((s, t) => s + t[1], 0) || 1;
    top.forEach(([bone, w], n) => { skinIndex[i * 4 + n] = bone; skinWeight[i * 4 + n] = w / sum; });
    if (!top.length) skinWeight[i * 4] = 1;
    colorAt(p, base).toArray(color, i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(color, 3));
  geo.setAttribute("skinIndex", new THREE.BufferAttribute(skinIndex, 4));
  geo.setAttribute("skinWeight", new THREE.BufferAttribute(skinWeight, 4));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

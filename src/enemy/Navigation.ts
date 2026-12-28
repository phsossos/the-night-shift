import * as THREE from "three";
import type { Collider } from "../world/Builder";

const CELL = 0.3;
const R = 0.29;

/** Occupancy grid generated from the collision world, so the AI can only go where walls allow. */
export class NavGrid {
  private nx: number;
  private nz: number;
  private free: Uint8Array;
  private doorAt: (string | undefined)[];
  private x0: number;
  /** open door leaves: they only block while the collider is on */
  private leafAt = new Map<number, Collider[]>();
  private z0: number;
  doorState: (id: string) => "locked" | "closed" | "open" = () => "open";

  constructor(cols: Collider[], x0: number, x1: number, z0: number, z1: number) {
    this.x0 = x0;
    this.z0 = z0;
    this.nx = Math.ceil((x1 - x0) / CELL);
    this.nz = Math.ceil((z1 - z0) / CELL);
    this.free = new Uint8Array(this.nx * this.nz).fill(1);
    this.doorAt = new Array(this.nx * this.nz);
    for (const c of cols) {
      // low obstacles are stepped over; open door leaves are ignored
      if (c.maxY < 0.55) continue;
      const leaf = c.door === "leaf";
      const r = leaf ? 0.13 : c.door ? 0.12 : R;
      const i0 = Math.max(0, Math.floor((c.minX - r - x0) / CELL)), i1 = Math.min(this.nx - 1, Math.floor((c.maxX + r - x0) / CELL));
      const j0 = Math.max(0, Math.floor((c.minZ - r - z0) / CELL)), j1 = Math.min(this.nz - 1, Math.floor((c.maxZ + r - z0) / CELL));
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const x = x0 + (i + 0.5) * CELL, z = z0 + (j + 0.5) * CELL;
          const dx = x - Math.max(c.minX, Math.min(c.maxX, x)), dz = z - Math.max(c.minZ, Math.min(c.maxZ, z));
          if (dx * dx + dz * dz >= r * r) continue;
          if (leaf) this.leafAt.set(i + j * this.nx, [...(this.leafAt.get(i + j * this.nx) ?? []), c]);
          else if (c.door) this.doorAt[i + j * this.nx] = c.door;
          else this.free[i + j * this.nx] = 0;
        }
    }
  }

  private walkable(n: number, ignoreDoors = false) {
    if (!this.free[n] || this.leafAt.get(n)?.some((c) => !c.off)) return false;
    const d = this.doorAt[n];
    return !d || ignoreDoors || this.doorState(d) !== "locked";
  }

  cellOf(x: number, z: number) {
    const i = Math.floor((x - this.x0) / CELL), j = Math.floor((z - this.z0) / CELL);
    return i < 0 || j < 0 || i >= this.nx || j >= this.nz ? -1 : i + j * this.nx;
  }
  private center(n: number) {
    return new THREE.Vector3(this.x0 + ((n % this.nx) + 0.5) * CELL, 0, this.z0 + (Math.floor(n / this.nx) + 0.5) * CELL);
  }

  nearest(x: number, z: number) {
    for (let r = 0; r < 10; r++)
      for (let a = -r; a <= r; a++)
        for (let b = -r; b <= r; b++) {
          if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue;
          const n = this.cellOf(x + a * CELL, z + b * CELL);
          if (n >= 0 && this.walkable(n)) return n;
        }
    return -1;
  }

  private clear(a: THREE.Vector3, b: THREE.Vector3) {
    const d = a.distanceTo(b), steps = Math.ceil(d / (CELL * 0.5));
    for (let s = 1; s < steps; s++) {
      const n = this.cellOf(a.x + ((b.x - a.x) * s) / steps, a.z + ((b.z - a.z) * s) / steps);
      if (n < 0 || !this.free[n] || this.doorAt[n] || this.leafAt.get(n)?.some((c) => !c.off)) return false;
    }
    return true;
  }

  /** A* with a binary heap; returns smoothed waypoints or null when unreachable. */
  path(from: THREE.Vector3, to: THREE.Vector3): THREE.Vector3[] | null {
    const start = this.nearest(from.x, from.z), goal = this.nearest(to.x, to.z);
    if (start < 0 || goal < 0) return null;
    const N = this.nx * this.nz;
    const g = new Float32Array(N).fill(Infinity), parent = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
    const gx = goal % this.nx, gz = Math.floor(goal / this.nx);
    const h = (n: number) => Math.hypot((n % this.nx) - gx, Math.floor(n / this.nx) - gz);
    const heap: [number, number][] = [[h(start), start]];
    const push = (f: number, n: number) => {
      let i = heap.push([f, n]) - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (heap[p][0] <= heap[i][0]) break;
        [heap[p], heap[i]] = [heap[i], heap[p]];
        i = p;
      }
    };
    const pop = () => {
      const top = heap[0], last = heap.pop()!;
      if (heap.length) {
        heap[0] = last;
        let i = 0;
        for (;;) {
          let s = i;
          const l = i * 2 + 1, r = l + 1;
          if (l < heap.length && heap[l][0] < heap[s][0]) s = l;
          if (r < heap.length && heap[r][0] < heap[s][0]) s = r;
          if (s === i) break;
          [heap[s], heap[i]] = [heap[i], heap[s]];
          i = s;
        }
      }
      return top[1];
    };
    g[start] = 0;
    while (heap.length) {
      const n = pop();
      if (closed[n]) continue;
      closed[n] = 1;
      if (n === goal) break;
      const i = n % this.nx, j = Math.floor(n / this.nx);
      for (let dj = -1; dj <= 1; dj++)
        for (let di = -1; di <= 1; di++) {
          if (!di && !dj) continue;
          const a = i + di, b = j + dj;
          if (a < 0 || b < 0 || a >= this.nx || b >= this.nz) continue;
          const m = a + b * this.nx;
          if (closed[m] || !this.walkable(m)) continue;
          if (di && dj && (!this.walkable(i + b * this.nx) || !this.walkable(a + j * this.nx))) continue;
          const door = this.doorAt[m];
          const cost = g[n] + (di && dj ? 1.414 : 1) + (door && this.doorState(door) === "closed" ? 2 : 0);
          if (cost < g[m]) {
            g[m] = cost;
            parent[m] = n;
            push(cost + h(m), m);
          }
        }
    }
    if (!closed[goal]) return null;
    const cells: THREE.Vector3[] = [];
    for (let n = goal; n !== -1 && n !== start; n = parent[n]) cells.push(this.center(n));
    cells.reverse();
    const out: THREE.Vector3[] = [];
    let anchor = from.clone();
    for (let i = 0; i < cells.length; i++) {
      if (i + 1 < cells.length && this.clear(anchor, cells[i + 1])) continue;
      out.push(cells[i]);
      anchor = cells[i];
    }
    return out;
  }

  randomNear(p: THREE.Vector3, r: number) {
    for (let i = 0; i < 24; i++) {
      const x = p.x + (Math.random() - 0.5) * r * 2, z = p.z + (Math.random() - 0.5) * r * 2;
      const n = this.cellOf(x, z);
      if (n >= 0 && this.walkable(n)) return new THREE.Vector3(x, 0, z);
    }
    return p.clone();
  }
}

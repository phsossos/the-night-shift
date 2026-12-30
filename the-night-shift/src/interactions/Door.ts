import * as THREE from "three";
import type { ZoneId } from "../game/GameState";
import type { Collider } from "../world/Builder";
import { mats } from "../world/Materials";
import type { Host, Interactable } from "./Interactable";

export interface DoorOpts {
  id: string;
  zone: ZoneId;
  x: number;
  z: number;
  /** axis the closed leaf lies along */
  axis: "x" | "z";
  w?: number;
  h?: number;
  swing?: 1 | -1;
  style?: "wood" | "steel" | "gate" | "glass" | "flood" | "barricade";
  double?: boolean;
  name?: string;
  locked?: boolean;
  /** returns null if it may be unlocked now, else the reason it is locked */
  lock?: () => string | null;
}

export class Door implements Interactable {
  id: string;
  zone: ZoneId;
  anim = "door" as const;
  pos = new THREE.Vector3();
  box = new THREE.Box3();
  root = new THREE.Group();
  collider: Collider;
  private leaves: { pivot: THREE.Group; base: number; dir: number }[] = [];
  private leafCols: Collider[] = [];
  private angle = 0;
  opts: DoorOpts;
  private host: Host;

  constructor(host: Host, opts: DoorOpts, colliders: Collider[]) {
    this.host = host;
    this.opts = opts;
    this.id = opts.id;
    this.zone = opts.zone;
    const { x, z, axis, w = 1.3, h = 2.28, swing = 1, style = "wood", double } = opts;
    const n = double ? 2 : 1;
    const lw = w / n;
    for (let i = 0; i < n; i++) {
      const pivot = new THREE.Group();
      const side = i === 0 ? -1 : 1;
      if (axis === "x") pivot.position.set(x + (side * w) / 2, 0, z);
      else pivot.position.set(x, 0, z + (side * w) / 2);
      // leaf is modelled along local +X from the hinge
      const base = (axis === "x" ? 0 : -Math.PI / 2) + (side > 0 ? Math.PI : 0);
      const dir = swing * (side > 0 ? -1 : 1);
      this.buildLeaf(pivot, lw - 0.02, h, style);
      pivot.rotation.y = base;
      this.root.add(pivot);
      this.leaves.push({ pivot, base, dir });
      // AABB of the open leaf so the player cannot walk through it
      const a = base + (dir * Math.PI) / 2;
      const ex = pivot.position.x + Math.cos(a) * lw, ez = pivot.position.z - Math.sin(a) * lw;
      const c: Collider = {
        minX: Math.min(pivot.position.x, ex) - 0.04, maxX: Math.max(pivot.position.x, ex) + 0.04,
        minZ: Math.min(pivot.position.z, ez) - 0.04, maxZ: Math.max(pivot.position.z, ez) + 0.04,
        minY: 0, maxY: h, off: true, door: "leaf", clear: true,
      };
      this.leafCols.push(c);
      colliders.push(c);
    }
    const bw = axis === "x" ? w : 0.14, bd = axis === "x" ? 0.14 : w;
    this.collider = {
      minX: x - bw / 2, maxX: x + bw / 2, minZ: z - bd / 2, maxZ: z + bd / 2, minY: 0, maxY: h,
      door: opts.id, clear: style === "gate" || style === "glass",
    };
    colliders.push(this.collider);
    this.box.set(new THREE.Vector3(this.collider.minX, 0.2, this.collider.minZ), new THREE.Vector3(this.collider.maxX, h, this.collider.maxZ));
    this.box.expandByScalar(0.04);
    this.pos.set(x, 1.05, z);
  }

  private buildLeaf(g: THREE.Group, w: number, h: number, style: string) {
    const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.set(x, y, z);
      mesh.castShadow = mesh.receiveShadow = true;
      g.add(mesh);
      return mesh;
    };
    const B = (m: THREE.Material, x: number, y: number, z: number, bw: number, bh: number, bd: number) => add(new THREE.BoxGeometry(bw, bh, bd), m, x, y, z);
    if (style === "gate") {
      for (let x = 0.08; x < w; x += 0.16) {
        add(new THREE.CylinderGeometry(0.018, 0.018, h, 8), mats.rust, x, h / 2 + 0.05, 0);
        add(new THREE.ConeGeometry(0.04, 0.14, 6), mats.rust, x, h + 0.12, 0);
      }
      for (const y of [0.15, 0.9, h - 0.15]) B(mats.rust, w / 2, y, 0, w, 0.07, 0.06);
    } else if (style === "barricade") {
      for (let i = 0; i < 5; i++) B(mats.wood, w / 2, 0.35 + i * 0.44, (i % 2) * 0.02, w, 0.24, 0.05).rotation.z = (i % 2 ? 1 : -1) * 0.04;
      for (const x of [0.12, w - 0.12]) B(mats.wood, x, h / 2, 0.05, 0.14, h, 0.04);
    } else {
      const m = style === "wood" ? mats.wood : style === "glass" ? mats.metalDark : mats.metal;
      if (style === "glass") {
        for (const y of [0.12, 1.0, h - 0.05]) B(m, w / 2, y, 0, w, y < 0.5 ? 0.22 : 0.09, 0.06);
        for (const x of [0.04, w - 0.04]) B(m, x, h / 2, 0, 0.08, h, 0.06);
        B(mats.glass, w / 2, 1.6, 0, w - 0.1, 1.2, 0.01).castShadow = false;
        // broken shards
        const s = new THREE.Shape();
        s.moveTo(0, 0); s.lineTo(0.35, 0); s.lineTo(0.22, 0.14); s.lineTo(0.16, 0.42); s.lineTo(0.09, 0.2); s.lineTo(0, 0.26);
        add(new THREE.ShapeGeometry(s), mats.glass, 0.08, 0.23, 0.012);
      } else {
        B(m, w / 2, h / 2, 0, w, h, 0.07);
        if (style === "wood") {
          for (const z of [-0.04, 0.04]) {
            B(mats.wood, w / 2, 0.55, z, w - 0.28, 0.75, 0.012);
            B(mats.metalDark, w / 2, 0.14, z, w - 0.06, 0.24, 0.008);
          }
          for (const z of [-0.037, 0.037]) B(mats.black, w / 2, 1.65, z, 0.36, 0.5, 0.006);
        } else {
          for (const z of [-0.042, 0.042]) {
            for (const y of [0.25, 1.15, h - 0.25]) B(mats.metalDark, w / 2, y, z, w - 0.1, 0.08, 0.015);
            B(mats.yellow, w / 2, 0.5, z, w - 0.2, 0.12, 0.008);
            for (let k = 0; k < 7; k++) B(mats.black, 0.18 + (k * (w - 0.36)) / 6, 0.5, z * 1.12, 0.06, 0.13, 0.006).rotation.z = 0.6;
          }
          if (style === "flood") add(new THREE.TorusGeometry(0.22, 0.03, 8, 20), mats.rust, w / 2, 1.2, 0.09);
        }
      }
      for (const z of [-0.075, 0.075]) {
        const bar = add(new THREE.CylinderGeometry(0.018, 0.018, 0.17, 8), mats.chrome, w - 0.16, 1.05, z);
        bar.rotation.z = Math.PI / 2;
        add(new THREE.CylinderGeometry(0.012, 0.012, 0.06, 8), mats.chrome, w - 0.09, 1.05, z * 0.7).rotation.x = Math.PI / 2;
      }
    }
  }

  get state() {
    return this.host.data.doors[this.id] ?? (this.opts.locked ? "locked" : "closed");
  }
  set state(s: "locked" | "closed" | "open") {
    this.host.data.doors[this.id] = s;
  }
  get moving() {
    return Math.abs(this.angle - (this.state === "open" ? 1 : 0)) > 0.02;
  }

  name() {
    return this.opts.name ?? (this.state === "locked" ? "LOCKED DOOR" : "DOOR");
  }
  prompt() {
    if (this.state === "locked") {
      const why = this.opts.lock?.() ?? null;
      return why ?? "Press E to unlock and open";
    }
    return this.state === "open" ? "Press E to close" : "Press E to open";
  }
  active() {
    return !this.moving;
  }

  use() {
    if (this.moving) return;
    if (this.state === "locked") {
      const why = this.opts.lock ? this.opts.lock() : "It will not open.";
      if (why) {
        this.host.audio.denied();
        this.host.toast(why);
        return;
      }
      this.open();
    } else if (this.state === "closed") this.open();
    else this.close(this.host.isRunning());
  }

  open(byEntity = false) {
    if (this.state === "open") return;
    this.state = "open";
    this.host.audio.doorCreak(this.pos);
    if (!byEntity) {
      this.host.noise(this.pos, this.host.isRunning() ? 16 : 7);
      this.host.setFlag("door_" + this.id);
    }
  }

  close(slam: boolean) {
    // never close a door on the player
    const p = this.host.playerPos, c = this.collider;
    if (p.x > c.minX - 0.36 && p.x < c.maxX + 0.36 && p.z > c.minZ - 0.36 && p.z < c.maxZ + 0.36) return this.host.toast("You are standing in the doorway.");
    this.state = "closed";
    this.host.audio.doorCreak(this.pos, slam);
    this.host.noise(this.pos, slam ? 24 : 7);
  }

  /** Snap visuals to the data after a load. */
  sync() {
    this.angle = this.state === "open" ? 1 : 0;
    this.apply();
  }

  private apply() {
    const e = this.angle * this.angle * (3 - 2 * this.angle);
    for (const l of this.leaves) l.pivot.rotation.y = l.base + l.dir * e * (Math.PI / 2);
    this.collider.off = this.angle > 0.55;
    for (const c of this.leafCols) c.off = this.angle < 0.95;
  }

  update(dt: number) {
    const t = this.state === "open" ? 1 : 0;
    if (this.angle === t) return;
    this.angle = t > this.angle ? Math.min(t, this.angle + dt * 1.6) : Math.max(t, this.angle - dt * 2.2);
    this.apply();
  }
}

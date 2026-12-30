/**
 * Lightweight physics for loose clutter (boxes, bags, bins, shoes...). Each prop is an upright
 * cylinder for collisions: it can be shoved, spun, knocked over, and falls off stacks.
 */
import * as THREE from "three";
import type { Collider } from "../world/Builder";
import { resolveCircle } from "../player/PlayerController";

const GRAVITY = 9.8;
const UP = new THREE.Vector3(0, 1, 0);
const q = new THREE.Quaternion();

export class Prop {
  /** rotation centre: the middle of the object */
  readonly pivot = new THREE.Group();
  readonly r: number;
  readonly h: number;
  /** height of the underside */
  y: number;
  vel = new THREE.Vector3();
  private spin = 0;
  private yaw = 0;
  private tilt = 0;
  private tiltV = 0;
  /** horizontal axis the prop tips around */
  private axis = new THREE.Vector3(1, 0, 0);
  private readonly home: THREE.Vector3;

  /** light things bounce away further; tall things fall over */
  readonly mass: number;

  constructor(object: THREE.Object3D, mass = 1) {
    this.mass = mass;
    object.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(object);
    const size = box.getSize(new THREE.Vector3());
    const mid = box.getCenter(new THREE.Vector3());
    this.r = Math.max(0.06, (size.x + size.z) / 4);
    this.h = Math.max(0.05, size.y);
    this.y = box.min.y;
    this.pivot.position.copy(mid);
    object.position.sub(mid);
    this.pivot.add(object);
    this.home = new THREE.Vector3(mid.x, this.y, mid.z);
  }

  get x() { return this.pivot.position.x; }
  get z() { return this.pivot.position.z; }

  /** vertical half extent and footprint radius at the current tilt */
  private get half() {
    return (Math.abs(Math.cos(this.tilt)) * this.h) / 2 + Math.abs(Math.sin(this.tilt)) * this.r;
  }
  get radius() {
    const s = Math.abs(Math.sin(this.tilt));
    return this.r * (1 - s) + Math.max(this.r, this.h / 2) * s;
  }
  get top() { return this.y + this.half * 2; }

  reset() {
    this.vel.set(0, 0, 0);
    this.spin = this.yaw = this.tilt = this.tiltV = 0;
    this.y = this.home.y;
    this.pivot.position.set(this.home.x, this.y + this.h / 2, this.home.z);
    this.pivot.quaternion.identity();
  }

  /** a shove along (nx, nz) from something moving at `speed` m/s */
  kick(nx: number, nz: number, speed: number) {
    const v = (speed * 1.05 + 0.35) / Math.sqrt(this.mass);
    const along = this.vel.x * nx + this.vel.z * nz;
    if (along >= v) return false;
    this.vel.x += nx * (v - along);
    this.vel.z += nz * (v - along);
    this.spin += (Math.random() - 0.5) * v * 4;
    if (speed > 1.5 && Math.abs(this.tilt) < 0.2) {
      this.axis.set(nz, 0, -nx).normalize();
      // tall objects topple, squat ones only hop
      this.tiltV = Math.min(7, speed * (this.h / (this.r * 2)) * 1.6);
      if (this.mass < 1.2) this.vel.y = Math.min(1.6, speed * 0.3);
    }
    return true;
  }

  update(dt: number, cols: Collider[], others: Prop[]) {
    // what is underneath: the floor, or another prop
    let floor = Math.min(this.home.y, 0);
    for (const o of others) {
      if (o === this || o.top > this.y + 0.08) continue;
      if (Math.hypot(o.x - this.x, o.z - this.z) < (o.radius + this.radius) * 0.7) floor = Math.max(floor, o.top);
    }
    const moving = Math.abs(this.vel.x) + Math.abs(this.vel.z) > 0.01;
    const airborne = this.y > floor + 0.002 || this.vel.y > 0;
    const tipping = Math.abs(this.tiltV) > 0.01 || (this.tilt > 0.001 && this.tilt < Math.PI / 2 - 0.001);
    if (!moving && !airborne && !tipping) return;

    if (airborne) {
      this.vel.y -= GRAVITY * dt;
      this.y += this.vel.y * dt;
      if (this.y <= floor) {
        this.y = floor;
        this.vel.y = this.vel.y < -1.2 ? -this.vel.y * 0.25 : 0;
      }
    }
    const p = new THREE.Vector3(this.x + this.vel.x * dt, 0, this.z + this.vel.z * dt);
    const bx = p.x, bz = p.z;
    resolveCircle(p, this.radius, cols, this.y);
    // bounce off whatever stopped it
    if (Math.abs(p.x - bx) > 1e-4) this.vel.x *= -0.35;
    if (Math.abs(p.z - bz) > 1e-4) this.vel.z *= -0.35;
    const drag = Math.exp(-(airborne ? 0.4 : 3.8) * dt);
    this.vel.x *= drag;
    this.vel.z *= drag;
    this.yaw += this.spin * dt;
    this.spin *= drag;

    if (tipping) {
      // past the balance point it falls flat, otherwise it rocks back upright
      const balance = Math.atan2(this.r * 2, this.h);
      this.tiltV += (this.tilt > balance ? 1 : -1) * GRAVITY * 1.4 * dt;
      this.tilt += this.tiltV * dt;
      if (this.tilt <= 0) { this.tilt = 0; this.tiltV = 0; }
      if (this.tilt >= Math.PI / 2) { this.tilt = Math.PI / 2; this.tiltV = 0; }
    }
    this.pivot.position.set(p.x, this.y + this.half, p.z);
    this.pivot.quaternion.setFromAxisAngle(this.axis, this.tilt).multiply(q.setFromAxisAngle(UP, this.yaw));
  }
}

const last = new WeakMap<THREE.Vector3, THREE.Vector3>();

export interface Pusher {
  pos: THREE.Vector3;
  radius: number;
  /** the player is nudged back if a prop is wedged and cannot move */
  solid?: boolean;
}

/** Advance all props of a level. Returns the strongest new impact speed (for sound). */
export function stepProps(props: Prop[], cols: Collider[], pushers: Pusher[], dt: number) {
  let impact = 0;
  for (const w of pushers) {
    const prev = last.get(w.pos);
    let speed = prev ? Math.hypot(w.pos.x - prev.x, w.pos.z - prev.z) / Math.max(dt, 1e-3) : 0;
    if (speed > 9) speed = 0; // teleport, not a step
    for (const p of props) {
      if (p.y > 1.1 || p.top < 0.02) continue;
      const dx = p.x - w.pos.x, dz = p.z - w.pos.z, d = Math.hypot(dx, dz), min = w.radius + p.radius;
      if (d >= min) continue;
      const nx = d > 1e-4 ? dx / d : 1, nz = d > 1e-4 ? dz / d : 0;
      if (p.kick(nx, nz, speed) && speed > 0.6) impact = Math.max(impact, speed);
      const moved = new THREE.Vector3(p.x + nx * (min - d), 0, p.z + nz * (min - d));
      resolveCircle(moved, p.radius, cols, p.y);
      p.pivot.position.x = moved.x;
      p.pivot.position.z = moved.z;
      const left = min - Math.hypot(moved.x - w.pos.x, moved.z - w.pos.z);
      if (w.solid && left > 0.01) {
        w.pos.x -= nx * left;
        w.pos.z -= nz * left;
        resolveCircle(w.pos, w.radius, cols);
      }
    }
    if (prev) prev.copy(w.pos);
    else last.set(w.pos, w.pos.clone());
  }
  // props push each other apart
  for (let i = 0; i < props.length; i++)
    for (let j = i + 1; j < props.length; j++) {
      const a = props[i], b = props[j];
      if (a.y >= b.top - 0.08 || b.y >= a.top - 0.08) continue;
      const va = Math.hypot(a.vel.x, a.vel.z), vb = Math.hypot(b.vel.x, b.vel.z);
      if (va + vb < 0.05) continue;
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), min = (a.radius + b.radius) * 0.95;
      if (d >= min || d < 1e-4) continue;
      const nx = dx / d, nz = dz / d;
      if (va > vb) b.kick(nx, nz, va * 0.6);
      else a.kick(-nx, -nz, vb * 0.6);
    }
  for (const p of props) p.update(dt, cols, props);
  return impact;
}

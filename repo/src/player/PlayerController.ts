import * as THREE from "three";
import type { Collider } from "../world/Builder";

export const RADIUS = 0.3;
/** movement multiplier while hauling a downed teammate */
const DRAG_SPEED_SCALE = 0.55;

/** Push a circle out of every active collider that overlaps its height band. */
export function resolveCircle(p: THREE.Vector3, r: number, cols: Collider[], feet = 0, ignoreLeaf = false) {
  for (let pass = 0; pass < 2; pass++)
    for (const c of cols) {
      if (c.off || c.maxY <= feet + 0.05 || c.minY > 1.5 || (ignoreLeaf && c.door === "leaf")) continue;
      const nx = THREE.MathUtils.clamp(p.x, c.minX, c.maxX), nz = THREE.MathUtils.clamp(p.z, c.minZ, c.maxZ);
      const dx = p.x - nx, dz = p.z - nz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-8) {
        const d = Math.sqrt(d2);
        p.x = nx + (dx / d) * r;
        p.z = nz + (dz / d) * r;
      } else {
        const opts = [p.x - c.minX + r, c.maxX - p.x + r, p.z - c.minZ + r, c.maxZ - p.z + r];
        const i = opts.indexOf(Math.min(...opts));
        if (i === 0) p.x = c.minX - r;
        else if (i === 1) p.x = c.maxX + r;
        else if (i === 2) p.z = c.minZ - r;
        else p.z = c.maxZ + r;
      }
    }
}

export class PlayerController {
  pos = new THREE.Vector3(0, 0, 31);
  yaw = 0;
  pitch = 0;
  vel = new THREE.Vector3();
  eye = 1.66;
  private vy = 0;
  private jumpY = 0;
  crouching = false;
  running = false;
  stamina = 1;
  private exhausted = false;
  stepPhase = 0;
  /** height of a jump above the floor */
  get height() {
    return this.jumpY;
  }
  speed = 0;
  shake = 0;
  keys = new Set<string>();
  /** Normalized mobile joystick input: x = strafe, y = forward/back. */
  touchMove = new THREE.Vector2();
  /** co-op: lying on the floor, able only to look around */
  downed = false;
  /** co-op: hauling a teammate */
  dragging = false;
  /** FPS-style forward auto-run, toggled by the mobile AUTO button. */
  autoRun = false;
  onStep: (run: boolean, crouch: boolean) => void = () => {};

  look(dx: number, dy: number, sens: number) {
    this.yaw -= dx * 0.0022 * sens;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.0022 * sens, -1.4, 1.4);
  }

  lookAt(target: THREE.Vector3, k: number) {
    const dx = target.x - this.pos.x, dz = target.z - this.pos.z;
    const yaw = Math.atan2(-dx, -dz);
    const pitch = THREE.MathUtils.clamp(Math.atan2(target.y - (this.eye + this.jumpY), Math.hypot(dx, dz)), -1.3, 1.2);
    const d = Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw));
    this.yaw += d * k;
    this.pitch += (pitch - this.pitch) * k;
  }

  update(dt: number, cols: Collider[], control: boolean, water: boolean) {
    const k = this.keys;
    if (this.downed) control = false;
    const move = new THREE.Vector3();
    if (control) {
      if (k.has("KeyW") || k.has("ArrowUp")) move.z -= 1;
      if (k.has("KeyS") || k.has("ArrowDown")) move.z += 1;
      if (k.has("KeyA") || k.has("ArrowLeft")) move.x -= 1;
      if (k.has("KeyD") || k.has("ArrowRight")) move.x += 1;
      move.x += this.touchMove.x;
      move.z += this.touchMove.y;
      const movingBackward = k.has("KeyS") || k.has("ArrowDown") || this.touchMove.y > 0.22;
      // Auto-run keeps forward movement active while the player swipes to turn.
      // A deliberate backward input takes priority and lets the player retreat.
      if (this.autoRun && !movingBackward) move.z -= 1;
    }
    let inputLength = move.length();
    const moving = inputLength > 0.08;
    this.crouching = control && (k.has("ControlLeft") || k.has("ControlRight") || k.has("KeyC"));
    this.running = moving && !this.crouching && !this.dragging && !this.exhausted && (this.autoRun || k.has("ShiftLeft") || k.has("ShiftRight"));
    this.stamina = THREE.MathUtils.clamp(this.stamina + dt * (this.running ? -1 / 7.5 : moving ? 0.11 : 0.22), 0, 1);
    if (this.stamina <= 0) this.exhausted = true;
    if (this.stamina > 0.3) this.exhausted = false;
    let max = this.crouching ? 1.15 : this.running ? 4.5 : 2.35;
    if (water) max *= 0.78;
    if (this.dragging) max *= DRAG_SPEED_SCALE;
    if (inputLength > 1) {
      move.multiplyScalar(1 / inputLength);
      inputLength = 1;
    }
    // Preserve analog joystick pressure instead of snapping to full speed.
    if (moving) move.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw).multiplyScalar(max);
    // quick acceleration and braking: weight without ice-skating
    this.vel.lerp(move, 1 - Math.exp(-(moving ? 9 : 14) * dt));

    if (control && !this.dragging && k.has("Space") && this.jumpY === 0 && !this.crouching) this.vy = 3.6;
    this.vy -= 11 * dt;
    this.jumpY = Math.max(0, this.jumpY + this.vy * dt);
    if (this.jumpY === 0) this.vy = 0;

    const before = this.pos.clone();
    const steps = Math.max(1, Math.ceil((this.vel.length() * dt) / 0.1));
    for (let i = 0; i < steps; i++) {
      this.pos.addScaledVector(this.vel, dt / steps);
      resolveCircle(this.pos, RADIUS, cols, this.jumpY);
    }
    this.speed = before.distanceTo(this.pos) / Math.max(dt, 1e-4);
    const prev = Math.floor(this.stepPhase / Math.PI);
    if (this.speed > 0.3 && this.jumpY === 0) {
      this.stepPhase += this.speed * dt * (this.running ? 2.1 : 2.55);
      if (Math.floor(this.stepPhase / Math.PI) !== prev) this.onStep(this.running, this.crouching);
    }
    this.eye += ((this.downed ? 0.42 : this.crouching ? 1.05 : this.dragging ? 1.4 : 1.66) - this.eye) * Math.min(1, dt * 9);
  }

  applyCamera(cam: THREE.PerspectiveCamera, t: number, reduce: boolean) {
    const fx = reduce ? 0.25 : 1;
    const bob = Math.min(1, this.speed / 2.4) * fx * (this.running ? 1.7 : 1);
    cam.position.set(this.pos.x, this.eye + this.jumpY + Math.abs(Math.sin(this.stepPhase)) * 0.032 * bob + Math.sin(t * 1.6) * 0.004 * fx, this.pos.z);
    const side = Math.cos(this.stepPhase) * 0.016 * bob;
    cam.position.x += Math.cos(this.yaw) * side;
    cam.position.z -= Math.sin(this.yaw) * side;
    const s = this.shake * fx;
    cam.rotation.set(this.pitch + (Math.random() - 0.5) * s * 0.05, this.yaw + (Math.random() - 0.5) * s * 0.05, Math.cos(this.stepPhase) * 0.004 * bob + (Math.random() - 0.5) * s * 0.03 + (this.downed ? 0.32 : 0), "YXZ");
  }
}

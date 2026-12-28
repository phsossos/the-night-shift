import * as THREE from "three";
import type { Collider } from "../world/Builder";

/** Segment vs collision boxes. Walls, closed doors and tall furniture block sight; glass does not. */
export function lineOfSight(a: THREE.Vector3, b: THREE.Vector3, cols: Collider[]) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
  for (const c of cols) {
    if (c.off || c.clear) continue;
    let t0 = 0.001, t1 = 0.999;
    const slab = (o: number, d: number, mn: number, mx: number) => {
      if (Math.abs(d) < 1e-6) return o >= mn && o <= mx;
      let u = (mn - o) / d, v = (mx - o) / d;
      if (u > v) [u, v] = [v, u];
      t0 = Math.max(t0, u);
      t1 = Math.min(t1, v);
      return t0 <= t1;
    };
    if (slab(a.x, dx, c.minX, c.maxX) && slab(a.z, dz, c.minZ, c.maxZ) && slab(a.y, dy, c.minY, c.maxY)) return false;
  }
  return true;
}

export interface Senses {
  /** Multiplayer session id; "local" is used by single-player mode. */
  playerId: string;
  playerPos: THREE.Vector3;
  eyeHeight: number;
  crouching: boolean;
  running: boolean;
  flashlight: boolean;
  /** forward vector of the player camera */
  aim: THREE.Vector3;
  hidden: boolean;
}

/** Returns how strongly the entity can currently see the player (0 = not at all). */
export function vision(eye: THREE.Vector3, facing: number, s: Senses, cols: Collider[], alert: boolean) {
  if (s.hidden) return 0;
  const to = new THREE.Vector3(s.playerPos.x - eye.x, 0, s.playerPos.z - eye.z);
  const dist = to.length();
  let range = s.flashlight ? 14 : 6.5;
  if (s.crouching) range *= 0.65;
  const toMe = to.clone().negate().normalize();
  const beamed = s.flashlight && s.aim.x * toMe.x + s.aim.z * toMe.z > 0.95;
  if (beamed) range = Math.max(range, 17);
  if (dist > range) return 0;
  const cos = dist > 0.01 ? (to.x * Math.sin(facing) + to.z * Math.cos(facing)) / dist : 1;
  const inCone = cos > (alert ? 0.2 : 0.45);
  const close = dist < (s.crouching && !s.flashlight ? 1.4 : 2.3);
  if (!inCone && !close && !(beamed && dist < 8)) return 0;
  const head = new THREE.Vector3(s.playerPos.x, s.eyeHeight, s.playerPos.z);
  const body = new THREE.Vector3(s.playerPos.x, s.eyeHeight * 0.55, s.playerPos.z);
  if (!lineOfSight(eye, head, cols) && !lineOfSight(eye, body, cols)) return 0;
  return Math.max(0.15, 1.5 - (dist / range) * 1.2) * (inCone ? 1 : 0.5);
}

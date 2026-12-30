import * as THREE from "three";
import type { Collider } from "../world/Builder";
import type { Looker } from "./npc";

export interface Frame { pos: THREE.Vector3; to: THREE.Vector3; fov: number }
/** a shot is evaluated every frame with its own 0..1 progress, so it can dolly, pan or follow */
export type Shot = (k: number) => Frame;

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const flat = (v: THREE.Vector3) => v.setY(0).normalize();

/** fixed or moving camera between two set-ups */
export const dolly = (from: THREE.Vector3, to: THREE.Vector3, look: THREE.Vector3 | (() => THREE.Vector3), fov = 45, lookEnd?: THREE.Vector3): Shot => (k) => {
  const e = k * k * (3 - 2 * k);
  const at = typeof look === "function" ? look() : look.clone();
  if (lookEnd) at.lerp(lookEnd, e);
  return { pos: from.clone().lerp(to, e), to: at, fov };
};

/** face of `a`, seen from roughly where `towards` is standing */
export const close = (a: Looker, towards: THREE.Vector3 | Looker, side = 0.45, dist = 0.85, fov = 30): Shot => (k) => {
  const head = a.head();
  const t = towards instanceof THREE.Vector3 ? towards.clone() : towards.head();
  const dir = flat(t.sub(head)).applyAxisAngle(V(0, 1, 0), side);
  return { pos: head.clone().addScaledVector(dir, dist * (1 - k * 0.12)).add(V(0, 0.02, 0)), to: head.add(V(0, -0.04, 0)), fov };
};

/** over the listener's shoulder onto the speaker */
export const ots = (speaker: Looker, listener: Looker, side = 1, fov = 34): Shot => (k) => {
  const s = speaker.head(), l = listener.head();
  const dir = flat(l.clone().sub(s));
  const right = V(dir.z, 0, -dir.x);
  const pos = l.clone().addScaledVector(dir, 0.75 - k * 0.1).addScaledVector(right, 0.42 * side).add(V(0, 0.1, 0));
  return { pos, to: s.lerp(l, 0.12).add(V(0, -0.1, 0)), fov };
};

/** both people in profile */
export const two = (a: Looker, b: Looker, side = 1, dist = 2.6, fov = 40): Shot => (k) => {
  const ha = a.head(), hb = b.head();
  const mid = ha.clone().add(hb).multiplyScalar(0.5);
  const dir = flat(hb.clone().sub(ha));
  const perp = V(dir.z, 0, -dir.x).multiplyScalar(side);
  return { pos: mid.clone().addScaledVector(perp, dist - k * 0.25).add(V(0, 0.05, 0)), to: mid.add(V(0, -0.25, 0)), fov };
};

/** ray against the level's boxes: how far may the camera sit from what it looks at */
function clearDistance(from: THREE.Vector3, to: THREE.Vector3, cols: Collider[]) {
  const d = to.clone().sub(from), len = d.length();
  if (len < 0.01) return len;
  d.divideScalar(len);
  let best = len;
  for (const c of cols) {
    if (c.off || c.door) continue;
    let t0 = 0, t1 = best;
    for (const [o, dir, lo, hi] of [[from.x, d.x, c.minX, c.maxX], [from.y, d.y, c.minY, c.maxY], [from.z, d.z, c.minZ, c.maxZ]]) {
      if (Math.abs(dir) < 1e-6) { if (o < lo || o > hi) { t0 = 1; t1 = 0; break; } continue; }
      let a = (lo - o) / dir, b = (hi - o) / dir;
      if (a > b) [a, b] = [b, a];
      t0 = Math.max(t0, a);
      t1 = Math.min(t1, b);
      if (t0 > t1) break;
    }
    // a box that already contains the subject (someone seated at a desk) cannot occlude it
    if (t0 <= t1 && t0 > 0.05) best = Math.min(best, t0);
  }
  return best < len ? Math.max(0.35, best - 0.18) : len;
}

/** cut list: [start time, shot]. Cuts are hard, motion happens inside a shot. */
export function direct(camera: THREE.PerspectiveCamera, cols: () => Collider[], shots: [number, Shot][], end: number) {
  return (time: number) => {
    let i = shots.length - 1;
    while (i > 0 && shots[i][0] > time) i--;
    const next = shots[i + 1]?.[0] ?? end;
    const f = shots[i][1](THREE.MathUtils.clamp((time - shots[i][0]) / Math.max(0.1, next - shots[i][0]), 0, 1));
    const reach = clearDistance(f.to, f.pos, cols());
    const pos = f.to.clone().add(f.pos.clone().sub(f.to).setLength(reach));
    // a breath of hand-held movement
    pos.x += Math.sin(time * 1.3) * 0.006;
    pos.y += Math.sin(time * 1.9 + 1) * 0.005;
    camera.position.copy(pos);
    camera.lookAt(f.to);
    // portrait-ish windows need a wider lens to hold the same framing
    const fov = camera.aspect < 1.5 ? Math.min(75, f.fov * (1.5 / Math.max(0.8, camera.aspect))) : f.fov;
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  };
}

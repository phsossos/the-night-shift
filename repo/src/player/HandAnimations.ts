import * as THREE from "three";
import type { HandAction } from "../interactions/Interactable";

/** Wrist position / orientation in camera space, per-finger curl (thumb→pinky) and elbow anchor. */
export interface HandPose {
  p: THREE.Vector3;
  q: THREE.Quaternion;
  curl: number[];
  spread: number;
  elbow: THREE.Vector3;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Orientation from the finger direction and the direction the back of the hand faces. */
function orient(dir: THREE.Vector3, dorsal: THREE.Vector3) {
  const z = dir.clone().normalize().negate();
  const y = dorsal.clone().addScaledVector(z, -dorsal.dot(z)).normalize();
  const x = y.clone().cross(z);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}

export const FLASH_DIR = V(0.12, -0.55, -0.82);
export const FLASH_DORSAL = V(0.97, 0.24, 0);
export const FLASH_Q = orient(FLASH_DIR, FLASH_DORSAL);

const C = {
  relaxed: [0.25, 0.22, 0.32, 0.4, 0.46],
  flash: [0.22, 0.62, 0.72, 0.78, 0.82],
  open: [0, 0.05, 0.07, 0.09, 0.12],
  grip: [0.45, 0.66, 0.72, 0.76, 0.8],
  pinch: [0.45, 0.42, 0.5, 0.68, 0.76],
  point: [0.55, 0.03, 0.78, 0.85, 0.88],
};

function pose(p: THREE.Vector3, q: THREE.Quaternion, curl: number[], side: number, spread = 0.4, elbow?: THREE.Vector3): HandPose {
  return { p, q, curl: [...curl], spread, elbow: elbow ?? V(side * 0.34, -0.5, 0.08) };
}

export function idlePose(side: 1 | -1): HandPose {
  return side > 0
    ? pose(V(0.25, -0.2, -0.43), FLASH_Q.clone(), C.flash, 1, 0, V(0.48, -0.46, -0.04))
    : pose(V(-0.29, -0.345, -0.43), orient(V(0.3, 0.3, -0.9), V(-0.75, 0.6, -0.1)), C.relaxed, -1);
}

/** The right hand with nothing in it: relaxed and low, mirroring the left. */
export function emptyRightPose(): HandPose {
  return pose(V(0.29, -0.43, -0.41), orient(V(-0.3, 0.3, -0.9), V(0.75, 0.6, -0.1)), C.relaxed, 1);
}

export const ACTIONS: Record<HandAction, { dur: number; contact: number }> = {
  none: { dur: 0.1, contact: 0 },
  reach: { dur: 0.75, contact: 0.45 },
  pickup: { dur: 0.95, contact: 0.52 },
  door: { dur: 0.95, contact: 0.42 },
  drawer: { dur: 1.1, contact: 0.45 },
  keyboard: { dur: 1.25, contact: 0.7 },
  valve: { dur: 3, contact: 0.9 },
  climb: { dur: 3.4, contact: 0.95 },
  fall: { dur: 4, contact: 0.1 },
  brace: { dur: 2.2, contact: 0.1 },
  hide: { dur: 1.2, contact: 0.3 },
  death: { dur: 3, contact: 0.5 },
  reload: { dur: 1.7, contact: 0.65 },
};

const clampReach = (t: THREE.Vector3) => V(THREE.MathUtils.clamp(t.x, -0.3, 0.3), THREE.MathUtils.clamp(t.y, -0.42, 0.22), THREE.MathUtils.clamp(t.z, -0.68, -0.24));
/** wrist position that puts the given hand-local contact point on the target */
const wristFor = (target: THREE.Vector3, q: THREE.Quaternion, contact: THREE.Vector3) => target.clone().sub(contact.clone().applyQuaternion(q));
const smooth = (a: number, b: number, t: number) => THREE.MathUtils.smoothstep(t, a, b);

/** Returns [right, left] target poses for an action at normalised time t. */
export function poseFor(name: HandAction, t: number, target: THREE.Vector3 | undefined, time: number): [HandPose, HandPose] {
  const r = idlePose(1), l = idlePose(-1);
  // breathing and micro-motion so the hands are never statue-still
  r.p.y += Math.sin(time * 1.5) * 0.004;
  r.p.x += Math.sin(time * 0.7) * 0.002;
  l.p.y += Math.sin(time * 1.5 + 0.6) * 0.005;
  l.curl = l.curl.map((c, i) => c + Math.sin(time * 0.9 + i * 0.8) * 0.035);
  const tg = clampReach(target ?? V(-0.05, -0.12, -0.55));
  const out = smooth(0.7, 1, t); // retract phase

  if (name === "pickup" || name === "reach" || name === "drawer" || name === "door") {
    const thumbUp = name === "door";
    const q = thumbUp ? orient(V(0.25, 0.05, -0.97), V(-1, 0.15, -0.2)) : orient(V(0.2, name === "pickup" ? -0.35 : 0, -0.94), V(-0.25, 0.95, 0.1));
    const contact = name === "reach" ? V(0.025, -0.005, -0.17) : name === "pickup" ? V(0.015, -0.03, -0.13) : V(0, -0.028, -0.075);
    const goal = wristFor(tg, q, contact);
    const k = smooth(0, name === "pickup" ? 0.5 : 0.4, t);
    const back = smooth(name === "pickup" ? 0.56 : 0.72, 1, t);
    const rest = l.p.clone();
    l.p.lerpVectors(rest, goal, k).lerp(rest, back);
    l.p.y += Math.sin(k * Math.PI) * 0.035;
    l.q.slerp(q, k).slerp(idlePose(-1).q, back);
    const closed = smooth(name === "pickup" ? 0.38 : 0.34, 0.54, t);
    const shape = name === "reach" ? C.point : name === "pickup" ? C.pinch : C.grip;
    const before = name === "reach" ? C.point : C.open;
    l.curl = before.map((c, i) => THREE.MathUtils.lerp(c, shape[i], closed));
    if (out > 0.6) l.curl = name === "pickup" ? C.grip : C.relaxed;
    // pull the drawer / push the door after contact
    const pull = smooth(0.45, 0.7, t) * (1 - back);
    if (name === "drawer") l.p.z += pull * 0.16;
    if (name === "door") l.p.z -= pull * 0.09;
    l.spread = 1 - closed;
    l.elbow = V(-0.3, -0.45, 0.05);
  } else if (name === "keyboard") {
    const q = orient(V(0.15, -0.15, -0.98), V(-0.05, 1, -0.1));
    const goal = wristFor(tg.clone().add(V(-0.07, 0, 0)), q, V(0, -0.02, -0.16));
    const k = smooth(0, 0.22, t) * (1 - out);
    l.p.lerp(goal, k);
    l.q.slerp(q, k);
    l.curl = [0.2, 0.25, 0.32, 0.38, 0.42].map((c, i) => c + (k > 0.9 ? Math.max(0, Math.sin(time * 16 + i * 2.1)) * 0.28 : 0));
    l.p.y -= k > 0.9 ? Math.max(0, Math.sin(time * 13)) * 0.012 : 0;
    l.spread = 1.4;
  } else if (name === "valve") {
    // both hands on the rim, turning clockwise, re-gripping once
    const c = clampReach(target ?? V(0, -0.08, -0.55));
    const k = smooth(0, 0.15, t) * (1 - smooth(0.88, 1, t));
    const turn = -(smooth(0.18, 0.5, t) * 1.2 - smooth(0.5, 0.6, t) * 1.2 + smooth(0.6, 0.88, t) * 1.2);
    for (const [hand, side] of [[r, 1], [l, -1]] as const) {
      const a = (side > 0 ? 0 : Math.PI) + turn;
      const rim = c.clone().add(V(Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0.02));
      const q = orient(V(-side * 0.15, 0.2, -1), V(side * Math.cos(turn), side * Math.sin(turn) * side + 0.35, 0.2));
      hand.p.lerp(wristFor(rim, q, V(0, -0.028, -0.075)), k);
      hand.q.slerp(q, k);
      hand.curl = t > 0.5 && t < 0.6 ? C.relaxed : C.grip;
      hand.elbow = V(side * 0.4, -0.45, 0);
    }
  } else if (name === "climb") {
    for (const [hand, side] of [[r, 1], [l, -1]] as const) {
      const cyc = (t * 5 + (side > 0 ? 0 : 0.5)) % 1;
      const up = cyc < 0.4 ? smooth(0, 0.4, cyc) : 1 - (cyc - 0.4) / 0.6;
      const q = orient(V(0, 0.92, -0.4), V(side * 0.1, 0.35, 0.93));
      hand.p.set(side * 0.16, -0.24 + up * 0.28, -0.4 - Math.sin(up * Math.PI) * 0.03);
      hand.q.copy(q);
      hand.curl = cyc < 0.35 ? C.open : C.grip;
      hand.elbow = V(side * 0.32, -0.62, -0.05);
    }
  } else if (name === "fall") {
    for (const [hand, side] of [[r, 1], [l, -1]] as const) {
      const k = smooth(0, 0.12, t);
      const flail = Math.sin(time * 13 + side * 2) * 0.035;
      hand.p.lerp(V(side * 0.22 + flail, -0.02 + flail * side, -0.42), k);
      hand.q.slerp(orient(V(side * 0.15, 0.95, -0.3), V(0, 0.3, 0.95)), k);
      hand.curl = [0.05, 0.12, 0.18, 0.2, 0.25];
      hand.spread = 2.6;
      hand.elbow = V(side * 0.42, -0.45, -0.1);
    }
  } else if (name === "brace") {
    for (const [hand, side] of [[r, 1], [l, -1]] as const) {
      const k = 1 - smooth(0.7, 1, t);
      const push = smooth(0.2, 0.7, t);
      hand.p.lerp(V(side * 0.19, -0.22 - push * 0.14, -0.46), k);
      hand.q.slerp(orient(V(-side * 0.15, -0.12, -1), V(side * 0.12, 1, 0)), k);
      hand.curl = [0.1, 0.18, 0.2, 0.24, 0.3];
      hand.spread = 2;
    }
  } else if (name === "hide") {
    const q = orient(V(0.3, 0.05, -0.95), V(-1, 0, -0.2));
    const k = smooth(0, 0.25, t) * (1 - out);
    const pullIn = smooth(0.3, 0.68, t);
    l.p.lerp(wristFor(V(-0.28 + pullIn * 0.34, -0.1, -0.55 + pullIn * 0.14), q, V(0, -0.028, -0.075)), k);
    l.q.slerp(q, k);
    l.curl = C.grip;
  } else if (name === "death") {
    const k = smooth(0, 0.8, t);
    r.p.lerp(V(0.3, -0.55, -0.3), k);
    l.p.lerp(V(-0.3, -0.55, -0.3), k);
    r.q.slerp(orient(V(0.2, -1, -0.2), V(1, 0, 0)), k);
    l.q.slerp(orient(V(-0.2, -1, -0.2), V(-1, 0, 0)), k);
    r.curl = l.curl = C.relaxed.map((c) => c * (1 - k * 0.4));
  } else if (name === "reload") {
    const k = smooth(0, 0.3, t) * (1 - out);
    r.p.lerp(V(0.1, -0.17, -0.36), k);
    const q = orient(V(0.95, 0.05, -0.3), V(-0.1, 0.9, 0.4));
    const goal = V(0.0, -0.2, -0.39);
    goal.x += Math.sin(smooth(0.35, 0.65, t) * Math.PI * 3) * 0.02;
    l.p.lerp(goal, k);
    l.q.slerp(q, k);
    l.curl = C.pinch;
  }
  return [r, l];
}

/**
 * A Chapter 3 person: Rocketbox avatar with blendshape face, locomotion, gaze, posture layers
 * and two-bone arm IK for body contact (hugs, holding hands, helping someone up, shielding).
 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { Face, type MorphMesh } from "./face";
import { dressKiller } from "../chapter2/npc";

export type Cast = "mai" | "linh" | "an" | "host";
const HEIGHT: Record<Cast, number> = { mai: 1.71, linh: 1.57, an: 1.82, host: 1.78 };
/** An IS the Chapter 2 killer: Rocketbox Male_Adult_18 (facial export of the same mesh), same costume, same 1.08 scale */
export const CAST_URL: Record<Cast, string> = { mai: "/ch3/mai.glb", linh: "/ch3/linh.glb", an: "/people/killer_face.glb", host: "/ch3/host.glb" };
const KILLER_SCALE = 1.08;

const templates = new Map<Cast, THREE.Group>();
const clips = new Map<string, THREE.AnimationClip>();
let speeds: Record<string, number> = {};
let pelvisHeight = 0;
let loading: Promise<void> | null = null;
let cloth: THREE.Texture | null = null;

export function loadCast(progress: (p: number) => void = () => {}) {
  loading ??= (async () => {
    cloth = new THREE.TextureLoader().load("/ch3/tex/fabric_n.jpg");
    cloth.wrapS = cloth.wrapT = THREE.RepeatWrapping;
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    let done = 0;
    const step = () => progress(++done / 6);
    const [anims, extra] = await Promise.all(["/people/anims.glb", "/ch3/anims3.glb"].map((u) => loader.loadAsync(u).then((g) => (step(), g))));
    speeds = (anims.scene.userData.speeds ?? {}) as Record<string, number>;
    for (const c of [...anims.animations, ...extra.animations]) {
      c.tracks.forEach((t) => (t.name = t.name.replace(/ /g, "_")));
      clips.set(c.name, c);
    }
    const pelvis = clips.get("m_idle_neutral_01")?.tracks.find((t) => t.name === "Bip01.position");
    pelvisHeight = pelvis ? Math.hypot(pelvis.values[0], pelvis.values[1], pelvis.values[2]) : 0;
    await Promise.all((Object.keys(HEIGHT) as Cast[]).map(async (id) => {
      const g = await loader.loadAsync(CAST_URL[id]);
      templates.set(id, g.scene);
      step();
    }));
  })().catch((err) => {
    loading = null;
    throw err;
  });
  return loading;
}

/** released when the chapter is left, so Chapter 1/2 do not pay for this cast */
export function unloadCast() {
  for (const t of templates.values())
    t.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.geometry.dispose();
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
        (mat as THREE.MeshStandardMaterial).map?.dispose();
        (mat as THREE.MeshStandardMaterial).normalMap?.dispose();
        mat.dispose();
      }
    });
  templates.clear();
  cloth?.dispose();
  clips.clear();
  loading = null;
}

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
const va = V(), vb = V(), vc = V(), vd = V();

/** apply a world-space rotation to a bone */
export function rotateWorld(bone: THREE.Object3D, q: THREE.Quaternion) {
  bone.parent!.getWorldQuaternion(qa);
  qb.copy(qa).invert().multiply(q).multiply(qa);
  bone.quaternion.premultiply(qb);
  bone.updateMatrixWorld(true);
}
const aim = (bone: THREE.Object3D, child: THREE.Object3D, target: THREE.Vector3, weight: number) => {
  const origin = bone.getWorldPosition(va);
  const from = child.getWorldPosition(vb).sub(origin).normalize();
  const to = vc.copy(target).sub(origin).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(from, to);
  if (weight < 1) q.slerp(new THREE.Quaternion(), 1 - weight);
  rotateWorld(bone, q);
};

/** Analytic two-bone IK. `pole` is a world point the elbow / knee bends towards. */
export function solveIK(upper: THREE.Object3D, lower: THREE.Object3D, end: THREE.Object3D, target: THREE.Vector3, pole: THREE.Vector3, weight = 1) {
  if (weight <= 0.001) return;
  const a = upper.getWorldPosition(V()), b = lower.getWorldPosition(V()), c = end.getWorldPosition(V());
  const l1 = a.distanceTo(b), l2 = b.distanceTo(c);
  const dir = target.clone().sub(a);
  const d = THREE.MathUtils.clamp(dir.length(), Math.abs(l1 - l2) + 0.01, (l1 + l2) * 0.995);
  dir.normalize();
  const cos = THREE.MathUtils.clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  const bend = pole.clone().sub(a);
  bend.addScaledVector(dir, -bend.dot(dir)).normalize();
  const elbow = a.clone().addScaledVector(dir, l1 * cos).addScaledVector(bend, l1 * Math.sqrt(1 - cos * cos));
  aim(upper, lower, elbow, weight);
  aim(lower, end, a.clone().addScaledVector(dir, d), weight);
}

export interface Reach { target: () => THREE.Vector3; pole?: () => THREE.Vector3; on: boolean; w: number }

export class Actor {
  root = new THREE.Group();
  body: THREE.Group;
  bones: Record<string, THREE.Object3D> = {};
  face: Face;
  readonly cast: Cast;
  height: number;
  private mixer: THREE.AnimationMixer;
  private actions = new Map<string, THREE.AnimationAction>();
  private current = "";
  private override: { id: string; left: number } | null = null;
  private pelvisScale = 1;
  private clock = Math.random() * 10;
  /** ground speed in m/s; drives the gait */
  speed = 0;
  idle: string;
  crouch = false;
  private crouchW = 0;
  /** posture layers, 0..1 targets */
  pose = { tremble: 0, headDown: 0, headAway: 0, slump: 0, kneel: 0, lean: 0, cheek: 0 };
  private cur = { tremble: 0, headDown: 0, headAway: 0, slump: 0, kneel: 0, lean: 0, cheek: 0 };
  lookTarget: (() => THREE.Vector3) | null = null;
  private lookW = 0;
  private lastLook = V();
  /** the pose as the mixer left it; procedural layers are applied on top and undone next frame */
  private base: { b: THREE.Object3D; q: THREE.Quaternion; p: THREE.Vector3 }[] = [];
  arms: Record<"L" | "R", Reach> = { L: { target: () => V(), on: false, w: 0 }, R: { target: () => V(), on: false, w: 0 } };
  private tears: THREE.Mesh[] = [];
  private tearT = 0;

  constructor(cast: Cast, idle?: string) {
    this.cast = cast;
    this.height = HEIGHT[cast];
    this.idle = idle ?? (cast === "mai" || cast === "linh" ? "f_idle_neutral_01" : "m_idle_neutral_01");
    const src = templates.get(cast);
    if (!src) throw new Error(`Chapter 3 character "${cast}" is not loaded`);
    this.body = clone(src) as THREE.Group;
    const meshes: MorphMesh[] = [];
    this.body.traverse((o) => {
      const sm = o as THREE.SkinnedMesh;
      if (sm.isSkinnedMesh) {
        sm.boundingSphere = new THREE.Sphere(V(0, 0.9, 0), 2);
        sm.castShadow = true;
        meshes.push(sm);
      }
      if (o.name.startsWith("Bip01_")) this.bones[o.name.slice(6)] = o;
    });
    this.root.add(this.body);
    this.root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(this.body);
    const measured = box.max.y - box.min.y;
    if (cast === "an") {
      dressKiller({ body: this.body, root: this.root, bone: (n) => this.bones[n] }, { mask: "belt", cloth: cloth ?? undefined });
      this.body.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
      this.body.scale.multiplyScalar(KILLER_SCALE);
      this.height = measured * KILLER_SCALE;
    } else if (measured > 0.5) this.body.scale.multiplyScalar(this.height / measured);
    const pelvis = this.body.getObjectByName("Bip01");
    if (pelvis && pelvisHeight > 0.3 && pelvis.position.length() > 0.3) this.pelvisScale = pelvis.position.length() / pelvisHeight;
    this.face = new Face(meshes);
    this.mixer = new THREE.AnimationMixer(this.body);
    this.play(this.idle, 0);
    this.mixer.update(Math.random() * 3);
    this.body.traverse((o) => {
      if (o.name.startsWith("Bip01")) this.base.push({ b: o, q: o.quaternion.clone(), p: o.position.clone() });
    });
  }

  /** adopt the requested posture immediately (a scene that opens mid-pose) */
  snapPose() {
    Object.assign(this.cur, this.pose);
  }

  private action(name: string) {
    let a = this.actions.get(name);
    if (a) return a;
    let clip = clips.get(name);
    if (!clip) return null;
    if (Math.abs(this.pelvisScale - 1) > 0.02) {
      clip = clip.clone();
      for (const t of clip.tracks) if (t.name === "Bip01.position") t.values = t.values.map((v: number) => v * this.pelvisScale);
    }
    a = this.mixer.clipAction(clip);
    a.setLoop(/walk|run/.test(name) ? THREE.LoopRepeat : THREE.LoopPingPong, Infinity);
    this.actions.set(name, a);
    return a;
  }
  private play(id: string, fade = 0.45) {
    if (id === this.current) return;
    const next = this.action(id);
    if (!next) return;
    const prev = this.actions.get(this.current);
    next.reset().play();
    if (prev && fade > 0) next.crossFadeFrom(prev, fade, false);
    else prev?.stop();
    this.current = id;
  }
  gesture(id: string, sec = 3) {
    this.override = { id, left: sec };
  }
  place(x: number, z: number, facing = 0, y = 0) {
    this.root.position.set(x, y, z);
    this.root.rotation.y = facing;
    this.root.updateMatrixWorld(true);
    return this;
  }
  /** smoothly turn towards a point */
  turnTo(x: number, z: number, k = 1) {
    const want = Math.atan2(x - this.root.position.x, z - this.root.position.z);
    const d = Math.atan2(Math.sin(want - this.root.rotation.y), Math.cos(want - this.root.rotation.y));
    this.root.rotation.y += d * k;
  }
  forward(out = V()) {
    return out.set(Math.sin(this.root.rotation.y), 0, Math.cos(this.root.rotation.y));
  }
  right(out = V()) {
    return out.set(-Math.cos(this.root.rotation.y), 0, Math.sin(this.root.rotation.y));
  }
  bonePos(name: string, out = V()) {
    const b = this.bones[name];
    if (!b) return out.copy(this.root.position).setY(this.root.position.y + this.height * 0.6);
    return b.getWorldPosition(out);
  }
  head(out = V()) {
    this.root.updateMatrixWorld(true);
    return this.bonePos("Head", out).add(vd.set(0, 0.06, 0));
  }
  reach(side: "L" | "R", target: (() => THREE.Vector3) | null, pole?: () => THREE.Vector3) {
    const arm = this.arms[side];
    if (target) { arm.target = target; arm.pole = pole; arm.on = true; }
    else arm.on = false;
  }
  releaseAll() {
    this.reach("L", null);
    this.reach("R", null);
    Object.assign(this.pose, { headDown: 0, headAway: 0, slump: 0, kneel: 0, lean: 0, cheek: 0, tremble: 0 });
  }

  update(dt: number) {
    this.clock += dt;
    if (this.speed > 0.08) {
      const female = this.cast === "mai" || this.cast === "linh";
      const gait = this.speed > 2.3 ? "m_run_neutral" : female ? "f_walk_neutral_01" : this.speed < 0.9 ? "m_walk_slow_01" : "m_walk_neutral_01";
      this.play(gait, 0.25);
      const a = this.actions.get(gait);
      if (a) a.timeScale = THREE.MathUtils.clamp(this.speed / (speeds[gait] || 1.3), 0.55, 1.7);
    } else if (this.override && (this.override.left -= dt) > 0) this.play(this.override.id);
    else {
      this.override = null;
      this.play(this.crouch ? "m_crouch_idle" : this.idle);
    }
    // the mixer skips unchanged tracks, so last frame's layers must be removed by hand
    for (const s of this.base) { s.b.quaternion.copy(s.q); s.b.position.copy(s.p); }
    this.mixer.update(dt);
    for (const s of this.base) { s.q.copy(s.b.quaternion); s.p.copy(s.b.position); }
    const ease = 1 - Math.exp(-dt * 4);
    for (const k of Object.keys(this.cur) as (keyof typeof this.cur)[]) this.cur[k] += (this.pose[k] - this.cur[k]) * ease;
    this.crouchW += ((this.crouch && this.speed > 0.08 ? 1 : 0) - this.crouchW) * ease;
    this.face.update(dt);
    if (!this.root.visible) return;
    this.root.updateMatrixWorld(true);
    this.posture();
    this.gaze(dt);
    for (const side of ["L", "R"] as const) {
      const arm = this.arms[side];
      arm.w += ((arm.on ? 1 : 0) - arm.w) * (1 - Math.exp(-dt * 3.2));
      const up = this.bones[side + "_UpperArm"], fore = this.bones[side + "_Forearm"], hand = this.bones[side + "_Hand"];
      if (!up || !fore || !hand || arm.w < 0.01) continue;
      const pole = arm.pole?.() ?? up.getWorldPosition(V()).addScaledVector(this.right(), side === "R" ? 0.6 : -0.6).add(V(0, -0.5, 0)).addScaledVector(this.forward(), -0.2);
      solveIK(up, fore, hand, arm.target(), pole, arm.w);
    }
    this.weep(dt);
  }

  private posture() {
    // the axis a positive turn about tips the upper body forward
    const c = this.cur, right = this.right(va).clone().negate(), fwd = this.forward(vb).clone();
    const bend = (name: string, angle: number, axis = right) => {
      const b = this.bones[name];
      if (b && Math.abs(angle) > 0.0005) rotateWorld(b, new THREE.Quaternion().setFromAxisAngle(axis, angle));
    };
    // positive rotation about the character's right axis tips the upper body forward
    const breathe = Math.sin(this.clock * (this.face.emotion.includes("fear") ? 5.2 : 1.7)) * (this.face.emotion.includes("fear") ? 0.022 : 0.009);
    bend("Spine1", breathe + c.slump * 0.12 + c.lean * 0.14 + this.crouchW * 0.55);
    bend("Spine2", c.slump * 0.14 + c.lean * 0.06 + this.crouchW * 0.2);
    bend("Neck", -this.crouchW * 0.4 + c.headDown * 0.18);
    bend("Head", c.headDown * 0.3 - this.crouchW * 0.2);
    bend("Head", c.headAway * 0.6, UP);
    bend("Neck", c.cheek * 0.22, fwd);
    bend("Head", c.cheek * 0.2, fwd);
    bend("Head", c.cheek * 0.5, UP);
    if (c.tremble > 0.02) {
      const shake = Math.sin(this.clock * 31) * Math.sin(this.clock * 7.3) * 0.018 * c.tremble;
      bend("Spine2", shake);
      bend("L_Forearm", shake * 2.5);
      bend("R_Forearm", -shake * 2.5);
    }
    const lower = c.kneel * this.height * 0.27 + this.crouchW * this.height * 0.14;
    if (lower > 0.01) {
      // drop the hips and keep the feet where the animation put them: no sinking, no sliding
      const root = this.bones.Pelvis;
      if (!root) return;
      const feet = (["L", "R"] as const).map((s) => this.bonePos(s + "_Foot", V()));
      const p = root.getWorldPosition(V());
      p.y -= lower;
      root.parent!.worldToLocal(p);
      root.position.copy(p);
      root.updateMatrixWorld(true);
      (["L", "R"] as const).forEach((s, i) => {
        const t = this.bones[s + "_Thigh"], k = this.bones[s + "_Calf"], f = this.bones[s + "_Foot"];
        if (!t || !k || !f) return;
        if (c.kneel > 0.5 && s === "R") feet[i].addScaledVector(fwd, -0.3);
        solveIK(t, k, f, feet[i], t.getWorldPosition(V()).addScaledVector(fwd, 1).add(V(0, -0.3, 0)));
      });
    }
  }

  private gaze(dt: number) {
    const head = this.bones.Head, neck = this.bones.Neck;
    if (!head || !neck) return;
    let x = 0, y = 0;
    if (this.lookTarget) this.lastLook.copy(this.lookTarget());
    this.lookW += ((this.lookTarget ? 1 : 0) - this.lookW) * (1 - Math.exp(-dt * 4));
    if (this.lookW > 0.01) {
      const from = head.getWorldPosition(V());
      const d = this.lastLook.clone().sub(from);
      const yaw = Math.atan2(d.x, d.z) - this.root.rotation.y;
      const wrapped = Math.atan2(Math.sin(yaw), Math.cos(yaw));
      const pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
      if (Math.abs(wrapped) < 2) {
        const avert = 1 - this.cur.headAway;
        const hy = THREE.MathUtils.clamp(wrapped * 0.7, -0.85, 0.85) * this.lookW * avert;
        const hp = THREE.MathUtils.clamp(pitch * 0.6, -0.4, 0.4) * this.lookW;
        const q = new THREE.Quaternion().setFromAxisAngle(UP, hy * 0.5);
        rotateWorld(neck, q);
        rotateWorld(head, q);
        rotateWorld(head, new THREE.Quaternion().setFromAxisAngle(this.right(), hp));
        // what the head does not cover, the eyes do
        x = THREE.MathUtils.clamp(-(wrapped - hy) * 1.6, -0.8, 0.8) * avert;
        y = THREE.MathUtils.clamp((pitch - hp) * 1.8, -0.5, 0.5);
      }
    }
    this.face.look.x = x - this.cur.headAway * 0.5;
    this.face.look.y = y - this.cur.headDown * 0.5;
  }

  private weep(dt: number) {
    const crying = this.face.emotion.includes("crying") && this.face.intensity > 0.4;
    if (!crying && !this.tears.length) return;
    const head = this.bones.Head;
    if (!head) return;
    if (!this.tears.length) {
      const mat = new THREE.MeshStandardMaterial({ color: 0xbfd4e0, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.4 });
      const geo = new THREE.SphereGeometry(0.0017, 8, 6).scale(1, 2.2, 0.6);
      for (let i = 0; i < 2; i++) {
        const t = new THREE.Mesh(geo, mat);
        this.root.add(t);
        this.tears.push(t);
      }
    }
    this.tearT += dt;
    this.tears.forEach((tear, i) => {
      const eye = this.bones[i ? "LEye" : "REye"];
      tear.visible = crying && !!eye;
      if (!eye) return;
      const k = (this.tearT * 0.28 + i * 0.47) % 1;
      const p = eye.getWorldPosition(V()).addScaledVector(this.forward(), 0.022 - k * 0.006);
      p.y -= 0.012 + k * 0.06;
      this.root.worldToLocal(p);
      tear.position.copy(p);
    });
  }

  dispose() {
    this.mixer.stopAllAction();
    this.root.removeFromParent();
    if (this.tears[0]) {
      this.tears[0].geometry.dispose();
      (this.tears[0].material as THREE.Material).dispose();
    }
  }
}

// ------------------------------------------------------------------ contact staging
/** a point on someone's torso, expressed in their own facing frame */
const on = (a: Actor, bone: string, right: number, up: number, fwd: number) => () =>
  a.bonePos(bone).addScaledVector(a.right(), right).addScaledVector(a.forward(), fwd).add(V(0, up, 0));

/** Two people face each other at a torso-safe distance; arms wrap around the sides, hands rest on the back. */
export function hug(tall: Actor, small: Actor) {
  const d = small.root.position.clone().sub(tall.root.position).setY(0);
  if (d.lengthSq() < 0.001) d.set(0, 0, 1);
  d.normalize();
  // slighter torsos need to stand closer to actually touch
  const female = (a: Actor) => a.cast === "mai" || a.cast === "linh";
  const gap = female(tall) && female(small) ? 0.255 : 0.31;
  const mid = tall.root.position.clone().add(small.root.position).multiplyScalar(0.5);
  tall.place(mid.x - d.x * gap / 2, mid.z - d.z * gap / 2, Math.atan2(d.x, d.z), tall.root.position.y);
  // offset sideways so the heads pass each other instead of intersecting
  const side = tall.right().multiplyScalar(0.07);
  small.place(mid.x + d.x * gap / 2 + side.x, mid.z + d.z * gap / 2 + side.z, Math.atan2(-d.x, -d.z), small.root.position.y);
  tall.speed = small.speed = 0;
  // the taller one holds the shoulder blades, over the smaller one's arms
  tall.reach("R", on(small, "Spine2", -0.07, 0.07, -0.135), on(tall, "Spine2", 0.55, -0.05, 0.12));
  tall.reach("L", on(small, "Spine1", 0.08, 0.02, -0.135), on(tall, "Spine2", -0.55, -0.1, 0.12));
  // the smaller one holds around the waist, underneath
  small.reach("R", on(tall, "Spine1", -0.09, -0.02, -0.145), on(small, "Spine1", 0.55, -0.25, 0.1));
  small.reach("L", on(tall, "Spine1", 0.09, -0.05, -0.145), on(small, "Spine1", -0.55, -0.25, 0.1));
  tall.pose.lean = 0.25;
  tall.pose.headDown = 0.45;
  small.pose.cheek = 1;
  tall.lookTarget = small.lookTarget = null;
}
export function release(a: Actor, b: Actor) {
  const d = b.root.position.clone().sub(a.root.position).setY(0).normalize();
  a.releaseAll();
  b.releaseAll();
  a.root.position.addScaledVector(d, -0.2);
  b.root.position.addScaledVector(d, 0.2);
}
/** Side by side, palms meeting at one shared point between the two hips. Call every frame or once when static. */
export function holdHands(a: Actor, b: Actor) {
  const meet = () => {
    const p = a.root.position.clone().add(b.root.position).multiplyScalar(0.5);
    p.y = Math.min(a.height, b.height) * 0.52 + b.root.position.y;
    return p;
  };
  const sideOf = (who: Actor, other: Actor): "L" | "R" => (other.root.position.clone().sub(who.root.position).dot(who.right()) >= 0 ? "R" : "L");
  for (const [who, other] of [[a, b], [b, a]] as const) {
    const s = sideOf(who, other);
    who.reach(s === "R" ? "L" : "R", null);
    who.reach(s, () => meet().addScaledVector(other.root.position.clone().sub(who.root.position).setY(0).normalize(), -0.028));
  }
}

import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { blobMesh, noise3, type Blob } from "./sdf";

/** Microsoft Rocketbox avatars (MIT). One file per role; all share the Biped skeleton. */
export type Role = "hale" | "assistant" | "guard" | "officer_m" | "officer_f" | "medic" | "elder" | "res_f" | "res_f2" | "res_m" | "res_m2" | "killer";
export type Emotion = "neutral" | "fear" | "angry" | "sad" | "smile" | "surprise";

const urls: Record<string, string> = Object.fromEntries(
  ["anims", "assistant", "elder", "guard", "hale", "killer", "medic", "officer_f", "officer_m", "res_f", "res_f2", "res_m", "res_m2"].map((n) => [`./people/${n}.glb`, `/people/${n}.glb`]),
);
const templates = new Map<string, THREE.Group>();
const clips = new Map<string, THREE.AnimationClip>();
let speeds: Record<string, number> = {};
let animPelvis = 1;
let pending: Promise<void> | null = null;

export function loadPeople(progress: (p: number) => void = () => {}) {
  pending ??= (async () => {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const list = Object.entries(urls);
    let done = 0;
    await Promise.all(list.map(async ([path, url]) => {
      const name = path.slice(path.lastIndexOf("/") + 1, -4);
      try {
        const g = await loader.loadAsync(url);
        if (name === "anims") {
          for (const c of g.animations) clips.set(c.name, c);
          speeds = g.scene.userData.speeds ?? {};
          const t = clips.get("m_idle_neutral_01")?.tracks.find((t) => t.name === "Bip01.position");
          if (t) animPelvis = Math.hypot(t.values[0], t.values[1], t.values[2]);
        } else {
          g.scene.traverse((o) => {
            const m = o as THREE.SkinnedMesh;
            if (!m.isMesh) return;
            const hair = /opacity|glasses/.test((m.material as THREE.Material).name);
            m.castShadow = m.receiveShadow = !hair;
          });
          templates.set(name, g.scene);
        }
      } catch (err) {
        console.error("Character failed to load:", name, err);
      }
      progress(++done / list.length);
    }));
  })();
  return pending;
}

const V = () => new THREE.Vector3();
const Q = () => new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
const tmpA = V(), tmpB = V(), tmpQ = Q(), tmpQ2 = Q(), tmpQ3 = Q();

/** rotate a bone by a world-space delta, on top of whatever the mixer wrote */
export function rotateWorld(bone: THREE.Object3D, delta: THREE.Quaternion) {
  bone.parent!.getWorldQuaternion(tmpQ2);
  tmpQ3.copy(tmpQ2).invert().multiply(delta).multiply(tmpQ2);
  bone.quaternion.premultiply(tmpQ3);
}

export interface Looker {
  root: THREE.Group;
  head(out?: THREE.Vector3): THREE.Vector3;
}

/** Smoothed neck/head (and optionally eye) tracking shared by every rig. */
export class Gaze {
  target: THREE.Vector3 | (() => THREE.Vector3) | null = null;
  /** which way the face points inside the head bone, measured on the bind pose */
  private face = new THREE.Vector3(0, 0, 1);
  private front = 1;
  private delta = Q();
  private saccade = V();
  private saccadeT = 0;

  /** front: +1 if the rig faces +z, -1 if it faces -z */
  bind(root: THREE.Object3D, head: THREE.Object3D, front: 1 | -1) {
    root.updateMatrixWorld(true);
    this.front = front;
    this.face.set(0, 0, front).applyQuaternion(root.getWorldQuaternion(Q())).applyQuaternion(head.getWorldQuaternion(Q()).invert());
  }

  update(dt: number, root: THREE.Object3D, head: THREE.Object3D, neck: THREE.Object3D | undefined, eyes: THREE.Object3D[] = []) {
    root.updateMatrixWorld(true);
    const t = typeof this.target === "function" ? this.target() : this.target;
    const bodyYaw = Math.atan2(root.matrixWorld.elements[8] * this.front, root.matrixWorld.elements[10] * this.front);
    const want = Q();
    let yaw = 0, pitch = 0;
    if (t) {
      head.getWorldPosition(tmpA);
      tmpB.copy(t).sub(tmpA);
      yaw = Math.atan2(tmpB.x, tmpB.z) - bodyYaw;
      yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
      pitch = Math.atan2(tmpB.y - 0.08, Math.hypot(tmpB.x, tmpB.z));
      if (Math.abs(yaw) <= 2.2) { // behind: do not wring the neck
        const cy = bodyYaw + THREE.MathUtils.clamp(yaw, -1.15, 1.15), cp = THREE.MathUtils.clamp(pitch, -0.6, 0.45);
        const dir = V().set(Math.sin(cy) * Math.cos(cp), Math.sin(cp), Math.cos(cy) * Math.cos(cp));
        const now = V().copy(this.face).applyQuaternion(head.getWorldQuaternion(tmpQ)).normalize();
        want.setFromUnitVectors(now, dir);
      } else yaw = pitch = 0;
    }
    this.delta.slerp(want, 1 - Math.exp(-5 * dt));
    const apply = (bone: THREE.Object3D, share: number) => {
      rotateWorld(bone, Q().slerp(this.delta, share));
      bone.updateMatrixWorld(true);
    };
    if (neck) apply(neck, 0.4);
    apply(head, neck ? 0.55 : 0.9);
    if ((this.saccadeT -= dt) <= 0) {
      this.saccadeT = 0.4 + Math.random() * 1.6;
      this.saccade.set((Math.random() - 0.5) * 0.12, (Math.random() - 0.5) * 0.06, 0);
    }
    if (!eyes.length) return;
    const right = V().set(Math.cos(bodyYaw), 0, -Math.sin(bodyYaw));
    const ey = THREE.MathUtils.clamp(yaw, -1, 1) * 0.12 + this.saccade.x;
    const ep = THREE.MathUtils.clamp(pitch, -0.4, 0.4) * 0.1 + this.saccade.y;
    for (const e of eyes) {
      rotateWorld(e, Q().setFromAxisAngle(UP, ey).multiply(tmpQ.setFromAxisAngle(right, -ep)));
      e.updateMatrixWorld(true);
    }
  }
}

const FACE_BONES = ["MJaw", "REyeBlinkTop", "LEyeBlinkTop", "REyeBlinkBottom", "LEyeBlinkBottom", "RInnerEyebrow", "LInnerEyebrow", "ROuterEyebrow", "LOuterEyebrow", "RMouthCorner", "LMouthCorner", "MUpperLip", "REye", "LEye", "Neck", "Head", "Spine2"];

export class Person implements Looker {
  root = new THREE.Group();
  body: THREE.Group;
  speed = 0;
  action: "" | "interact" | "pickup" = "";
  emotion: Emotion = "neutral";
  gaze = new Gaze();
  /** clip held when not walking */
  idle: string;
  readonly female: boolean;
  private mixer: THREE.AnimationMixer;
  private current = "";
  private actions = new Map<string, THREE.AnimationAction>();
  private override: { id: string; left: number } | null = null;
  private bones: Record<string, THREE.Object3D> = {};
  private rest = new Map<THREE.Object3D, { p: THREE.Vector3; q: THREE.Quaternion }>();
  private pelvisScale = 1;
  private talkT = 0;
  private clock = Math.random() * 10;
  private blinkT = 1 + Math.random() * 3;
  private blink = 0;
  private mouth = 0;
  private mood = { brow: 0, inner: 0, corner: 0, open: 0, lid: 0 };
  readonly role: Role;

  constructor(role: Role, idle?: string, onRest?: (p: Person) => void) {
    this.role = role;
    this.female = role === "assistant" || role === "officer_f" || role === "res_f" || role === "res_f2";
    this.idle = idle ?? (this.female ? "f_idle_neutral_01" : "m_idle_neutral_01");
    const src = templates.get(role);
    if (src) this.body = clone(src) as THREE.Group;
    else {
      // visible stand-in if the asset failed: never an invisible actor
      this.body = new THREE.Group();
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 1.2), new THREE.MeshStandardMaterial({ color: 0x555a60 }));
      m.position.y = 0.85;
      this.body.add(m);
    }
    this.root.add(this.body);
    this.body.traverse((o) => {
      const sm = o as THREE.SkinnedMesh;
      if (sm.isSkinnedMesh) sm.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 2);
      if (o.name.startsWith("Bip01_")) this.bones[o.name.slice(6)] = o;
    });
    for (const n of FACE_BONES) {
      const b = this.bones[n];
      if (b) this.rest.set(b, { p: b.position.clone(), q: b.quaternion.clone() });
    }
    const root = this.body.getObjectByName("Bip01");
    if (root && animPelvis > 0.3 && root.position.length() > 0.3) this.pelvisScale = root.position.length() / animPelvis;
    if (this.bones.Head) this.gaze.bind(this.root, this.bones.Head, 1);
    onRest?.(this);
    this.mixer = new THREE.AnimationMixer(this.body);
    this.play(this.idle, 0);
    this.mixer.update(Math.random() * 3);
  }

  private act(id: string) {
    let a = this.actions.get(id);
    if (a) return a;
    const [name, layer] = id.split("@");
    let clip = clips.get(name);
    if (!clip) return null;
    if (layer) {
      const lower = /^Bip01(\.|_Pelvis|_[LR]_(Thigh|Calf|Foot|Toe))/;
      clip = new THREE.AnimationClip(id, clip.duration, clip.tracks.filter((t) => lower.test(t.name) === (layer === "lo")));
    }
    if (Math.abs(this.pelvisScale - 1) > 0.02) {
      clip = clip.clone();
      for (const t of clip.tracks) if (t.name === "Bip01.position") t.values = t.values.map((v: number) => v * this.pelvisScale);
    }
    a = this.mixer.clipAction(clip);
    // gesture clips are trimmed, so ping-pong avoids a visible pop at the seam
    const gait = /walk|run/.test(id);
    a.setLoop(gait ? THREE.LoopRepeat : THREE.LoopPingPong, Infinity);
    this.actions.set(id, a);
    return a;
  }

  private play(id: string, fade = 0.45) {
    if (this.idle.startsWith("m_sit_")) {
      const legs = this.act(this.idle + "@lo");
      if (legs && !legs.isRunning()) legs.play();
      id += "@up";
    }
    if (id === this.current) return;
    const next = this.act(id);
    if (!next) return;
    const prev = this.actions.get(this.current);
    next.reset().play();
    if (prev && fade > 0) next.crossFadeFrom(prev, fade, false);
    else prev?.stop();
    this.current = id;
  }

  /** play a gesture for `sec` seconds, then blend back to idle */
  gesture(id: string, sec = 4) {
    this.override = { id, left: sec };
  }
  talk(sec: number, gesture?: string, emotion?: Emotion) {
    this.talkT = sec;
    if (emotion) this.emotion = emotion;
    if (gesture) this.gesture(gesture, sec);
  }
  /** yaw uses the camera convention: 0 looks toward -z */
  place(x: number, z: number, yaw: number, y = 0) {
    this.root.position.set(x, y, z);
    this.root.rotation.y = yaw + Math.PI;
    return this;
  }
  face(x: number, z: number) {
    this.root.rotation.y = Math.atan2(x - this.root.position.x, z - this.root.position.z);
    return this;
  }
  head(out = V()) {
    const h = this.bones.Head;
    if (!h) return out.copy(this.root.position).setY(1.65);
    this.root.updateMatrixWorld(true);
    return h.getWorldPosition(out).add(tmpB.set(0, 0.07, 0));
  }
  hand(side: "R" | "L") {
    return this.bones[side + "_Hand"];
  }
  bone(name: string) {
    return this.bones[name];
  }

  update(dt: number) {
    this.clock += dt;
    // locomotion chooses the gait and matches the feet to the ground speed
    if (this.speed > 0.05) {
      const g = this.female && this.speed < 2 ? "f_walk_neutral_01" : this.speed > 2.2 ? "m_run_neutral" : this.speed < 0.9 ? "m_walk_slow_01" : "m_walk_neutral_01";
      this.play(g, 0.25);
      const a = this.actions.get(g);
      if (a) a.timeScale = THREE.MathUtils.clamp(this.speed / (speeds[g] || 1.2), 0.5, 1.8);
    } else if (this.override && (this.override.left -= dt) > 0) this.play(this.override.id);
    else if (this.action === "interact") this.play("m_knock_door", 0.2);
    else {
      this.override = null;
      this.play(this.idle);
    }
    for (const [b, r] of this.rest) if (b.name !== "Bip01_Neck" && b.name !== "Bip01_Head" && b.name !== "Bip01_Spine2") { b.position.copy(r.p); b.quaternion.copy(r.q); }
    this.mixer.update(dt);
    const head = this.bones.Head;
    if (!head || !this.root.visible) return;
    const eyes = [this.bones.LEye, this.bones.REye].filter(Boolean);
    this.gaze.update(dt, this.root, head, this.bones.Neck, eyes);
    this.animateFace(dt, head);
  }

  private shift(name: string, x: number, y: number, z: number) {
    const b = this.bones[name];
    if (!b?.parent) return;
    b.parent.getWorldQuaternion(tmpQ2).invert();
    const s = b.parent.getWorldScale(tmpB).x || 1;
    b.position.add(tmpA.set(x, y, z).applyQuaternion(this.root.quaternion).applyQuaternion(tmpQ2).divideScalar(s));
  }

  private animateFace(dt: number, head: THREE.Object3D) {
    if ((this.blinkT -= dt) <= 0) {
      this.blinkT = (this.emotion === "fear" ? 0.8 : 2) + Math.random() * 3;
      this.blink = 0.16;
    }
    this.blink = Math.max(0, this.blink - dt);
    const lid = this.blink > 0 ? Math.sin((this.blink / 0.16) * Math.PI) : 0;
    this.talkT = Math.max(0, this.talkT - dt);
    const t = this.clock;
    // syllable-like envelope with pauses; there is no recorded voice to follow
    const speaking = this.talkT > 0 && Math.sin(t * 1.7) + Math.sin(t * 0.63) > -1.1;
    const want = speaking ? Math.max(0, Math.sin(t * 13.1) * 0.6 + Math.sin(t * 7.3) * 0.5) : 0;
    this.mouth += (want - this.mouth) * Math.min(1, dt * 22);
    const goal = {
      neutral: { brow: 0, inner: 0, corner: 0, open: 0, lid: 0 },
      fear: { brow: 0.006, inner: 0.008, corner: -0.003, open: 0.09, lid: -0.2 },
      angry: { brow: -0.003, inner: -0.008, corner: -0.004, open: 0.02, lid: 0.2 },
      sad: { brow: -0.001, inner: 0.006, corner: -0.006, open: 0, lid: 0.25 },
      smile: { brow: 0.001, inner: 0, corner: 0.006, open: 0.02, lid: 0.1 },
      surprise: { brow: 0.009, inner: 0.008, corner: 0, open: 0.16, lid: -0.25 },
    }[this.emotion];
    for (const k of Object.keys(goal) as (keyof typeof goal)[]) this.mood[k] += (goal[k] - this.mood[k]) * Math.min(1, dt * 6);
    const m = this.mood;
    const jaw = this.bones.MJaw;
    if (jaw) {
      const yaw = this.root.rotation.y;
      rotateWorld(jaw, tmpQ.setFromAxisAngle(tmpA.set(Math.cos(yaw), 0, -Math.sin(yaw)), this.mouth * 0.2 + m.open));
    }
    const close = THREE.MathUtils.clamp(lid + m.lid, -0.3, 1);
    for (const s of ["L", "R"]) {
      this.shift(s + "EyeBlinkTop", 0, -0.0095 * close, 0.001 * Math.max(0, close));
      this.shift(s + "EyeBlinkBottom", 0, 0.002 * close, 0);
      this.shift(s + "InnerEyebrow", 0, m.inner + this.mouth * 0.0015, 0);
      this.shift(s + "OuterEyebrow", 0, m.brow, 0);
      this.shift(s + "MouthCorner", 0, m.corner, 0);
    }
    head.updateMatrixWorld(true);
  }
}

// ---------------------------------------------------------------- the man in the raincoat
export function makeKiller() {
  const p = new Person("killer", "m_idle_breathe_01", dressKiller);
  p.root.scale.setScalar(1.08);
  return p;
}
/** what the costume needs from a rig: shared by the Chapter 2 NPC and the Chapter 3 actor */
export interface KillerRig { body: THREE.Object3D; root: THREE.Object3D; bone(name: string): THREE.Object3D | undefined }
/**
 * THE canonical killer costume. Runs while the rig is still in its bind (A) pose.
 * Chapter 3 passes `mask: "belt"`: same coat, hood and pipe, the porcelain mask taken off and hung at his hip.
 */
export function dressKiller(p: KillerRig, o: { mask?: "face" | "belt"; cloth?: THREE.Texture } = {}) {
  p.body.traverse((o) => {
    const sm = o as THREE.SkinnedMesh;
    if (!sm.isSkinnedMesh) return;
    const c = (sm.material as THREE.MeshStandardMaterial).clone();
    c.color.set(c.name.includes("head") ? 0x8a827c : 0x2a2c2a);
    sm.material = c;
  });
  let skin: THREE.SkinnedMesh | undefined;
  p.body.traverse((o) => { if (!skin && (o as THREE.SkinnedMesh).isSkinnedMesh) skin = o as THREE.SkinnedMesh; });
  if (!skin) return;
  p.body.updateMatrixWorld(true);
  // coat modelled around the pose the rig is in right now, and bound to it
  const bones = skin.skeleton.bones;
  const at = (n: string) => {
    const i = bones.findIndex((b) => b.name === "Bip01_" + n);
    return { i, p: V().setFromMatrixPosition(bones[i].matrixWorld) };
  };
  const blobs: Blob[] = [];
  const cap = (a: { i: number; p: THREE.Vector3 }, b: { p: THREE.Vector3 }, ra: number, rb: number) => blobs.push({ a: a.p, b: b.p, ra, rb, bone: a.i });
  const pelvis = at("Pelvis"), spine = at("Spine1"), chest = at("Spine2"), neck = at("Neck"), head = at("Head");
  cap(pelvis, spine, 0.18, 0.17);
  cap(spine, chest, 0.17, 0.2);
  cap(chest, neck, 0.2, 0.09);
  for (const s of ["L", "R"]) {
    const cl = at(s + "_Clavicle"), up = at(s + "_UpperArm"), fore = at(s + "_Forearm"), hand = at(s + "_Hand");
    cap(cl, up, 0.13, 0.11);
    cap(up, fore, 0.095, 0.075);
    cap(fore, hand, 0.075, 0.062);
    const thigh = at(s + "_Thigh"), calf = at(s + "_Calf"), foot = at(s + "_Foot");
    cap(thigh, { p: calf.p }, 0.135, 0.13);
    cap(calf, { p: calf.p.clone().lerp(foot.p, 0.45) }, 0.13, 0.115);
  }
  // hood with a deep opening, leaving the face in its own shadow
  const c = head.p.clone().add(new THREE.Vector3(0, 0.09, -0.005));
  blobs.push({ a: c, b: c.clone().add(new THREE.Vector3(0, 0.03, -0.04)), ra: 0.165, rb: 0.13, bone: head.i });
  cap(neck, { p: head.p }, 0.1, 0.12);
  blobs.push({ a: c.clone().add(new THREE.Vector3(0, -0.03, 0.03)), b: c.clone().add(new THREE.Vector3(0, -0.02, 0.25)), ra: 0.105, rb: 0.15, bone: head.i, cut: true });
  const tone = new THREE.Color();
  const geo = blobMesh(blobs, 0.024, 0.07, (q) => tone.set(0x0f1611).multiplyScalar(0.7 + noise3(q.x * 9, q.y * 3, q.z * 9) * 0.7), 0.012);
  // heavy wet cloth: vertical drape folds plus creases, pushed along the surface normal
  const gp = geo.attributes.position, gn = geo.attributes.normal;
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i), y = gp.getY(i), z = gp.getZ(i);
    const drape = Math.sin(Math.atan2(x, z) * 17 + Math.sin(y * 5) * 1.6) * 0.019 * THREE.MathUtils.clamp((1.3 - y) * 1.6, 0, 1);
    const crease = (noise3(x * 14, y * 34, z * 14) - 0.5) * 0.028 * (y < 1.5 ? 1 : 0.2);
    gp.setXYZ(i, x + gn.getX(i) * (drape + crease), y + gn.getY(i) * (drape + crease), z + gn.getZ(i) * (drape + crease));
  }
  geo.computeVertexNormals();
  const coatMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.76, clearcoat: 0.12, clearcoatRoughness: 0.3, envMapIntensity: 0.45, specularIntensity: 0.55, side: THREE.DoubleSide });
  let material: THREE.Material = coatMat;
  if (o.cloth) {
    // same cut and colour, matte woven cloth: cylindrical UVs carry the weave's normal map
    const uv = new Float32Array(gp.count * 2);
    for (let i = 0; i < gp.count; i++) uv.set([(Math.atan2(gp.getX(i), gp.getZ(i)) / Math.PI) * 3, gp.getY(i) * 3.2], i * 2);
    geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    coatMat.dispose();
    material = new THREE.MeshStandardMaterial({ vertexColors: true, color: 0x8a8a8a, roughness: 0.97, normalMap: o.cloth, normalScale: new THREE.Vector2(1.6, 1.6), envMapIntensity: 0.2, side: THREE.DoubleSide });
  }
  const coat = new THREE.SkinnedMesh(geo, material);
  coat.castShadow = true;
  coat.frustumCulled = false;
  p.body.add(coat);
  coat.updateMatrixWorld(true);
  coat.bind(new THREE.Skeleton(bones, bones.map((b) => b.matrixWorld.clone().invert())), coat.matrixWorld);

  // cracked porcelain mask and a length of pipe
  const attach = (bone: string, mesh: THREE.Object3D, world: THREE.Vector3) => {
    const b = p.bone(bone);
    if (!b) return;
    mesh.position.copy(world);
    p.root.add(mesh);
    p.root.updateMatrixWorld(true);
    b.attach(mesh);
  };
  const strap = new THREE.MeshStandardMaterial({ color: 0x17110c, roughness: 0.55, metalness: 0.15 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x8c8674, roughness: 0.35, metalness: 0.9 });
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.192, 0.018, 8, 36).rotateX(Math.PI / 2), strap);
  belt.scale.set(1, 1.6, 0.86);
  attach("Spine", belt, pelvis.p.clone().add(new THREE.Vector3(0, 0.1, 0)));
  const buckle = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.008, 6, 4), metal);
  attach("Spine", buckle, pelvis.p.clone().add(new THREE.Vector3(0, 0.1, 0.18)));
  for (let i = 0; i < 4; i++) attach(i < 2 ? "Spine2" : "Spine1", new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), metal), new THREE.Vector3(0.025, chest.p.y + 0.12 - i * 0.09, chest.p.z + 0.198));

  const tex = document.createElement("canvas");
  tex.width = tex.height = 256;
  const g = tex.getContext("2d")!;
  g.fillStyle = "#cfc8b6";
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(70,45,25,${Math.random() * 0.14})`; g.fillRect(Math.random() * 256, Math.random() * 256, 3 + Math.random() * 5, 3); }
  g.strokeStyle = "rgba(25,15,10,.8)";
  for (let i = 0; i < 6; i++) {
    g.beginPath();
    let x = 40 + Math.random() * 180, y = i % 2 ? 0 : 60;
    g.moveTo(x, y);
    for (let k = 0; k < 8; k++) g.lineTo((x += Math.random() * 30 - 15), (y += Math.random() * 24));
    g.stroke();
  }
  // a mouth sewn shut
  g.strokeStyle = "#2a0d0a";
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(94, 182);
  g.quadraticCurveTo(128, 170, 164, 186);
  g.stroke();
  g.lineWidth = 2;
  for (let x = 100; x < 162; x += 9) { g.beginPath(); g.moveTo(x, 168); g.lineTo(x + 3, 190); g.stroke(); }
  const map = new THREE.CanvasTexture(tex);
  map.colorSpace = THREE.SRGBColorSpace;
  // the hemisphere's u = 0.5 meridian faces +z
  const shell = new THREE.SphereGeometry(0.1, 24, 20, 0, Math.PI);
  const sp = shell.attributes.position;
  for (let i = 0; i < sp.count; i++) if (sp.getY(i) < 0) sp.setX(i, sp.getX(i) * (1 + sp.getY(i) * 3.2));
  shell.computeVertexNormals();
  const mask = new THREE.Group();
  const face = new THREE.Mesh(shell, new THREE.MeshPhysicalMaterial({ map, roughness: 0.32, clearcoat: 0.6, side: THREE.DoubleSide }));
  face.scale.set(0.82, 1.2, 0.62);
  mask.add(face);
  const hole = new THREE.MeshBasicMaterial({ color: 0x000000 });
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 8), hole);
    eye.scale.set(1.3, s < 0 ? 0.55 : 0.8, 0.4);
    eye.position.set(s * 0.03, 0.022, 0.058);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.0028, 6, 6), new THREE.MeshBasicMaterial({ color: 0x9a9a88 }));
    glint.position.set(s * 0.028, 0.022, 0.066);
    mask.add(eye, glint);
  }
  if (o.mask === "belt") {
    mask.scale.setScalar(0.85);
    mask.rotation.set(0.12, 1.25, 0.2);
    attach("Pelvis", mask, pelvis.p.clone().add(new THREE.Vector3(0.235, -0.04, 0.05)));
  } else attach("Head", mask, head.p.clone().add(new THREE.Vector3(0, 0.065, 0.105)));
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.8, 10), new THREE.MeshStandardMaterial({ color: 0x4a3426, metalness: 0.85, roughness: 0.45 }));
  pipe.name = "killer_pipe";
  const hand = at("R_Hand");
  attach("R_Hand", pipe, hand.p.clone().add(new THREE.Vector3(0, -0.06, 0.02)));
  if (pipe.parent) pipe.rotateZ(0.5);
}

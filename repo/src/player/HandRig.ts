import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
const rightUrl = "/assets/right.glb";
const leftUrl = "/assets/left.glb";
import { canvasTex } from "../world/Materials";
import { Flashlight } from "./Flashlight";
import { HandPose, poseFor, emptyRightPose, idlePose, ACTIONS } from "./HandAnimations";
import type { EquipState } from "./equipment";
import type { HandAction } from "../interactions/Interactable";

const CHAINS = [
  ["thumb-metacarpal", "thumb-phalanx-proximal", "thumb-phalanx-distal", "thumb-tip"],
  ...["index", "middle", "ring", "pinky"].map((f) => [`${f}-finger-metacarpal`, `${f}-finger-phalanx-proximal`, `${f}-finger-phalanx-intermediate`, `${f}-finger-phalanx-distal`, `${f}-finger-tip`]),
];

function skinTexture() {
  const t = canvasTex(512, 512, (g) => {
    g.fillStyle = "#bd9c8c";
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 26000; i++) {
      const r = Math.random();
      g.fillStyle = r < 0.45 ? "rgba(120,62,48,.16)" : r < 0.8 ? "rgba(235,196,170,.18)" : "rgba(80,45,35,.14)";
      g.fillRect(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 2.4, 1 + Math.random() * 2.4);
    }
    // creases
    for (let i = 0; i < 420; i++) {
      g.strokeStyle = "rgba(96,52,40,.2)";
      g.lineWidth = 0.7;
      const x = Math.random() * 512, y = Math.random() * 512;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + 8, y + (Math.random() - 0.5) * 8, x + 8 + Math.random() * 18, y + (Math.random() - 0.5) * 6);
      g.stroke();
    }
    // grime smudges and a few small scratches
    for (let i = 0; i < 46; i++) {
      const x = Math.random() * 512, y = Math.random() * 512, r = 8 + Math.random() * 30;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, "rgba(52,38,28,.3)");
      gr.addColorStop(1, "rgba(52,38,28,0)");
      g.fillStyle = gr;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 14; i++) {
      g.strokeStyle = "rgba(120,30,24,.5)";
      g.lineWidth = 1.3;
      const x = Math.random() * 512, y = Math.random() * 512;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 14, y + 6 * Math.random());
      g.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

class Hand {
  root = new THREE.Group(); // wrist pose in camera space
  arm = new THREE.Group();
  private joints: { bone: THREE.Object3D; rest: THREE.Quaternion; finger: number; seg: number }[] = [];
  pose: HandPose;
  private curl = [0, 0, 0, 0, 0];
  private side: number;

  constructor(side: 1 | -1) {
    this.side = side;
    this.pose = idlePose(side);
  }

  async load(url: string, skin: THREE.Texture) {
    const gltf = await new GLTFLoader().loadAsync(url);
    const scene = gltf.scene;
    let mesh!: THREE.SkinnedMesh;
    scene.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) mesh = o as THREE.SkinnedMesh; });
    scene.updateMatrixWorld(true);
    const wrist = scene.getObjectByName("wrist")!;
    // make the wrist frame the hand's origin: fingers along -Z, back of hand +Y
    scene.applyMatrix4(wrist.matrixWorld.clone().invert());
    scene.updateMatrixWorld(true);
    for (const chain of CHAINS) {
      let parent: THREE.Object3D = wrist;
      for (const n of chain) {
        const bone = scene.getObjectByName(n)!;
        parent.attach(bone);
        parent = bone;
      }
    }
    scene.updateMatrixWorld(true);

    // vertex shading: flushed knuckles and fingertips, darker nail beds and wrist dirt
    const pos = mesh.geometry.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const v = new THREE.Vector3();
    const spots: [THREE.Vector3, number, number][] = [];
    for (const chain of CHAINS)
      chain.forEach((n, i) => {
        const p = scene.getObjectByName(n)!.getWorldPosition(new THREE.Vector3());
        if (i === chain.length - 1) spots.push([p, 0.016, 0.8]);
        else if (i > 0) spots.push([p, 0.014, 1]);
      });
    for (let i = 0; i < pos.count; i++) {
      mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
      let red = 0;
      for (const [p, r, k] of spots) red = Math.max(red, k * Math.max(0, 1 - v.distanceTo(p) / r));
      const dorsal = v.y > 0 ? 1 : 0;
      red *= 0.5 + dorsal * 0.5;
      const n = 0.93 + 0.1 * Math.sin(v.x * 420) * Math.sin(v.z * 310) + (dorsal ? -0.04 : 0.06);
      colors.set([n, n * (1 - red * 0.2), n * (1 - red * 0.22)], i * 3);
    }
    mesh.geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    mesh.material = new THREE.MeshStandardMaterial({ bumpMap: skin, bumpScale: 1.4, color: 0x26221f, roughness: 0.82 });
    mesh.frustumCulled = false;

    // nails seated on the dorsal side of each distal phalanx
    const nailMat = new THREE.MeshStandardMaterial({ visible: false });
    const edgeMat = new THREE.MeshStandardMaterial({ visible: false });
    CHAINS.forEach((chain, f) => {
      const distal = scene.getObjectByName(chain[chain.length - 2])!;
      const tip = scene.getObjectByName(chain[chain.length - 1])!;
      const inv = distal.matrixWorld.clone().invert();
      const tp = tip.position.clone();
      const len = tp.length();
      let top = 0.006;
      for (let i = 0; i < pos.count; i++) {
        mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld).applyMatrix4(inv);
        if (Math.abs(v.x) < 0.006 && v.z > -len * 1.05 && v.z < -len * 0.3 && v.y < 0.014) top = Math.max(top, v.y);
      }
      const wide = f === 0 ? 1.3 : f === 4 ? 0.82 : 1;
      const nail = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), nailMat);
      nail.scale.set(0.0052 * wide, 0.0018, 0.0082);
      nail.position.set(0, top - 0.0008, -len * 0.66);
      const edge = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), edgeMat);
      edge.scale.set(0.0042 * wide, 0.0012, 0.0022);
      edge.position.set(0, top - 0.0009, -len * 0.66 - 0.007);
      distal.add(nail, edge);
    });

    CHAINS.forEach((chain, finger) => {
      const start = finger === 0 ? 0 : 1; // long fingers keep a rigid metacarpal
      for (let i = start; i < chain.length - 1; i++) {
        const bone = scene.getObjectByName(chain[i])!;
        this.joints.push({ bone, rest: bone.quaternion.clone(), finger, seg: i - start });
      }
    });
    this.root.add(scene);
    this.buildArm(skin);
  }

  private buildArm(skin: THREE.Texture) {
    const tube = (profile: [number, number][], mat: THREE.Material, folds = 0, sx = 1, sy = 1) => {
      const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 22);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x);
        const k = 1 + folds * (Math.sin(y * 92 + a * 2) * 0.6 + Math.sin(y * 47 - a * 3) * 0.4);
        p.setXYZ(i, x * k * sx, y, z * k * sy);
      }
      g.computeVertexNormals();
      g.rotateX(Math.PI / 2); // lathe axis → +Z (towards the elbow)
      const m = new THREE.Mesh(g, mat);
      m.frustumCulled = false;
      this.arm.add(m);
      return m;
    };
    const armSkin = new THREE.MeshStandardMaterial({ bumpMap: skin, bumpScale: 1.4, color: 0x26221f, roughness: 0.82 });
    tube([[0.0255, -0.012], [0.0275, 0.012], [0.029, 0.05], [0.035, 0.1], [0.039, 0.15]], armSkin, 0, 1.14, 0.82);
    const cloth = canvasTex(256, 256, (g) => {
      g.fillStyle = "#59391f";
      g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 256; i += 3) {
        g.fillStyle = "rgba(0,0,0,.28)";
        g.fillRect(i, 0, 1, 256);
        g.fillRect(0, i, 256, 1);
      }
      for (let i = 0; i < 900; i++) {
        g.fillStyle = `rgba(150,130,100,${Math.random() * 0.12})`;
        g.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
      }
    });
    cloth.wrapS = cloth.wrapT = THREE.RepeatWrapping;
    cloth.repeat.set(3, 3);
    const jacket = new THREE.MeshStandardMaterial({ map: cloth, bumpMap: cloth, bumpScale: 1.5, roughness: 0.95, side: THREE.DoubleSide });
    tube([[0.036, 0.085], [0.043, 0.09], [0.043, 0.115], [0.039, 0.122], [0.046, 0.15], [0.052, 0.22], [0.057, 0.3], [0.068, 0.45], [0.072, 0.62]], jacket, 0.07, 1.1, 0.95);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.043, 0.006, 8, 24), jacket);
    cuff.position.z = 0.092;
    cuff.scale.set(1.1, 0.95, 1);
    this.arm.add(cuff);
  }

  apply(dt: number, target: HandPose, rate: number) {
    const k = 1 - Math.exp(-rate * dt);
    this.pose.p.lerp(target.p, k);
    this.pose.q.slerp(target.q, k);
    this.pose.elbow.lerp(target.elbow, k);
    this.root.position.copy(this.pose.p);
    this.root.quaternion.copy(this.pose.q);
    for (let i = 0; i < 5; i++) this.curl[i] += (target.curl[i] - this.curl[i]) * k;
    const q = new THREE.Quaternion(), e = new THREE.Euler();
    for (const j of this.joints) {
      const c = this.curl[j.finger];
      if (j.finger === 0) {
        // thumb: oppose at the base, flex at the two outer joints
        if (j.seg === 0) e.set(-c * 0.25, -this.side * c * 0.3, 0);
        else e.set(-c * (j.seg === 1 ? 0.65 : 0.9), 0, 0);
      } else {
        const max = j.seg === 0 ? 1.35 : j.seg === 1 ? 1.55 : 1.0;
        e.set(-c * max, j.seg === 0 ? (j.finger - 2.5) * -0.05 * target.spread : 0, 0);
      }
      j.bone.quaternion.copy(j.rest).multiply(q.setFromEuler(e));
    }
    this.arm.position.copy(this.pose.p);
    const dir = this.pose.elbow.clone().sub(this.pose.p).normalize();
    this.arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
  }
}

/** Viewmodel: two skinned hands in camera space, rendered in their own pass so they never clip walls. */
export class HandRig {
  scene = new THREE.Scene();
  rig = new THREE.Group();
  flashlight = new Flashlight();
  private right: Hand;
  private left: Hand;
  private skin = skinTexture();
  private action: { name: HandAction; t: number; dur: number; contact: number; target?: THREE.Vector3; onContact?: () => void; fired: boolean; onEnd?: () => void } | null = null;
  private time = 0;
  private bob = 0;
  private hemi = new THREE.HemisphereLight(0x8fa4b0, 0x2a2018, 0.45);
  private spill = new THREE.PointLight(0xfff0d8, 0.12, 1.5, 2);
  private key = new THREE.DirectionalLight(0xbcd0ff, 0.35);
  ready = false;
  /** set by the chapter from its inventory; Chapter 1 starts with the torch as her own gear */
  torch: EquipState = "equipped";
  private draw = 1;
  private kick = 0;

  constructor() {
    this.right = new Hand(1);
    this.left = new Hand(-1);
    this.rig.add(this.right.root, this.right.arm, this.left.root, this.left.arm);
    this.spill.position.set(-0.06, 0.02, -0.3);
    this.key.position.set(-0.5, 1, 0.2);
    this.key.target.position.set(0, 0, -0.5);
    this.rig.add(this.spill, this.key, this.key.target);
    this.scene.add(this.rig, this.hemi);
  }

  async load() {
    await Promise.all([this.right.load(rightUrl, this.skin), this.left.load(leftUrl, this.skin)]);
    this.flashlight.attachTo(this.right.root);
    this.ready = true;
  }

  /** jump straight to the current equipment state (load, respawn, chapter jump) */
  snapTorch() {
    this.draw = this.torch === "equipped" ? 1 : 0;
    this.flashlight.visible = this.draw > 0.3;
  }
  /** the thumb pressing the switch */
  clickTorch() {
    if (this.torch === "equipped") this.kick = 1;
  }

  get busy() {
    return !!this.action;
  }
  get current() {
    return this.action?.name ?? "none";
  }

  /** Starts an animation. onContact fires at the frame the fingers touch the object. */
  play(name: HandAction, o: { target?: THREE.Vector3; onContact?: () => void; onEnd?: () => void } = {}) {
    const def = ACTIONS[name];
    if (this.action?.onContact && !this.action.fired) this.action.onContact();
    this.action = { name, t: 0, dur: def.dur, contact: def.contact, fired: false, ...o };
  }

  stop() {
    this.action = null;
  }

  update(dt: number, camera: THREE.Camera, s: { speed: number; running: boolean; stepPhase: number; lampColor: THREE.Color; lampLevel: number; reduce: boolean }) {
    this.time += dt;
    this.rig.position.copy(camera.position);
    this.rig.quaternion.copy(camera.quaternion);
    this.rig.updateMatrixWorld(true);
    let local: THREE.Vector3 | undefined;
    let progress = 0;
    const a = this.action;
    if (a) {
      a.t += dt;
      progress = Math.min(1, a.t / a.dur);
      if (a.target) local = camera.worldToLocal(a.target.clone());
      if (!a.fired && progress >= a.contact) {
        a.fired = true;
        a.onContact?.();
      }
    }
    const [r, l] = poseFor(a?.name ?? "none", progress, local, this.time);
    // walk / run arm swing tied to footstep phase
    this.bob += (Math.min(1, s.speed / 2.4) - this.bob) * Math.min(1, dt * 6);
    const amp = this.bob * (s.reduce ? 0.4 : 1) * (s.running ? 2.4 : 1);
    const sw = Math.sin(s.stepPhase), sw2 = Math.abs(Math.cos(s.stepPhase));
    if (!a) {
      r.p.x += sw * 0.008 * amp;
      r.p.y += (sw2 - 0.6) * 0.012 * amp;
      l.p.x += sw * 0.008 * amp;
      l.p.y -= (sw2 - 0.6) * 0.012 * amp;
      l.p.z += sw * (s.running ? 0.09 : 0.02) * this.bob;
      r.p.z -= sw * (s.running ? 0.045 : 0.012) * this.bob;
      if (s.running) {
        l.p.y += 0.09 * this.bob;
        l.curl = l.curl.map((c) => Math.max(c, 0.65 * this.bob));
      }
    }
    // equipment: the torch rises into the hand when drawn and drops out of view when put away
    if (this.torch === "none") this.draw = 0;
    else this.draw = THREE.MathUtils.clamp(this.draw + (this.torch === "equipped" ? dt : -dt) * 2.6, 0, 1);
    if (this.draw < 1 && (!a || ["reach", "pickup", "door", "drawer"].includes(a.name))) {
      const empty = emptyRightPose(), k = THREE.MathUtils.smoothstep(this.draw, 0, 1);
      // while the torch is on its way the wrist is already turned to the grip, just lower
      if (this.torch === "none") {
        r.p.copy(empty.p);
        r.q.copy(empty.q);
        r.curl = empty.curl;
        r.elbow.copy(empty.elbow);
      } else {
        r.p.lerp(empty.p, 1 - k);
        r.q.slerp(empty.q, 1 - k);
        r.curl = r.curl.map((c, i) => THREE.MathUtils.lerp(empty.curl[i], c, k));
      }
    }
    this.kick = Math.max(0, this.kick - dt * 6);
    r.p.y -= Math.sin(this.kick * Math.PI) * 0.012;
    r.p.z += Math.sin(this.kick * Math.PI) * 0.01;
    const rate = a ? 12 : 9;
    this.right.apply(dt, r, rate);
    this.left.apply(dt, l, rate);
    this.flashlight.visible = this.draw > 0.3 && (!a || !["climb", "fall", "death", "brace", "valve"].includes(a.name));
    this.spill.intensity = this.flashlight.on && this.torch !== "none" ? 0.16 * this.flashlight.level : 0.01;
    this.key.color.copy(s.lampColor);
    this.key.intensity = 0.15 + s.lampLevel * 0.8;
    this.hemi.intensity = 0.3 + s.lampLevel * 0.3;
    if (a && progress >= 1) {
      this.action = null;
      a.onEnd?.();
    }
  }
}

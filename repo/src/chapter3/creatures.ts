/**
 * The five creatures and the Warden. Each is built on a real human skeleton and skin mesh:
 * vertex-level anatomical deformation, reworked skin/cloth textures, added hard parts, and IK locomotion.
 */
import * as THREE from "three";
import { Actor, V, rotateWorld, solveIK } from "./actor";
import { noise3 } from "../chapter2/sdf";
import { pbr } from "./kit";

export type Kind = "listener" | "crawler" | "imitator" | "husk" | "drowner" | "warden";

interface Skin { tint: [number, number, number]; desat: number; blotch: string; rough: number; veins: number; seed: number }
const SKINS: Record<Kind, Skin> = {
  listener: { tint: [150, 128, 118], desat: 0.9, blotch: "62,14,12", rough: 0.55, veins: 130, seed: 3 },
  crawler: { tint: [105, 96, 90], desat: 0.92, blotch: "12,8,6", rough: 0.45, veins: 60, seed: 11 },
  imitator: { tint: [134, 134, 130], desat: 0.9, blotch: "48,28,40", rough: 0.58, veins: 50, seed: 23 },
  husk: { tint: [88, 72, 68], desat: 0.9, blotch: "70,14,8", rough: 0.72, veins: 170, seed: 31 },
  drowner: { tint: [110, 148, 150], desat: 0.9, blotch: "10,36,34", rough: 0.16, veins: 120, seed: 47 },
  warden: { tint: [66, 56, 54], desat: 0.95, blotch: "34,4,4", rough: 0.74, veins: 120, seed: 59 },
};

/** repaint the original texture: keeps the real anatomy and fabric weave, changes what it is made of */
function repaint(src: THREE.Texture, s: Skin) {
  const img = src.image as CanvasImageSource & { width: number; height: number };
  const c = document.createElement("canvas");
  c.width = img.width;
  c.height = img.height;
  const g = c.getContext("2d")!;
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = "saturation";
  g.fillStyle = `rgba(128,128,128,${s.desat})`;
  g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = "multiply";
  g.fillStyle = `rgb(${s.tint.join(",")})`;
  g.fillRect(0, 0, c.width, c.height);
  let r = s.seed;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  g.globalCompositeOperation = "source-over";
  for (let i = 0; i < 420; i++) {
    const x = rnd() * c.width, y = rnd() * c.height, rad = 4 + rnd() * rnd() * c.width * 0.11;
    const grad = g.createRadialGradient(x, y, 0, x, y, rad);
    grad.addColorStop(0, `rgba(${s.blotch},${0.25 + rnd() * 0.55})`);
    grad.addColorStop(1, `rgba(${s.blotch},0)`);
    g.fillStyle = grad;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  g.lineCap = "round";
  for (let i = 0; i < s.veins; i++) {
    let x = rnd() * c.width, y = rnd() * c.height, a = rnd() * 7;
    for (let k = 0; k < 16; k++) {
      g.strokeStyle = `rgba(40,14,34,${0.6 * (1 - k / 16)})`;
      g.lineWidth = Math.max(0.6, 3 * (1 - k / 16));
      g.beginPath();
      g.moveTo(x, y);
      a += (rnd() - 0.5) * 1.2;
      x += Math.cos(a) * 7;
      y += Math.sin(a) * 7;
      g.lineTo(x, y);
      g.stroke();
    }
  }
  const t = src.clone();
  t.source = new THREE.Source(c);
  t.needsUpdate = true;
  return t;
}

type Displace = (bone: string, p: THREE.Vector3, noise: number) => number;
const torso = (b: string) => /Spine|Pelvis|Clavicle/.test(b);
const limb = (b: string) => /Arm|Forearm|Thigh|Calf/.test(b);
const ribs = (p: THREE.Vector3) => Math.pow(Math.max(0, Math.sin(p.y * 105)), 3);
/** metres along the surface normal, from the dominant bone and position in the bind pose */
const SHAPE: Record<Kind, Displace> = {
  listener: (b, p, n) => (torso(b) ? -0.012 + ribs(p) * 0.012 + (b.includes("Spine2") ? n * 0.02 : 0) : limb(b) ? -0.014 + n * 0.006 : /Head/.test(b) ? n * 0.005 : 0),
  crawler: (b, p, n) => (torso(b) ? -0.024 + ribs(p) * 0.018 : limb(b) ? -0.019 + Math.max(0, n) * 0.018 : 0),
  imitator: (b, _p, n) => (limb(b) ? -0.008 : /Head/.test(b) ? n * 0.006 : 0),
  husk: (b, p, n) => (torso(b) ? 0.09 + n * 0.08 + (p.x > 0 ? 0.045 : 0) : limb(b) ? 0.045 + n * 0.045 : /Neck/.test(b) ? 0.045 + n * 0.03 : /Head/.test(b) ? n * 0.02 : 0),
  drowner: (b, _p, n) => (torso(b) ? 0.02 + n * 0.035 : limb(b) ? -0.004 + n * 0.014 : /Head/.test(b) ? 0.006 + n * 0.008 : 0),
  warden: (b, p, n) => (torso(b) ? 0.065 + ribs(p) * 0.008 + n * 0.04 : /^L_(UpperArm|Forearm)/.test(b) ? 0.055 + n * 0.045 : /Thigh|Calf/.test(b) ? 0.028 + n * 0.02 : /Neck/.test(b) ? 0.04 : /Head/.test(b) ? n * 0.008 : 0),
};

function mutate(actor: Actor, kind: Kind, owned: { dispose(): void }[]) {
  const skin = SKINS[kind];
  actor.body.updateMatrixWorld(true);
  const textures = new Map<THREE.Texture, THREE.Texture>();
  actor.body.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh;
    if (!mesh.isSkinnedMesh) return;
    const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
    if (mat.map) {
      let t = textures.get(mat.map);
      if (!t) { t = repaint(mat.map, skin); textures.set(mat.map, t); owned.push(t); }
      mat.map = t;
    }
    mat.roughness = skin.rough;
    mesh.material = mat;
    owned.push(mat);
    // hair would give a creature a hairdo
    if (kind === "warden") mat.color.set(0x8a7e7a);
    if (/opacity/.test(mat.name) && kind !== "drowner" && kind !== "imitator") mesh.visible = false;

    const geo = mesh.geometry.clone();
    mesh.geometry = geo;
    owned.push(geo);
    const pos = geo.getAttribute("position"), nor = geo.getAttribute("normal");
    const idx = geo.getAttribute("skinIndex"), wt = geo.getAttribute("skinWeight");
    if (!pos || !nor || !idx || !wt) return;
    const out = new Float32Array(pos.count * 3);
    const p = V(), n = V(), world = V();
    // vertices are quantised: measure how many vertex units make one metre once skinned
    const skinned = (i: number) => mesh.applyBoneTransform(i, V().fromBufferAttribute(pos, i)).applyMatrix4(mesh.matrixWorld);
    const far = Math.floor(pos.count / 2);
    const perMetre = V().fromBufferAttribute(pos, 0).distanceTo(V().fromBufferAttribute(pos, far)) / Math.max(1e-4, skinned(0).distanceTo(skinned(far)));
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i);
      n.fromBufferAttribute(nor, i).normalize();
      world.copy(skinned(i));
      let best = 0, bone = 0;
      for (let k = 0; k < 4; k++) if (wt.getComponent(i, k) > best) { best = wt.getComponent(i, k); bone = idx.getComponent(i, k); }
      const name = mesh.skeleton.bones[bone]?.name.slice(6) ?? "";
      // two octaves: broad swellings plus knotted tissue, so nothing reads as smooth rubber
      const lumps = noise3(world.x * 9 + skin.seed, world.y * 9, world.z * 9) * 2 - 1;
      const knots = noise3(world.x * 31, world.y * 31 + skin.seed, world.z * 31) * 2 - 1;
      const d = SHAPE[kind](name, world, lumps) + (/Head|Hand|Foot|Finger|Toe/.test(name) || kind === "imitator" ? 0 : knots * (kind === "husk" || kind === "warden" ? 0.016 : 0.005));
      p.addScaledVector(n, d * best * perMetre);
      out.set([p.x, p.y, p.z], i * 3);
    }
    geo.setAttribute("position", new THREE.BufferAttribute(out, 3));
    // the source normals are quantised and interleaved: recompute into a fresh float attribute, and never
    // leave a zero normal behind (it becomes NaN in the shader and bloom smears it over the whole frame)
    geo.deleteAttribute("normal");
    geo.computeVertexNormals();
    const fixed = geo.getAttribute("normal");
    for (let i = 0; i < fixed.count; i++) if (fixed.getX(i) === 0 && fixed.getY(i) === 0 && fixed.getZ(i) === 0) fixed.setXYZ(i, 0, 1, 0);
    geo.computeBoundingSphere();
  });
}

/** long thin membrane ears / gill fans with visible ribs */
function fan(radius: number, spread: number, mat: THREE.Material) {
  const seg = 24, rings = 6, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let r = 0; r <= rings; r++)
    for (let s = 0; s <= seg; s++) {
      const a = (s / seg - 0.5) * spread, k = r / rings;
      const rib = Math.pow(Math.abs(Math.cos(s * Math.PI / 4)), 6);
      const len = radius * (0.72 + 0.28 * rib) * k;
      pos.push(Math.cos(a) * len, Math.sin(a) * len, rib * 0.014 * k - k * k * 0.035);
      uv.push(s / seg, k);
    }
  for (let r = 0; r < rings; r++)
    for (let s = 0; s < seg; s++) {
      const a = r * (seg + 1) + s, b = a + seg + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}

export class Creature {
  readonly kind: Kind;
  readonly actor: Actor;
  root: THREE.Group;
  speed = 0;
  /** 0 idle, 1 alert, 2 attacking: drives posture */
  mood = 0;
  attackT = -1;
  /** crawler only: hanging from the ceiling at this height */
  ceiling = 0;
  /** drowner only: 0 submerged .. 1 fully risen */
  rise = 0;
  private t = Math.random() * 9;
  private owned: { dispose(): void }[] = [];
  private feet: { pos: THREE.Vector3; from: THREE.Vector3; to: THREE.Vector3; k: number }[] = [];
  private mech: { shoulder: THREE.Object3D; upper: THREE.Mesh; fore: THREE.Mesh; rodA: THREE.Mesh; rodB: THREE.Mesh; elbow: THREE.Mesh; claw: THREE.Group } | null = null;
  private lamp: THREE.Mesh | null = null;
  private stepPhase = 0;
  /** called once per footfall, for thuds and camera shake */
  onStep: () => void = () => {};

  constructor(kind: Kind) {
    this.kind = kind;
    this.actor = new Actor("host", kind === "imitator" ? "m_idle_neutral_01" : kind === "warden" ? "m_idle_breathe_01" : "m_idle_look_around_01");
    this.root = this.actor.root;
    mutate(this.actor, kind, this.owned);
    this.actor.face.set(kind === "imitator" ? "smile+shock" : kind === "husk" || kind === "warden" ? "pain+angry" : "pain", kind === "listener" ? 0.7 : 1);
    this.build();
  }

  private scaleBone(name: string, x: number, y = 1, z = 1) {
    this.actor.bones[name]?.scale.set(x, y, z);
  }
  /** attach a part to a bone while keeping the world transform it was modelled with */
  private stick(bone: string, part: THREE.Object3D, at: THREE.Vector3) {
    const b = this.actor.bones[bone];
    if (!b) return part;
    this.root.updateMatrixWorld(true);
    b.getWorldPosition(part.position).add(at);
    part.traverse((o) => { o.castShadow = true; });
    this.root.parent?.add(part);
    part.updateMatrixWorld(true);
    b.attach(part);
    return part;
  }
  private mesh(geo: THREE.BufferGeometry, mat: THREE.Material) {
    this.owned.push(geo);
    return new THREE.Mesh(geo, mat);
  }

  private build() {
    const kind = this.kind;
    const headTex = (color: number) => {
      const m = new THREE.MeshStandardMaterial({ color, roughness: 0.5, side: THREE.DoubleSide, transparent: true, opacity: 0.94 });
      this.owned.push(m);
      return m;
    };
    if (kind === "listener") {
      const membrane = headTex(0xffffff);
      const c = document.createElement("canvas");
      c.width = 256; c.height = 128;
      const g = c.getContext("2d")!;
      g.fillStyle = "#4a2a27";
      g.fillRect(0, 0, 256, 128);
      for (let i = 0; i < 90; i++) {
        let x = (i % 9) * 30 + Math.random() * 10, y = 0;
        g.strokeStyle = i % 3 ? "rgba(20,6,10,.55)" : "rgba(150,80,70,.5)";
        g.lineWidth = i % 9 === 0 ? 5 : 1.4;
        g.beginPath(); g.moveTo(x, y);
        while (y < 128) { y += 12; x += (Math.random() - 0.5) * 14; g.lineTo(x, y); }
        g.stroke();
      }
      const map = new THREE.CanvasTexture(c);
      map.colorSpace = THREE.SRGBColorSpace;
      this.owned.push(map);
      membrane.map = map;
      for (const s of [1, -1]) {
        const ear = fan(0.24, 2.4, membrane);
        this.owned.push(ear.geometry);
        ear.rotation.set(0, s > 0 ? 0.5 : Math.PI - 0.5, 0.15);
        this.stick("Head", ear, V(s * 0.07, 0.07, -0.01));
      }
      const band = this.mesh(new THREE.SphereGeometry(0.093, 24, 8, Math.PI * 0.14, Math.PI * 0.72, Math.PI * 0.4, Math.PI * 0.17).scale(1, 1.15, 1.12), headTex(0x5e403a));
      this.stick("Head", band, V(0, 0.092, 0.012));
      this.scaleBone("L_Forearm", 1.18);
      this.scaleBone("R_Forearm", 1.18);
      this.actor.pose.slump = 1;
    } else if (kind === "crawler") {
      for (const s of ["L", "R"]) {
        this.scaleBone(s + "_UpperArm", 1.34);
        this.scaleBone(s + "_Forearm", 1.22);
        this.scaleBone(s + "_Thigh", 1.2);
        this.scaleBone(s + "_Calf", 1.18);
      }
      // a ridge of vertebrae pushed through the back
      const bone = pbr("bone");
      for (let i = 0; i < 9; i++) {
        const spike = this.mesh(new THREE.ConeGeometry(0.016, 0.07 + Math.sin(i * 0.5) * 0.03, 7).rotateX(-Math.PI / 2), bone);
        this.stick(i < 3 ? "Spine" : i < 6 ? "Spine1" : "Spine2", spike, V(0, ((i % 3) - 1) * 0.05, -0.13));
      }
    } else if (kind === "imitator") {
      this.scaleBone("Neck", 1.55);
      this.scaleBone("Head", 1.12, 0.94, 0.94);
      this.scaleBone("R_Forearm", 1.28);
      this.scaleBone("R_Hand", 1.15);
    } else if (kind === "husk") {
      this.root.scale.set(1.36, 1.2, 1.36);
      this.scaleBone("Head", 0.9, 0.9, 0.9);
      this.scaleBone("L_Forearm", 1.12);
      const bone = pbr("bone");
      for (let i = 0; i < 7; i++) {
        const growth = this.mesh(new THREE.DodecahedronGeometry(0.045 + (i % 3) * 0.018, 1).scale(1, 0.75, 0.8), i % 2 ? bone : pbr("flesh"));
        this.stick(i < 4 ? "Spine2" : "L_Clavicle", growth, V(Math.sin(i * 2.3) * 0.16, Math.cos(i * 1.7) * 0.09, -0.13 - (i % 2) * 0.03));
      }
    } else if (kind === "drowner") {
      for (const s of ["L", "R"]) {
        this.scaleBone(s + "_UpperArm", 1.25);
        this.scaleBone(s + "_Forearm", 1.3);
      }
      for (const s of [1, -1]) {
        const gill = fan(0.13, 2.1, headTex(0x3d7072));
        this.owned.push(gill.geometry);
        gill.rotation.set(0, s > 0 ? 0.3 : Math.PI - 0.3, -0.5);
        this.stick("Neck", gill, V(s * 0.05, 0.02, -0.02));
      }
    } else this.buildWarden();
  }

  private buildWarden() {
    this.root.scale.setScalar(1.9);
    this.scaleBone("Head", 0.82, 0.82, 0.82);
    this.scaleBone("L_Forearm", 1.18, 1.15, 1.15);
    // the right arm is gone: the frame replaced it
    this.scaleBone("R_UpperArm", 0.01, 0.01, 0.01);
    this.root.updateMatrixWorld(true);
    // corroded iron and oily steel of its own: the shared prop metals read as gold under moonlight
    const own = (name: string, color: number, metalness: number, roughness: number) => {
      const m = pbr(name).clone();
      m.color.set(color);
      m.metalness = metalness;
      m.roughness = roughness;
      this.owned.push(m);
      return m;
    };
    const rust = own("rust", 0x4e3f35, 0.7, 0.72), steel = own("steel", 0x565c60, 0.85, 0.48), black = pbr("rubber"), brass = own("brass", 0x5c4a2c, 0.8, 0.62);
    const beam = (w: number, h: number, d: number, m = rust) => this.mesh(new THREE.BoxGeometry(w, h, d, 2, 4, 2), m);
    const bolt = (parent: THREE.Object3D, x: number, y: number, z: number, r = 0.022) => {
      const b = this.mesh(new THREE.CylinderGeometry(r, r, 0.03, 8).rotateX(Math.PI / 2), steel);
      b.position.set(x, y, z);
      parent.add(b);
    };
    // back frame: two spine rails, cross braces, a tank and a chest cage
    const back = new THREE.Group();
    for (const x of [-0.17, 0.17]) {
      const rail = beam(0.07, 1.15, 0.08);
      rail.position.set(x, 0, -0.04);
      back.add(rail);
      for (const y of [-0.45, -0.15, 0.15, 0.45]) bolt(back, x, y, -0.09);
    }
    for (const y of [-0.38, 0, 0.4]) {
      const cross = beam(0.48, 0.07, 0.06, steel);
      cross.position.set(0, y, -0.06);
      back.add(cross);
    }
    const tank = this.mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.6, 18), steel);
    tank.position.set(0, 0.06, -0.23);
    back.add(tank);
    for (const y of [-0.2, 0.3]) {
      const band = this.mesh(new THREE.TorusGeometry(0.145, 0.018, 6, 24).rotateX(Math.PI / 2), brass);
      band.position.set(0, y, -0.23);
      back.add(band);
    }
    this.stick("Spine1", back, V(0, 0.22, -0.27));
    const cage = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const rib = this.mesh(new THREE.TorusGeometry(0.3, 0.019, 6, 28, Math.PI * 1.15).rotateX(Math.PI / 2).rotateY(-Math.PI * 0.075), rust);
      rib.scale.set(1.04, 1, 0.82);
      rib.position.y = i * 0.14;
      cage.add(rib);
    }
    this.stick("Spine1", cage, V(0, 0.08, -0.02));
    // riveted armour: a breast plate, one great pauldron, a waist ring and exhaust stacks
    const plate = this.mesh(new THREE.CylinderGeometry(0.41, 0.33, 0.44, 14, 3, true, -0.95, 1.9).scale(1, 1, 0.82), rust);
    (rust as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    for (let i = 0; i < 10; i++) bolt(plate, Math.sin(-0.8 + (i % 5) * 0.4) * 0.41, i < 5 ? 0.16 : -0.16, Math.cos(-0.8 + (i % 5) * 0.4) * 0.335, 0.018);
    this.stick("Spine1", plate, V(0.02, 0.12, 0.03));
    const pauldron = this.mesh(new THREE.SphereGeometry(0.3, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), rust);
    pauldron.rotation.z = 0.5;
    this.stick("Spine2", pauldron, V(-0.46, 0.34, -0.06));
    const collar = this.mesh(new THREE.TorusGeometry(0.16, 0.045, 8, 24).rotateX(Math.PI / 2), steel);
    this.stick("Spine2", collar, V(0, 0.36, -0.02));
    const belt = this.mesh(new THREE.TorusGeometry(0.25, 0.055, 8, 28).rotateX(Math.PI / 2).scale(1.05, 1, 0.8), black);
    this.stick("Pelvis", belt, V(0, 0.07, 0));
    for (const x of [-0.27, 0.2]) {
      const stack = this.mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.62, 12, 1, true), steel);
      stack.rotation.x = -0.25;
      this.stick("Spine2", stack, V(x, 0.55, -0.36));
    }
    // shoulder yoke and the warning lamp
    const yoke = beam(1.05, 0.11, 0.15);
    this.stick("Spine2", yoke, V(-0.1, 0.42, -0.2));
    const lampMat = new THREE.MeshStandardMaterial({ color: 0x300000, emissive: 0xff2b12, emissiveIntensity: 2.5 });
    this.owned.push(lampMat);
    this.lamp = this.mesh(new THREE.SphereGeometry(0.05, 14, 10), lampMat);
    this.stick("Spine2", this.lamp, V(0.3, 0.56, -0.18));
    // braces down both legs, following the leg bones
    for (const s of ["L", "R"]) {
      const out = s === "L" ? 1 : -1;
      for (const [bone, next] of [["_Thigh", "_Calf"], ["_Calf", "_Foot"]]) {
        const a = this.actor.bones[s + bone]?.getWorldPosition(V()), b = this.actor.bones[s + next]?.getWorldPosition(V());
        if (!a || !b) continue;
        const len = a.distanceTo(b);
        const g = new THREE.Group();
        for (const z of [0, -0.13]) {
          const rod = beam(0.085, len * 0.92, 0.085, z ? steel : rust);
          rod.position.set(0, 0, z);
          g.add(rod);
        }
        for (const y of [-0.3, 0.28]) {
          const clamp = this.mesh(new THREE.TorusGeometry(0.19, 0.03, 6, 20).rotateX(Math.PI / 2), black);
          clamp.position.set(-out * 0.2, y * len, -0.04);
          g.add(clamp);
        }
        const hub = this.mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.09, 18).rotateZ(Math.PI / 2), steel);
        hub.position.y = -len * 0.46;
        g.add(hub);
        const mid = a.clone().add(b).multiplyScalar(0.5);
        const base = this.actor.bones[s + bone].getWorldPosition(V());
        this.stick(s + bone, g, mid.sub(base).add(V(out * 0.23, 0, -0.02)));
        g.updateMatrixWorld(true);
      }
      const boot = beam(0.34, 0.17, 0.5);
      this.stick(s + "_Foot", boot, V(0, -0.06, 0.08));
    }
    // face: iron muzzle and a lens where one eye was
    const muzzle = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const bar = this.mesh(new THREE.TorusGeometry(0.098, 0.006, 5, 20, Math.PI).rotateX(Math.PI / 2), rust);
      bar.position.y = -i * 0.024;
      muzzle.add(bar);
    }
    this.stick("Head", muzzle, V(0, 0.02, 0.02));
    const lens = new THREE.Group();
    lens.add(this.mesh(new THREE.CylinderGeometry(0.031, 0.036, 0.06, 16).rotateX(Math.PI / 2), steel));
    const glass = new THREE.MeshStandardMaterial({ color: 0x200000, emissive: 0xff5520, emissiveIntensity: 1.8, roughness: 0.1 });
    this.owned.push(glass);
    const eye = this.mesh(new THREE.CircleGeometry(0.019, 16), glass);
    eye.position.z = 0.032;
    lens.add(eye);
    this.stick("Head", lens, V(-0.033, 0.095, 0.105));
    // cables from the tank into the skull, shoulder and hip
    const cable = (from: [string, THREE.Vector3], to: [string, THREE.Vector3], sag: number, r: number) => {
      const a = this.actor.bones[from[0]].getWorldPosition(V()).add(from[1]), b = this.actor.bones[to[0]].getWorldPosition(V()).add(to[1]);
      const mid = a.clone().lerp(b, 0.5).add(V(0, -sag, -0.28));
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      const tube = this.mesh(new THREE.TubeGeometry(curve, 24, r, 7), black);
      const base = this.actor.bones[from[0]].getWorldPosition(V());
      // the geometry is already in world space
      this.root.parent?.add(tube);
      this.actor.bones[from[0]].attach(tube);
      void base;
    };
    cable(["Spine2", V(0.05, 0.1, -0.5)], ["Head", V(0, 0.06, -0.12)], -0.1, 0.022);
    cable(["Spine2", V(-0.1, 0.05, -0.5)], ["Head", V(-0.07, 0.02, -0.07)], 0.05, 0.015);
    cable(["Spine1", V(0.1, 0.1, -0.5)], ["L_Forearm", V(0, 0, -0.08)], 0.3, 0.026);
    cable(["Spine1", V(-0.05, 0, -0.5)], ["Pelvis", V(-0.16, 0, -0.14)], 0.1, 0.03);
    // ---- where the machine was grown into him: tendons, plating, cable looms, a caged skull
    let seed = 77;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const gore = new THREE.MeshStandardMaterial({ color: 0x3d1210, roughness: 0.34 });
    this.owned.push(gore);
    const at = (bone: string, off: THREE.Vector3) => this.actor.bones[bone].getWorldPosition(V()).add(off);
    /** a sagging, irregular run of tube between two points, riding the first bone */
    const run = (bone: string, from: THREE.Vector3, to: THREE.Vector3, sag: number, r: number, m: THREE.Material) => {
      const mid = from.clone().lerp(to, 0.5).add(V((rnd() - 0.5) * 0.18, -sag, (rnd() - 0.5) * 0.14));
      const tube = this.mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(from, mid, to), 18, r, 6), m);
      tube.castShadow = true;
      this.root.parent?.add(tube);
      this.actor.bones[bone].attach(tube);
    };
    for (let i = 0; i < 16; i++) {
      const side = i % 2 ? 1 : -1;
      run("Spine2", at("Spine2", V(side * (0.14 + rnd() * 0.26), 0.12 + rnd() * 0.3, 0.26 + rnd() * 0.16)), at("Spine2", V(side * (0.2 + rnd() * 0.2), rnd() * 0.45, -0.22)), rnd() * 0.1, 0.018 + rnd() * 0.024, gore);
    }
    for (let i = 0; i < 14; i++) {
      const from = at("Spine2", V(-0.25 + rnd() * 0.5, 0.1 + rnd() * 0.35, -0.42));
      const to = i < 7 ? at("Pelvis", V((rnd() - 0.5) * 0.55, 0.05 + rnd() * 0.15, -0.2 + rnd() * 0.35)) : at("Spine2", V(-0.62 + rnd() * 0.2, 0.3 + rnd() * 0.2, -0.05 + rnd() * 0.15));
      run("Spine2", from, to, 0.08 + rnd() * 0.3, 0.012 + rnd() * 0.02, i % 3 ? black : rust);
    }
    const plateAt = (bone: string, off: THREE.Vector3, w: number, h: number, tilt: [number, number, number], m: THREE.MeshStandardMaterial = rust) => {
      const g = new THREE.Group();
      w *= 1.45; h *= 1.3;
      off = off.clone().multiply(V(1.14, 1, 1.22));
      const plate = beam(w, h, 0.07, m);
      g.add(plate);
      for (const x of [-1, 1]) for (const y of [-1, 1]) bolt(g, x * (w / 2 - 0.035), y * (h / 2 - 0.035), 0.03, 0.019);
      g.rotation.set(...tilt);
      this.stick(bone, g, off);
    };
    plateAt("Spine2", V(-0.2, 0.22, 0.31), 0.34, 0.26, [-0.15, -0.35, 0.22]);
    plateAt("Spine1", V(0.19, 0.04, 0.29), 0.22, 0.3, [0.06, 0.45, -0.18], steel);
    plateAt("Spine2", V(0.31, 0.36, 0.06), 0.32, 0.22, [-1.2, 0, -0.45]);
    plateAt("Spine1", V(-0.36, 0.08, 0.06), 0.3, 0.42, [0, -1.45, 0.1]);
    for (let i = 0; i < 3; i++) plateAt("Spine2", V((rnd() - 0.5) * 0.3, 0.4 - i * 0.24, -0.42), 0.55 - i * 0.08, 0.2, [0.3, Math.PI, (rnd() - 0.5) * 0.4]);
    for (const [x, z, ry] of [[-0.3, 0.14, -0.7], [0.3, 0.14, 0.7], [-0.32, -0.14, -2.4], [0.32, -0.14, 2.4]]) plateAt("Pelvis", V(x, -0.14, z), 0.2, 0.34, [0.12, ry, 0], z > 0 ? steel : rust);
    // an apron of black rubber sheeting and iron breaks up the human outline of the clothing
    plateAt("Spine1", V(0, -0.16, 0.27), 0.36, 0.42, [-0.08, 0, 0.05], black as THREE.MeshStandardMaterial);
    for (const x of [-0.17, 0.17]) plateAt("Pelvis", V(x, -0.46, 0.17), 0.17, 0.42, [-0.1, x, x * 0.6], black as THREE.MeshStandardMaterial);
    // rebar driven out through the back
    for (let i = 0; i < 9; i++) {
      const bar = this.mesh(new THREE.CylinderGeometry(0.008, 0.02, 0.35 + rnd() * 0.45, 6), rust);
      bar.rotation.set(-0.7 - rnd() * 0.6, 0, (rnd() - 0.5) * 1.4);
      this.stick("Spine2", bar, V((rnd() - 0.5) * 0.6, 0.38 + rnd() * 0.2, -0.45));
    }
    // cage and half helmet bolted over the skull
    const helm = new THREE.Group();
    const cap = this.mesh(new THREE.SphereGeometry(0.17, 20, 12, Math.PI * 0.75, Math.PI * 1.15, 0, Math.PI * 0.62), rust);
    (rust as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    helm.add(cap);
    for (const a of [-0.95, -0.45, 0.55, 1.05]) {
      const bar = this.mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.3, 6), steel);
      bar.position.set(Math.sin(a) * 0.165, -0.04, Math.cos(a) * 0.165);
      helm.add(bar);
    }
    for (const y of [0.04, -0.17]) {
      const hoop = this.mesh(new THREE.TorusGeometry(0.172, 0.014, 6, 28).rotateX(Math.PI / 2), rust);
      hoop.position.y = y;
      helm.add(hoop);
    }
    for (let i = 0; i < 8; i++) bolt(helm, Math.sin(i * 0.8) * 0.17, 0.04, Math.cos(i * 0.8) * 0.17, 0.016);
    this.stick("Head", helm, V(0, 0.13, 0.015));
    for (const sx of [-1, 1]) run("Head", at("Head", V(sx * 0.14, 0.12, -0.05)), at("Head", V(sx * 0.3, -0.15, -0.32)), -0.05, 0.018, black);
    // the remaining arm is splinted and clamped in iron
    for (const [bone, next] of [["L_UpperArm", "L_Forearm"], ["L_Forearm", "L_Hand"]]) {
      const a = at(bone, V()), b = at(next, V()), len = a.distanceTo(b);
      const g = new THREE.Group();
      for (const off of [-0.13, 0.13]) {
        const rod = this.mesh(new THREE.CylinderGeometry(0.02, 0.02, len * 0.95, 8), steel);
        rod.position.set(off, 0, 0);
        g.add(rod);
      }
      for (const y of [-0.32, 0.05, 0.36]) {
        const clamp = this.mesh(new THREE.TorusGeometry(0.125, 0.026, 6, 18).rotateX(Math.PI / 2), rust);
        clamp.position.y = y * len;
        g.add(clamp);
      }
      g.quaternion.setFromUnitVectors(V(0, 1, 0), a.clone().sub(b).normalize());
      this.stick(bone, g, b.clone().sub(a).multiplyScalar(0.5));
    }
    // chains
    for (const [x, z, n] of [[0.26, 0.2, 11], [-0.34, 0.02, 8]]) {
      const chain = new THREE.Group();
      for (let i = 0; i < n; i++) {
        const link = this.mesh(new THREE.TorusGeometry(0.038, 0.01, 5, 10), rust);
        link.position.set(Math.sin(i * 0.5) * 0.02, -i * 0.062, 0);
        link.rotation.y = i % 2 ? Math.PI / 2 : 0;
        chain.add(link);
      }
      this.stick("Pelvis", chain, V(x, 0, z));
    }
    // the hydraulic arm, solved every frame
    const shoulder = new THREE.Object3D();
    this.stick("Spine2", shoulder, V(-0.56, 0.37, -0.07));
    const seg = (r: number, m: THREE.Material) => this.mesh(new THREE.CylinderGeometry(r, r * 0.85, 1, 12).rotateX(Math.PI / 2).translate(0, 0, 0.5), m);
    const claw = new THREE.Group();
    const palm = beam(0.22, 0.14, 0.18);
    claw.add(palm);
    for (let i = 0; i < 3; i++) {
      const finger = new THREE.Group();
      const a = beam(0.045, 0.06, 0.3, steel);
      a.position.z = 0.16;
      const tip = this.mesh(new THREE.ConeGeometry(0.032, 0.24, 8).rotateX(Math.PI / 2), rust);
      tip.position.set(0, i === 1 ? 0.06 : -0.06, 0.4);
      tip.rotation.x = i === 1 ? 0.45 : -0.45;
      finger.add(a, tip);
      finger.position.set((i - 1) * 0.09, i === 1 ? -0.07 : 0.07, 0.05);
      claw.add(finger);
    }
    const elbow = this.mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.34, 20).rotateZ(Math.PI / 2), steel);
    claw.scale.setScalar(1.65);
    this.mech = { shoulder, upper: seg(0.17, rust), fore: seg(0.15, rust), rodA: seg(0.055, steel), rodB: seg(0.048, steel), elbow, claw };
    for (const m of [this.mech.upper, this.mech.fore, this.mech.rodA, this.mech.rodB, elbow, claw]) {
      m.traverse((o) => (o.castShadow = true));
      m.matrixAutoUpdate = true;
    }
  }

  /** must be called once after the creature is added to the scene */
  addTo(scene: THREE.Object3D) {
    scene.add(this.root);
    const m = this.mech;
    if (m) scene.add(m.upper, m.fore, m.rodA, m.rodB, m.elbow, m.claw);
  }
  set visible(v: boolean) {
    this.root.visible = v;
    const m = this.mech;
    if (m) for (const o of [m.upper, m.fore, m.rodA, m.rodB, m.elbow, m.claw]) o.visible = v;
  }
  get visible() {
    return this.root.visible;
  }

  attack() {
    if (this.attackT < 0) this.attackT = 0;
  }

  update(dt: number) {
    this.t += dt;
    const a = this.actor;
    const slowdown = this.kind === "husk" || this.kind === "warden" ? 0.75 : 1;
    a.speed = this.kind === "crawler" || this.kind === "drowner" ? 0 : this.speed / (this.root.scale.y * (slowdown < 1 ? 1.1 : 1));
    if (this.attackT >= 0 && (this.attackT += dt) > 1.3) this.attackT = -1;
    a.update(dt);
    if (!this.root.visible) return;
    this.root.updateMatrixWorld(true);
    const fwd = a.forward();
    const bend = (name: string, angle: number, axis = a.right().negate()) => {
      const b = a.bones[name];
      if (b) rotateWorld(b, new THREE.Quaternion().setFromAxisAngle(axis, angle));
    };
    // wind-up then strike, readable from a distance
    const k = this.attackT < 0 ? 0 : this.attackT < 0.6 ? -(this.attackT / 0.6) : Math.sin(((this.attackT - 0.6) / 0.7) * Math.PI) * 1.4;
    if (this.speed > 0.1) {
      const phase = Math.floor((this.stepPhase += dt * Math.max(0.9, this.speed * (this.kind === "warden" ? 0.55 : 1.2))) * 2);
      if (phase !== Math.floor((this.stepPhase - dt * Math.max(0.9, this.speed * (this.kind === "warden" ? 0.55 : 1.2))) * 2)) this.onStep();
    }
    if (this.kind === "listener") {
      bend("Spine", 0.42 + (this.mood ? 0.2 : 0) + k * 0.3);
      bend("Spine1", 0.3);
      bend("Neck", -0.45);
      bend("L_UpperArm", -0.45);
      bend("R_UpperArm", -0.5);
      // the head tilts from side to side, sampling the room
      bend("Head", Math.sin(this.t * 1.1) * (this.mood ? 0.1 : 0.42), fwd);
    } else if (this.kind === "imitator") {
      bend("Head", 0.28 + Math.sin(this.t * 0.37) * 0.12, fwd);
      if (Math.sin(this.t * 2.3) > 0.985) bend("Head", 0.35, fwd);
    } else if (this.kind === "husk" || this.kind === "warden") {
      bend("Spine", (this.kind === "warden" ? 0.3 : 0.12) + Math.sin(this.t * 1.3) * 0.02 + Math.max(0, k) * 0.35 + Math.min(0, k) * 0.2);
      if (this.kind === "warden") { bend("Neck", -0.2); bend("Spine1", 0.14); }
      if (this.speed > 0.1) bend("Spine1", Math.sin(this.stepPhase * Math.PI * 2) * 0.07, fwd);
      if (this.kind === "husk" && this.attackT >= 0)
        for (const s of ["L", "R"]) { bend(s + "_UpperArm", -1.5 * Math.max(0, -k) - Math.max(0, k) * 0.9); }
      if (this.kind === "warden" && this.mood === 0) bend("Head", Math.sin(this.t * 0.6) * 0.3, V(0, 1, 0));
    } else if (this.kind === "crawler") this.crawl(dt, k);
    else this.drown(dt, k);
    if (this.mech) this.hydraulics(k);
    if (this.lamp) (this.lamp.material as THREE.MeshStandardMaterial).emissiveIntensity = this.mood ? 1 + 3 * Math.abs(Math.sin(this.t * 6)) : 0.6;
  }

  /** four-point gait with planted hands and feet, on the floor or upside down on the ceiling */
  private crawl(dt: number, k: number) {
    const a = this.actor, right = a.right(), fwd = a.forward();
    const up = this.ceiling ? -1 : 1;
    const base = this.root.position.y;
    const pelvis = a.bones.Pelvis;
    if (!pelvis) return;
    // lay the spine flat and hold the hips just above the surface
    const hip = this.root.position.clone().addScaledVector(fwd, -0.3);
    hip.y = base + up * (0.5 + Math.sin(this.t * (this.speed > 0.1 ? 9 : 1.8)) * 0.025);
    pelvis.parent!.worldToLocal(hip);
    pelvis.position.copy(hip);
    pelvis.updateMatrixWorld(true);
    const spine = a.bones.Spine, neck = a.bones.Neck;
    if (spine && neck) {
      const from = neck.getWorldPosition(V()).sub(pelvis.getWorldPosition(V())).normalize();
      const to = fwd.clone().add(V(0, 0.06 * up - Math.max(0, k) * 0.2, 0)).normalize();
      rotateWorld(pelvis, new THREE.Quaternion().setFromUnitVectors(from, to));
    }
    if (up < 0) rotateWorld(pelvis, new THREE.Quaternion().setFromAxisAngle(fwd, Math.PI));
    if (a.bones.Head) rotateWorld(a.bones.Head, new THREE.Quaternion().setFromAxisAngle(right, 1.1 * up));
    const limbs: [string, string, string, number, number][] = [
      ["L_UpperArm", "L_Forearm", "L_Hand", -0.42, 0.55], ["R_UpperArm", "R_Forearm", "R_Hand", 0.42, 0.55],
      ["L_Thigh", "L_Calf", "L_Foot", -0.36, -0.5], ["R_Thigh", "R_Calf", "R_Foot", 0.36, -0.5],
    ];
    const stepping = this.feet.filter((f) => f.k < 1).length;
    limbs.forEach(([u, l, e, sx, sz], i) => {
      const want = this.root.position.clone().addScaledVector(right, sx).addScaledVector(fwd, sz + Math.min(0.3, this.speed * 0.12));
      want.y = base + up * 0.03;
      let f = this.feet[i];
      if (!f) f = this.feet[i] = { pos: want.clone(), from: want.clone(), to: want.clone(), k: 1 };
      if (f.k >= 1 && f.pos.distanceTo(want) > 0.34 && (stepping < 2 || f.pos.distanceTo(want) > 0.8)) {
        f.from.copy(f.pos);
        f.to.copy(want);
        f.k = 0;
        if (i < 2) this.onStep();
      }
      if (f.k < 1) {
        f.k = Math.min(1, f.k + dt * Math.max(4, this.speed * 4.5));
        f.pos.lerpVectors(f.from, f.to, f.k);
        f.pos.y += up * Math.sin(f.k * Math.PI) * 0.13;
      }
      const target = f.pos.clone();
      if (i === 1 && this.attackT >= 0) target.add(V(0, up * (0.55 * Math.abs(k)), 0)).addScaledVector(fwd, Math.max(0, k) * 0.6);
      const upper = a.bones[u], lower = a.bones[l], end = a.bones[e];
      if (!upper || !lower || !end) return;
      // elbows and knees stick out high and wide, the way nothing human moves
      const pole = upper.getWorldPosition(V()).addScaledVector(right, sx * 2).add(V(0, up * 1.1, 0)).addScaledVector(fwd, sz > 0 ? -0.3 : 0.3);
      solveIK(upper, lower, end, target, pole);
    });
  }

  private drown(dt: number, k: number) {
    const a = this.actor, right = a.right(), fwd = a.forward();
    this.rise += ((this.mood ? 1 : 0) - this.rise) * Math.min(1, dt * 1.8);
    this.root.position.y = -1.72 + this.rise * 0.9 + Math.sin(this.t * 1.4) * 0.05;
    this.root.updateMatrixWorld(true);
    for (const [s, sign] of [["L", -1], ["R", 1]] as const) {
      const u = a.bones[s + "_UpperArm"], l = a.bones[s + "_Forearm"], h = a.bones[s + "_Hand"];
      if (!u || !l || !h) continue;
      const sweep = Math.sin(this.t * 1.8 + sign) * 0.25;
      const target = this.root.position.clone().addScaledVector(right, sign * (0.55 + sweep * 0.3)).addScaledVector(fwd, 0.55 + sweep + Math.max(0, k) * 0.5);
      target.y = 0.16 + Math.max(0, -k) * 0.8;
      solveIK(u, l, h, target, u.getWorldPosition(V()).addScaledVector(right, sign).add(V(0, 0.4, 0)), this.rise);
    }
    const head = a.bones.Head;
    if (head) rotateWorld(head, new THREE.Quaternion().setFromAxisAngle(fwd, Math.sin(this.t * 0.7) * 0.4));
  }

  private hydraulics(k: number) {
    const m = this.mech!, a = this.actor;
    const right = a.right(), fwd = a.forward();
    const s = m.shoulder.getWorldPosition(V());
    const swing = this.speed > 0.1 ? Math.sin(this.stepPhase * Math.PI * 2) * 0.3 : Math.sin(this.t * 0.8) * 0.04;
    const hand = s.clone().addScaledVector(right, 0.42).addScaledVector(fwd, 0.35 + swing + Math.max(0, k) * 1.3 - Math.max(0, -k) * 0.8);
    hand.y += -1.45 + Math.max(0, -k) * 2 + Math.max(0, k) * 0.5;
    const L1 = 1.05, L2 = 1.12;
    const dir = hand.clone().sub(s);
    const d = Math.min(dir.length(), L1 + L2 - 0.02);
    dir.normalize();
    const cos = THREE.MathUtils.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
    const pole = right.clone().multiplyScalar(0.6).addScaledVector(fwd, -1);
    pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const elbow = s.clone().addScaledVector(dir, L1 * cos).addScaledVector(pole, L1 * Math.sqrt(1 - cos * cos));
    const tip = s.clone().addScaledVector(dir, d);
    const span = (mesh: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3) => {
      mesh.position.copy(from);
      mesh.lookAt(to);
      mesh.scale.set(1, 1, from.distanceTo(to));
    };
    span(m.upper, s, elbow);
    span(m.fore, elbow, tip);
    const off = V(0, 0.14, 0);
    span(m.rodA, s.clone().add(off), elbow.clone().lerp(tip, 0.3));
    span(m.rodB, s.clone().lerp(elbow, 0.5).add(off), elbow.clone().lerp(tip, 0.65));
    m.elbow.position.copy(elbow);
    m.elbow.quaternion.copy(this.root.quaternion);
    m.claw.position.copy(tip);
    m.claw.lookAt(tip.clone().add(tip.clone().sub(elbow)));
  }

  dispose() {
    this.actor.dispose();
    if (this.mech) for (const o of [this.mech.upper, this.mech.fore, this.mech.rodA, this.mech.rodB, this.mech.elbow, this.mech.claw]) o.removeFromParent();
    for (const o of this.owned) o.dispose();
    this.owned = [];
  }
}

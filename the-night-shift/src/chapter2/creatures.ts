import * as THREE from "three";
import type { AudioManager } from "../audio/AudioManager";
import { resolveCircle } from "../player/PlayerController";
import type { Collider } from "../world/Builder";
import { blobMesh, noise3, type Blob } from "./sdf";

/**
 * Original designs for the deep cohort: failed surgical subjects that have lived below the water.
 * Geometry is generated (SDF capsules, skinned to their own skeletons); no third-party assets.
 */
export type CreatureKind = "stalker" | "crawler" | "watcher";

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
type P = [number, number, number];

function fleshMaterial(wet: number) {
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: wet, clearcoat: 0.7, clearcoatRoughness: 0.22, sheen: 0.25, sheenColor: new THREE.Color(0x9fb8b0), envMapIntensity: 0.9 });
  // pores, folds and mottling from the bind position, so the skin detail deforms with the body
  m.onBeforeCompile = (s) => {
    s.vertexShader = "varying vec3 vBind;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvBind = position;");
    s.fragmentShader = `varying vec3 vBind;
float fh(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float fn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(mix(fh(i),fh(i+vec3(1,0,0)),f.x),mix(fh(i+vec3(0,1,0)),fh(i+vec3(1,1,0)),f.x),f.y),mix(mix(fh(i+vec3(0,0,1)),fh(i+vec3(1,0,1)),f.x),mix(fh(i+vec3(0,1,1)),fh(i+vec3(1,1,1)),f.x),f.y),f.z);}
float skinH(vec3 p){return fn(p*38.)*0.5+fn(p*95.)*0.3+abs(fn(p*vec3(16.,7.,16.))-.5)*1.2;}
` + s.fragmentShader
      .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= 0.65 + 0.7 * fn(vBind*24.) * fn(vBind*7.+3.) + 0.2;")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
{ float h = skinH(vBind) * 0.012; vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition);
  float hx = dFdx(h), hy = dFdy(h); vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float det = dot(dpx, r1);
  normal = normalize(abs(det)*normal - sign(det)*(hx*r1 + hy*r2)); }`);
  };
  return m;
}

class Builder {
  bones: THREE.Bone[] = [];
  byName: Record<string, THREE.Bone> = {};
  world: Record<string, THREE.Vector3> = {};
  blobs: Blob[] = [];
  extras: [string, THREE.Object3D, THREE.Vector3][] = [];
  bone(name: string, parent: string, p: P) {
    const b = new THREE.Bone();
    b.name = name;
    this.world[name] = v(...p);
    b.position.copy(this.world[name]);
    if (parent) {
      b.position.sub(this.world[parent]);
      this.byName[parent].add(b);
    }
    this.byName[name] = b;
    this.bones.push(b);
    return b;
  }
  /** a tapered segment from a bone's joint to a point, owned by that bone */
  limb(bone: string, from: P | null, to: P, ra: number, rb: number, color?: number, cut = false) {
    this.blobs.push({ a: from ? v(...from) : this.world[bone].clone(), b: v(...to), ra, rb, bone: this.bones.indexOf(this.byName[bone]), color, cut });
  }
  ball(bone: string, p: P, r: number, color?: number, cut = false) {
    this.limb(bone, p, p, r, r, color, cut);
  }
  add(bone: string, o: THREE.Object3D, p: P) {
    this.extras.push([bone, o, v(...p)]);
  }
  build(base: number, vein: number, cell: number, wet: number) {
    const root = new THREE.Group();
    const c = new THREE.Color(), cv = new THREE.Color(vein), bruise = new THREE.Color(0x3a2440);
    const geo = blobMesh(this.blobs, cell, 0.055, (p, own) => {
      c.set(own === 0xffffff ? base : own);
      const n = noise3(p.x * 6.5, p.y * 6.5, p.z * 6.5);
      if (Math.abs(noise3(p.x * 13 + 9, p.y * 9, p.z * 13) - 0.5) < 0.035) c.lerp(cv, 0.75);
      c.lerp(bruise, Math.max(0, noise3(p.x * 3, p.y * 3 + 5, p.z * 3) - 0.55) * 1.8);
      return c.multiplyScalar(0.75 + n * 0.5).multiplyScalar(THREE.MathUtils.clamp(0.55 + p.y * 0.35, 0.55, 1));
    }, 0.008);
    const mesh = new THREE.SkinnedMesh(geo, fleshMaterial(wet));
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    mesh.add(this.bones[0]);
    root.add(mesh);
    root.updateMatrixWorld(true);
    mesh.bind(new THREE.Skeleton(this.bones));
    for (const [bone, o, p] of this.extras) {
      o.position.copy(p).sub(this.world[bone]);
      this.byName[bone].add(o);
    }
    return root;
  }
}

const bone_ = new THREE.MeshStandardMaterial({ color: 0xcabf9c, roughness: 0.35 });
const gum = new THREE.MeshPhysicalMaterial({ color: 0x3a0708, roughness: 0.2, clearcoat: 1 });
const steel = new THREE.MeshStandardMaterial({ color: 0xa8b0b4, metalness: 1, roughness: 0.3 });
const tube = new THREE.MeshPhysicalMaterial({ color: 0x8a7a50, roughness: 0.15, transparent: true, opacity: 0.6 });

const tooth = (len: number, r: number, rx = 0, rz = 0) => {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, len, 6), bone_);
  m.rotation.set(rx, 0, rz);
  return m;
};
const eye = (r: number, iris: number, glow = 1) => {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), new THREE.MeshPhysicalMaterial({ color: 0xb8b09a, roughness: 0.08, clearcoat: 1 })));
  const ir = new THREE.Mesh(new THREE.SphereGeometry(r * 0.56, 12, 10), new THREE.MeshStandardMaterial({ color: 0x101008, emissive: iris, emissiveIntensity: glow }));
  ir.position.z = r * 0.6;
  const pupil = new THREE.Mesh(new THREE.SphereGeometry(r * 0.22, 8, 8), new THREE.MeshBasicMaterial({ color: 0 }));
  pupil.position.z = r * 1.1;
  g.add(ir, pupil);
  return g;
};
/** a dangling tube or filament, relative to where it is attached */
const strand = (pts: P[], r: number, mat: THREE.Material) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => v(...p))), 20, r, 6), mat);
const staple = (w: number) => {
  const m = new THREE.Mesh(new THREE.TorusGeometry(w, 0.006, 5, 8, Math.PI), steel);
  return m;
};

// ---------------------------------------------------------------- A: tall, starved, wrong neck
function stalker() {
  const b = new Builder();
  b.bone("root", "", [0, 1.38, 0]);
  b.bone("spine", "root", [0, 1.62, -0.1]);
  b.bone("chest", "spine", [0, 1.95, -0.2]);
  b.bone("neck", "chest", [0.02, 2.22, -0.04]);
  b.bone("neck2", "neck", [0.14, 2.36, 0.14]);
  b.bone("head", "neck2", [0.06, 2.45, 0.3]);
  b.bone("jaw", "head", [0.06, 2.4, 0.34]);
  b.limb("root", null, [0, 1.62, -0.1], 0.1, 0.065);
  b.limb("spine", null, [0, 1.95, -0.2], 0.065, 0.12);
  b.limb("chest", null, [0.03, 2.18, -0.1], 0.17, 0.12);
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) b.limb("chest", [s * 0.02, 2.12 - i * 0.075, -0.27], [s * (0.19 - i * 0.012), 1.98 - i * 0.08, -0.02], 0.024, 0.014, 0x8d8878);
  for (let i = 0; i < 11; i++) b.ball(i < 5 ? "spine" : "chest", [0, 1.45 + i * 0.075, -0.13 - Math.sin((i / 10) * Math.PI) * 0.2], 0.036, 0x6e6458);
  b.ball("chest", [0.25, 2.3, -0.2], 0.16, 0x7a4a48);
  b.ball("chest", [0.34, 2.38, -0.14], 0.085, 0x8a5650);
  b.limb("neck", null, [0.14, 2.36, 0.14], 0.055, 0.042);
  b.limb("neck2", null, [0.06, 2.45, 0.3], 0.042, 0.05);
  b.limb("head", [0.06, 2.55, 0.26], [0.06, 2.4, 0.38], 0.115, 0.07);
  // no eyes, only healed hollows and a mouth that opens the long way
  for (const s of [-1, 1]) b.ball("head", [0.06 + s * 0.055, 2.55, 0.375], 0.035, undefined, true);
  b.limb("head", [0.06, 2.53, 0.43], [0.06, 2.36, 0.44], 0.018, 0.03, undefined, true);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) b.add("head", tooth(0.045, 0.008, 0, s * Math.PI / 2), [0.06 + s * 0.024, 2.5 - i * 0.026, 0.415 - i * 0.002]);
  const maw = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), gum);
  maw.scale.set(0.45, 1.6, 0.5);
  b.add("head", maw, [0.06, 2.44, 0.375]);
  for (let i = 0; i < 6; i++) b.add("chest", staple(0.035), [-0.1 + i * 0.012, 2.14 - i * 0.07, -0.02 + (i < 3 ? 0.02 : 0)]);
  b.add("chest", strand([[0, 0, 0], [-0.22, -0.3, 0.12], [-0.3, -0.85, 0.05], [-0.24, -1.2, 0.14]], 0.011, tube), [-0.14, 2.08, -0.02]);
  b.add("chest", strand([[0, 0, 0], [0.12, -0.4, 0.2], [0.05, -0.7, 0.12]], 0.02, gum), [0.08, 1.9, -0.06]);

  for (const [n, s, sh, el, wr] of [["L", -1, [-0.27, 2.14, -0.12], [-0.55, 1.45, -0.1], [-0.56, 0.74, 0.08]], ["R", 1, [0.3, 2.26, -0.17], [0.62, 1.68, -0.14], [0.55, 1.0, 0.14]]] as [string, number, P, P, P][]) {
    b.bone("sh" + n, "chest", sh);
    b.bone("el" + n, "sh" + n, el);
    b.bone("wr" + n, "el" + n, wr);
    b.limb("chest", [0, 2.14, -0.14], sh, 0.07, 0.07);
    b.limb("sh" + n, null, el, 0.065, 0.028);
    b.limb("el" + n, null, wr, 0.042, 0.024);
    b.ball("el" + n, el, 0.052);
    b.limb("wr" + n, null, [wr[0], wr[1] - 0.14, wr[2] + 0.03], 0.038, 0.045);
    for (let f = 0; f < 4; f++) {
      const fx = wr[0] + (f - 1.5) * 0.052 * s;
      const mid: P = [fx + (f - 1.5) * 0.045 * s, wr[1] - 0.36, wr[2] + 0.06];
      const tip: P = [mid[0], wr[1] - 0.56 + Math.abs(f - 1.5) * 0.04, mid[2] + 0.1];
      b.bone(`f${n}${f}`, "wr" + n, [fx, wr[1] - 0.14, wr[2] + 0.03]);
      b.limb(`f${n}${f}`, null, mid, 0.019, 0.013);
      b.limb(`f${n}${f}`, mid, tip, 0.013, 0.004, 0x2a1c18);
    }
  }
  for (const [n, s] of [["L", -1], ["R", 1]] as const) {
    b.bone("hip" + n, "root", [s * 0.13, 1.34, 0]);
    b.bone("kn" + n, "hip" + n, [s * 0.2, 0.76, 0.13]);
    b.bone("an" + n, "kn" + n, [s * 0.17, 0.11, -0.07]);
    b.limb("root", [0, 1.38, 0], [s * 0.13, 1.34, 0], 0.09, 0.08);
    b.limb("hip" + n, null, [s * 0.2, 0.76, 0.13], 0.075, 0.038);
    b.ball("kn" + n, [s * 0.2, 0.76, 0.14], 0.058);
    b.limb("kn" + n, null, [s * 0.17, 0.11, -0.07], 0.046, 0.028);
    b.limb("an" + n, null, [s * 0.19, 0.035, 0.22], 0.045, 0.02);
  }
  return { b, root: b.build(0x67655a, 0x241a34, 0.015, 0.38) };
}

// ---------------------------------------------------------------- B: long, low, many-limbed
function crawler() {
  const b = new Builder();
  const zs = [-1.5, -1.05, -0.6, -0.15, 0.3, 0.75];
  const ys = [0.16, 0.26, 0.42, 0.52, 0.5, 0.56];
  zs.forEach((z, i) => b.bone("s" + i, i ? "s" + (i - 1) : "", [0, ys[i], z]));
  b.bone("neck", "s5", [0, 0.58, 1.0]);
  b.bone("head", "neck", [0.02, 0.46, 1.2]);
  b.bone("jaw", "head", [0.02, 0.5, 1.24]);
  const rad = [0.045, 0.1, 0.17, 0.14, 0.2, 0.17];
  for (let i = 0; i < 5; i++) b.limb("s" + i, null, [0, ys[i + 1], zs[i + 1]], rad[i], rad[i + 1]);
  b.limb("s5", null, [0, 0.58, 1.0], 0.12, 0.07);
  for (let i = 0; i < 22; i++) {
    const z = -1.3 + i * 0.095, seg = Math.min(5, Math.max(0, Math.round((z + 1.5) / 0.45)));
    const y = ys[seg] + rad[seg] * 0.95;
    b.limb("s" + seg, [0, y, z], [0, y + 0.075 + (i % 3) * 0.02, z - 0.05], 0.028, 0.006, 0x8a7c68);
    if (i > 9) for (const s of [-1, 1]) b.limb("s" + seg, [s * 0.05, y - 0.02, z], [s * 0.21, ys[seg] - 0.08, z + 0.03], 0.02, 0.012, 0x74605a);
  }
  b.limb("neck", null, [0.02, 0.46, 1.2], 0.065, 0.075);
  // a human skull hanging upside down under the neck: mouth on top, eyes below
  b.limb("head", [0.02, 0.44, 1.2], [0.02, 0.4, 1.34], 0.13, 0.095, 0x9a8478);
  b.limb("head", [0.02, 0.55, 1.3], [0.02, 0.52, 1.44], 0.035, 0.05, undefined, true);
  b.limb("jaw", null, [0.02, 0.6, 1.4], 0.04, 0.025, 0x6a2c28);
  for (let i = 0; i < 7; i++) {
    const x = -0.045 + i * 0.015;
    b.add("head", tooth(0.05 + (i % 3) * 0.012, 0.007), [0.02 + x, 0.51, 1.4 - Math.abs(x) * 0.5]);
    b.add("jaw", tooth(0.04, 0.006, Math.PI), [0.02 + x, 0.565, 1.4 - Math.abs(x) * 0.5]);
  }
  for (const s of [-1, 1]) {
    b.ball("head", [0.02 + s * 0.055, 0.39, 1.41], 0.033, undefined, true);
    b.add("head", eye(0.022, 0xff7040, 1.6), [0.02 + s * 0.055, 0.39, 1.385]);
  }
  for (let i = 0; i < 9; i++) b.add("head", strand([[0, 0, 0], [(i - 4) * 0.02, -0.14, -0.02], [(i - 4) * 0.035, -0.3 - (i % 3) * 0.03, 0.02]], 0.003, bone_), [-0.08 + i * 0.02, 0.33, 1.22]);
  // three pairs of arms that end in hands
  [[5, 0.82, 1.0], [4, 0.22, 0.28], [2, -0.6, -0.78]].forEach(([seg, z, hz], k) => {
    for (const [n, s] of [["L", -1], ["R", 1]] as const) {
      const sh: P = [s * 0.16, ys[seg], z], el: P = [s * (0.58 + k * 0.05), 0.86 - k * 0.05, (z + hz) / 2 - 0.06], hd: P = [s * 0.74, 0.07, hz];
      b.bone(`a${k}${n}`, "s" + seg, sh);
      b.bone(`b${k}${n}`, `a${k}${n}`, el);
      b.limb(`a${k}${n}`, null, el, 0.072, 0.034);
      b.ball(`b${k}${n}`, el, 0.048, 0x7a6660);
      b.limb(`b${k}${n}`, null, hd, 0.042, 0.026);
      for (let f = -1; f <= 2; f++) b.limb(`b${k}${n}`, hd, [hd[0] + s * (0.1 - Math.abs(f) * 0.015), 0.015, hd[2] + f * 0.065 + 0.03], 0.022, 0.006, f === 2 ? 0x301c18 : undefined);
    }
  });
  b.add("s4", strand([[0, 0, 0], [0.16, -0.2, -0.1], [0.1, -0.36, -0.35], [0.18, -0.42, -0.7]], 0.026, gum), [0.04, 0.4, 0.2]);
  for (let i = 0; i < 5; i++) b.add("s4", staple(0.05), [0.12, 0.66 - i * 0.015, 0.05 + i * 0.07]);
  return { b, root: b.build(0x4a3836, 0x18080f, 0.016, 0.24) };
}

// ---------------------------------------------------------------- C: a lantern of eyes on three stilts
function watcher() {
  const b = new Builder();
  b.bone("root", "", [0, 1.25, 0]);
  b.bone("t1", "root", [-0.06, 1.75, 0.03]);
  b.bone("t2", "t1", [0.07, 2.25, -0.04]);
  b.bone("bulb", "t2", [0.05, 2.72, 0]);
  b.limb("root", null, [-0.06, 1.75, 0.03], 0.12, 0.07);
  b.limb("t1", null, [0.07, 2.25, -0.04], 0.07, 0.085);
  b.limb("t2", null, [0.05, 2.72, 0], 0.085, 0.14);
  for (let i = 0; i < 18; i++) {
    const a = i * 0.9, y = 1.3 + i * 0.075, seg = y < 1.75 ? "root" : y < 2.25 ? "t1" : "t2";
    b.ball(seg, [Math.sin(a) * 0.08, y, Math.cos(a) * 0.08], 0.038, 0xa89a88);
  }
  const lobes: [P, number][] = [[[0.08, 2.98, -0.04], 0.36], [[-0.27, 2.86, 0.03], 0.2], [[0.36, 3.14, -0.08], 0.22], [[0.04, 3.32, -0.14], 0.17], [[0.14, 2.7, 0.08], 0.17]];
  for (const [p, r] of lobes) b.ball("bulb", p, r);
  const eyes: [P, number][] = [[[0.1, 3.03, 0.31], 0.105], [[-0.16, 2.93, 0.27], 0.06], [[-0.33, 2.87, 0.2], 0.042], [[0.33, 2.86, 0.23], 0.055], [[0.42, 3.17, 0.12], 0.075], [[0.0, 2.75, 0.25], 0.038], [[0.22, 3.27, 0.18], 0.035], [[-0.08, 3.2, 0.24], 0.05], [[0.2, 2.72, 0.22], 0.028]];
  const lids: THREE.Object3D[] = [];
  for (const [p, r] of eyes) {
    b.ball("bulb", [p[0], p[1], p[2] + r * 0.55], r * 1.02, undefined, true);
    const e = eye(r, 0x9cffd0, 1.3);
    lids.push(e);
    b.add("bulb", e, [p[0], p[1], p[2] - r * 0.3]);
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2, len = 0.6 + (i % 5) * 0.22;
    b.add("bulb", strand([[0, 0, 0], [Math.cos(a) * 0.1, -len * 0.4, Math.sin(a) * 0.1], [Math.cos(a) * 0.07, -len, Math.sin(a) * 0.14]], 0.007, i % 3 ? gum : tube), [0.05 + Math.cos(a) * 0.24, 2.74, Math.sin(a) * 0.2]);
  }
  [0.35, 2.45, 4.4].forEach((a, i) => {
    const dx = Math.sin(a), dz = Math.cos(a);
    const hip: P = [dx * 0.1, 1.26, dz * 0.1], knee: P = [dx * 0.62, 1.55 - i * 0.14, dz * 0.62], foot: P = [dx * 0.86, 0.03, dz * 0.86];
    b.bone("h" + i, "root", hip);
    b.bone("k" + i, "h" + i, knee);
    b.limb("h" + i, null, knee, 0.07, 0.032);
    b.ball("k" + i, knee, 0.052);
    b.limb("k" + i, null, foot, 0.038, 0.012, 0x4a3c36);
  });
  const gownMat = new THREE.MeshStandardMaterial({ color: 0x5c6a62, roughness: 0.95, side: THREE.DoubleSide });
  const gown = new THREE.CylinderGeometry(0.13, 0.34, 0.85, 24, 8, true);
  const gp = gown.attributes.position;
  for (let i = 0; i < gp.count; i++) {
    const y = gp.getY(i), n = noise3(gp.getX(i) * 14, y * 5, gp.getZ(i) * 14);
    if (y < -0.15) gp.setY(i, y - n * 0.34 + 0.1);
    gp.setX(i, gp.getX(i) * (0.82 + n * 0.4));
    gp.setZ(i, gp.getZ(i) * (0.82 + n * 0.4));
  }
  gown.computeVertexNormals();
  b.add("root", new THREE.Mesh(gown, gownMat), [-0.02, 1.45, 0]);
  return { b, root: b.build(0x7a706c, 0x46141c, 0.017, 0.3), lids };
}

export type Pose = "still" | "walk" | "observe" | "attack";

/** A skeletal creature with its own procedural motion vocabulary. */
export class Creature {
  root = new THREE.Group();
  readonly kind: CreatureKind;
  pose: Pose = "still";
  speed = 0;
  /** world point the head (or bulb) turns toward */
  look: THREE.Vector3 | null = null;
  private b: Builder;
  private eyes: THREE.Object3D[];
  private phase = 0;
  private w = { walk: 0, observe: 0, attack: 0 };
  private headYaw = 0;
  private twitch = 0;
  private twitchT = 2;

  constructor(kind: CreatureKind) {
    this.kind = kind;
    const made = kind === "stalker" ? stalker() : kind === "crawler" ? crawler() : watcher();
    this.b = made.b;
    this.eyes = (made as { lids?: THREE.Object3D[] }).lids ?? [];
    this.root.add(made.root);
    this.root.name = kind;
  }

  private rot(name: string, x = 0, y = 0, z = 0) {
    this.b.byName[name]?.rotation.set(x, y, z);
  }

  update(dt: number, t: number) {
    const k = 1 - Math.exp(-6 * dt);
    for (const key of ["walk", "observe", "attack"] as const) this.w[key] += ((this.pose === key ? 1 : 0) - this.w[key]) * k;
    const { walk, observe, attack } = this.w;
    let yaw = 0;
    if (this.look) {
      yaw = Math.atan2(this.look.x - this.root.position.x, this.look.z - this.root.position.z) - this.root.rotation.y;
      yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    }
    // the neck does not move smoothly: it arrives in jerks
    if ((this.twitchT -= dt) <= 0) {
      this.twitchT = 0.5 + Math.random() * 2.8;
      this.twitch = (Math.random() - 0.5) * 0.9;
    }
    this.headYaw += (THREE.MathUtils.clamp(yaw, -1.7, 1.7) - this.headYaw) * (1 - Math.exp(-dt * (this.kind === "watcher" ? 1.6 : 9)));
    const hy = this.headYaw;
    const s = Math.sin, br = s(t * 1.3);
    if (this.kind === "stalker") {
      this.phase += dt * (1.2 + this.speed * 1.9);
      const p = this.phase;
      this.b.byName.root.position.y = 1.38 + br * 0.008 + walk * Math.abs(s(p)) * 0.05 - attack * 0.32;
      this.rot("spine", 0.06 + br * 0.02 + attack * 0.45 - observe * 0.12, walk * s(p) * 0.12);
      this.rot("chest", br * 0.025 + attack * 0.25, 0, s(t * 0.4) * 0.03);
      this.rot("neck", -attack * 0.35, hy * 0.25, this.twitch * 0.25);
      this.rot("neck2", -observe * 0.2, hy * 0.3, observe * 0.35 + this.twitch * 0.2);
      this.rot("head", -attack * 0.35, hy * 0.4, observe * 0.55 + this.twitch * 0.35 + s(t * 23) * attack * 0.12);
      for (const [n, side, off] of [["L", -1, 0], ["R", 1, Math.PI]] as const) {
        const step = s(p + off);
        this.rot("hip" + n, -walk * step * 0.45 - attack * 0.5 * (side < 0 ? 1 : 0.2), 0, 0);
        this.rot("kn" + n, walk * Math.max(0, Math.cos(p + off)) * 0.8 + attack * 0.7);
        this.rot("an" + n, -walk * step * 0.15);
        this.rot("sh" + n, walk * step * 0.18 - attack * (1.5 + s(t * 17 + off) * 0.12) + br * 0.02, 0, side * (0.02 + attack * 0.25));
        this.rot("el" + n, -walk * 0.15 - attack * 0.25 + s(t * 0.9 + off) * 0.03);
        this.rot("wr" + n, attack * 0.4);
        for (let f = 0; f < 4; f++) this.rot(`f${n}${f}`, s(t * 2.1 + f * 1.7 + off) * 0.12 - attack * 0.5, 0, attack * (f - 1.5) * 0.2 * side);
      }
    } else if (this.kind === "crawler") {
      this.phase += dt * this.speed * 4.2;
      const p = this.phase;
      for (let i = 0; i < 6; i++) this.rot("s" + i, i >= 3 ? -attack * 0.28 : 0, s(p * 0.5 - i * 0.9 + t * 0.6) * (0.05 + walk * 0.14), s(p - i) * walk * 0.05);
      this.rot("neck", -observe * 0.45 - attack * 0.2, hy * 0.45);
      this.rot("head", observe * 0.15, hy * 0.5, this.twitch * 0.5 + observe * s(t * 2.2) * 0.3);
      this.rot("jaw", -(0.08 + br * 0.05 + attack * (0.7 + s(t * 19) * 0.15)));
      for (let n = 0; n < 3; n++)
        for (const [sd, side] of [["L", -1], ["R", 1]] as const) {
          const off = n * 2.1 + (side > 0 ? Math.PI : 0);
          const lift = Math.max(0, s(p + off));
          const rear = n === 0 ? attack : 0;
          this.rot(`a${n}${sd}`, 0, Math.cos(p + off) * 0.45 * walk * -side + rear * side * 0.4, side * (lift * 0.35 * walk + rear * (1.0 + s(t * 14 + off) * 0.2)));
          this.rot(`b${n}${sd}`, 0, 0, -side * (lift * 0.2 * walk - rear * 0.35));
        }
    } else {
      this.phase += dt * this.speed * 2;
      this.b.byName.root.position.y = 1.25 + br * 0.03 - attack * 0.2;
      this.rot("t1", s(t * 0.7) * 0.05 + attack * 0.3, 0, s(t * 0.5) * 0.07);
      this.rot("t2", s(t * 0.9 + 1) * 0.05 + attack * 0.25, hy * 0.3, s(t * 0.6 + 2) * 0.08);
      // the bulb turns all the way round without the legs moving
      this.rot("bulb", -observe * 0.12, hy * 0.7, this.twitch * 0.15);
      for (let i = 0; i < 3; i++) {
        const lift = Math.max(0, s(this.phase + i * 2.09)) * walk;
        this.rot("h" + i, lift * 0.2);
        this.rot("k" + i, -lift * 0.3);
      }
      this.eyes.forEach((e, i) => {
        e.scale.y = Math.sin(t * 0.7 + i * 2.3) > 0.985 ? 0.08 : 1;
        e.rotation.y = s(t * (0.6 + i * 0.13) + i) * 0.25 * (1 - observe) + (hy * 0.3) * observe;
      });
    }
  }
}

export interface Senses {
  pos: THREE.Vector3;
  forward: THREE.Vector3;
  speed: number;
  crouching: boolean;
  light: boolean;
}
export interface HuntHooks {
  audio: AudioManager;
  /** a creature reaches her: camera jolt and a shove, never damage */
  startle(from: THREE.Vector3): void;
}

/**
 * The three hunt differently. Stalker: punishes light held on it. Crawler: hears running.
 * Watcher: stays far away and is gone once she really looks at it. None of them can kill;
 * the chapter's endings are unchanged.
 */
export class Hunt {
  stalker = new Creature("stalker");
  crawler = new Creature("crawler");
  watcher = new Creature("watcher");
  readonly all = [this.stalker, this.crawler, this.watcher];
  private st = { mode: "wait", t: 0, lit: 0 };
  private cr = { mode: "roam", t: 0, i: 0, sound: 0 };
  private wa = { seen: 0, gone: 0 };
  private cols: Collider[] = [];
  private home = v(-7, 0, -6);
  private loop: [number, number][] = [[-13, 1], [-3, -4], [6, 0], [13, -5], [12, 10], [3, 3], [-13, 11]];

  reset(cols: Collider[]) {
    this.cols = cols;
    this.st = { mode: "wait", t: 4, lit: 0 };
    this.cr = { mode: "roam", t: 3, i: 0, sound: 2 };
    this.wa = { seen: 0, gone: 0 };
    this.stalker.root.position.copy(this.home);
    this.stalker.root.rotation.y = 0.5;
    this.crawler.root.position.set(-13, 0, 1);
    this.watcher.root.position.set(1.5, 0, -10);
    this.watcher.root.scale.setScalar(1);
    for (const c of this.all) {
      c.pose = "still";
      c.speed = 0;
      c.look = null;
    }
  }

  private move(c: Creature, to: THREE.Vector3, speed: number, dt: number, radius = 0.45) {
    const dx = to.x - c.root.position.x, dz = to.z - c.root.position.z, d = Math.hypot(dx, dz);
    if (d < 0.15) {
      c.speed = 0;
      return true;
    }
    const want = Math.atan2(dx, dz), diff = Math.atan2(Math.sin(want - c.root.rotation.y), Math.cos(want - c.root.rotation.y));
    c.root.rotation.y += diff * Math.min(1, dt * 7);
    c.speed = speed;
    c.root.position.x += (dx / d) * Math.min(d, speed * dt);
    c.root.position.z += (dz / d) * Math.min(d, speed * dt);
    resolveCircle(c.root.position, radius, this.cols);
    return false;
  }

  update(dt: number, t: number, p: Senses, fx: HuntHooks) {
    const head = v(p.pos.x, 1.6, p.pos.z);
    const sees = (c: Creature, cone: number, h: number) => {
      const d = c.root.position.clone().setY(h).sub(head);
      return d.normalize().dot(p.forward) > cone;
    };
    const dist = (c: Creature) => Math.hypot(c.root.position.x - p.pos.x, c.root.position.z - p.pos.z);

    // A — stalker
    {
      const c = this.stalker, st = this.st, d = dist(c);
      st.t -= dt;
      c.look = d < 14 ? head : null;
      if (st.mode === "wait") {
        c.pose = d < 10 ? "observe" : "still";
        c.speed = 0;
        st.lit = p.light && d < 11 && sees(c, 0.9, 1.7) ? st.lit + dt : Math.max(0, st.lit - dt);
        if (st.t <= 0 && (st.lit > 1.4 || d < 3.2)) {
          this.st = { mode: "lunge", t: 3, lit: 0 };
          fx.audio.shriek(c.root.position.clone().setY(2.2));
        }
      } else if (st.mode === "lunge") {
        c.pose = "attack";
        this.move(c, p.pos, 6.2, dt);
        if (d < 1.55 || st.t <= 0) {
          if (d < 1.9) fx.startle(c.root.position);
          this.st = { mode: "loom", t: 1.1, lit: 0 };
        }
      } else if (st.mode === "loom") {
        c.pose = "attack";
        c.speed = 0;
        if (st.t <= 0) this.st = { mode: "back", t: 12, lit: 0 };
      } else {
        c.pose = "walk";
        if (this.move(c, this.home, 0.9, dt) || st.t <= 0) this.st = { mode: "wait", t: 6, lit: 0 };
      }
    }
    // B — crawler
    {
      const c = this.crawler, cr = this.cr, d = dist(c);
      cr.t -= dt;
      if ((cr.sound -= dt) <= 0) {
        cr.sound = 2.5 + Math.random() * 3;
        if (d < 14) fx.audio.clicks(c.root.position.clone().setY(0.4));
      }
      const heard = !p.crouching && p.speed > 2.4 && d < 14;
      if (cr.mode === "roam" || cr.mode === "pause") {
        c.look = d < 6 ? head : null;
        if (cr.mode === "roam") {
          c.pose = "walk";
          const [x, z] = this.loop[cr.i];
          if (this.move(c, v(x, 0, z), 1.5, dt) || cr.t <= -9) Object.assign(cr, { mode: "pause", t: 2.6, i: (cr.i + 1) % this.loop.length });
        } else {
          c.pose = "observe";
          c.speed = 0;
          if (cr.t <= 0) Object.assign(cr, { mode: "roam", t: 0 });
        }
        if ((heard || d < 2.6) && cr.t > -100) {
          Object.assign(cr, { mode: "rush", t: 3.5 });
          fx.audio.growl(c.root.position.clone().setY(0.5), 1.4);
        }
      } else if (cr.mode === "rush") {
        c.pose = "walk";
        c.look = head;
        this.move(c, p.pos, 5, dt);
        if (d < 2) {
          Object.assign(cr, { mode: "rear", t: 1.2 });
          fx.audio.shriek(c.root.position.clone().setY(0.6));
          fx.startle(c.root.position);
        } else if (cr.t <= 0) Object.assign(cr, { mode: "pause", t: 2 });
      } else if (cr.mode === "rear") {
        c.pose = "attack";
        c.speed = 0;
        if (cr.t <= 0) {
          const far = [...this.loop].sort((a, b) => Math.hypot(b[0] - p.pos.x, b[1] - p.pos.z) - Math.hypot(a[0] - p.pos.x, a[1] - p.pos.z))[0];
          Object.assign(cr, { mode: "flee", t: 4, i: this.loop.indexOf(far) });
        }
      } else {
        c.pose = "walk";
        c.look = null;
        const [x, z] = this.loop[cr.i];
        if (this.move(c, v(x, 0, z), 4.2, dt) || cr.t <= 0) Object.assign(cr, { mode: "roam", t: 0 });
      }
    }
    // C — watcher
    {
      const c = this.watcher, wa = this.wa, d = dist(c);
      c.look = head;
      c.pose = wa.seen > 0.2 ? "observe" : "still";
      const facing = Math.atan2(p.pos.x - c.root.position.x, p.pos.z - c.root.position.z);
      if (wa.gone > 0) {
        wa.gone -= dt;
        c.root.scale.setScalar(Math.max(0.001, c.root.scale.x - dt * 3));
        if (wa.gone <= 0) {
          // somewhere she is not looking
          for (let i = 0; i < 24; i++) {
            const a = Math.random() * Math.PI * 2, r = 9 + Math.random() * 6;
            const q = v(p.pos.x + Math.sin(a) * r, 0, p.pos.z + Math.cos(a) * r);
            if (Math.abs(q.x) > 16 || Math.abs(q.z) > 16 || q.clone().setY(1.6).sub(head).normalize().dot(p.forward) > 0.35) continue;
            resolveCircle(q, 1, this.cols);
            c.root.position.copy(q);
            break;
          }
          c.root.rotation.y = facing;
          wa.seen = 0;
        }
      } else {
        c.root.scale.setScalar(Math.min(1, c.root.scale.x + dt * 0.8));
        wa.seen = d < 24 && sees(c, 0.965, 2.8) ? wa.seen + dt : Math.max(0, wa.seen - dt * 0.5);
        if (wa.seen > 1.4 || d < 4) {
          wa.gone = 1.6;
          fx.audio.clicks(c.root.position.clone().setY(2.8));
          fx.audio.splash(c.root.position.clone());
        }
      }
    }
    for (const c of this.all) c.update(dt, t);
  }
}

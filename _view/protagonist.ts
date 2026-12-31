/**
 * The protagonist in Chapter 3 is the SAME model the earlier chapters use (/assets/explorer.glb):
 * same geometry, materials, skeleton and locomotion clips. It ships without blendshapes, so Chapter 3
 * copies only the face geometry and adds ARKit-named morph targets to that copy. The shared template
 * that Chapters 1 and 2 render is never modified.
 */
import * as THREE from "three";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { loadCharacter } from "../character/CharacterAsset";

export interface Protagonist {
  scene: THREE.Group;
  clips: Map<string, THREE.AnimationClip>;
  speeds: Record<string, number>;
  geometries: THREE.BufferGeometry[];
}

/** landmarks of the explorer head in its bind pose (metres, the model faces -Z) */
const EYE = { x: 0.0307, y: 1.6663, z: -0.1293 };
const MOUTH_Y = 1.596;
const FACE_MESHES = ["skin", "eyes", "eyebrows", "eyelashes"];

type V3 = [number, number, number];
/** displacement of a vertex at (x,y,z); side is -1 for the character's left (-X), +1 for her right */
type Shape = (x: number, y: number, z: number, mesh: string) => V3 | null;

const g = (dx: number, sx: number, dy: number, sy: number) => Math.exp(-((dx / sx) ** 2 + (dy / sy) ** 2));
const front = (z: number) => z < -0.09;

const lidShape = (side: number, upperTo: number, lowerTo: number): Shape => (x, y, z, mesh) => {
  if (mesh === "eyes" || mesh === "eyebrows" || !front(z)) return null;
  const dx = x - side * EYE.x, dy = y - EYE.y;
  if (Math.abs(dx) > 0.024 || dy > 0.02 || dy < -0.016) return null;
  const across = Math.max(0, 1 - (dx / 0.023) ** 2);
  const up = dy >= 0;
  const target = up ? upperTo : lowerTo;
  // the lid margin travels the whole way, the skin above it follows less and less
  const w = across * (up ? THREE.MathUtils.clamp(1 - (dy - 0.007) / 0.012, 0, 1) : THREE.MathUtils.clamp(1 - (-dy - 0.006) / 0.009, 0, 1));
  if (w <= 0) return null;
  const moveY = (target - dy) * w;
  // ride over the eyeball instead of cutting through it
  const bulge = Math.abs(target - dy) > 0.004 ? -0.0042 * w * across : 0;
  return [0, moveY, bulge];
};
/** a lid offset that only shifts the margin, for squint and wide eyes */
const lidShift = (side: number, upper: number, lower: number): Shape => (x, y, z, mesh) => {
  if (mesh === "eyes" || mesh === "eyebrows" || !front(z)) return null;
  const dy = y - EYE.y, w = g(x - side * EYE.x, 0.016, Math.abs(dy) - 0.006, 0.005);
  return w < 0.02 ? null : [0, (dy >= 0 ? upper : lower) * w, 0];
};
const brow = (cx: number, sx: number, dy: number, dxIn = 0): Shape => (x, y, z, mesh) => {
  if (mesh === "eyes" || mesh === "eyelashes" || !front(z)) return null;
  const w = g(x - cx, sx, y - 1.683, 0.013);
  return w < 0.02 ? null : [dxIn * w, dy * w, 0];
};
const corner = (side: number, dx: number, dy: number, dz = 0): Shape => (x, y, z, mesh) => {
  if (mesh !== "skin" || !front(z)) return null;
  const w = g(x - side * 0.022, 0.014, y - MOUTH_Y, 0.014);
  return w < 0.02 ? null : [side * dx * w, dy * w, dz * w];
};
const jaw = (drop: number): Shape => (x, y, z, mesh) => {
  if (mesh !== "skin" || y > MOUTH_Y - 0.0015 || y < 1.525 || z > -0.06) return null;
  const w = THREE.MathUtils.clamp((y - 1.525) / 0.03, 0, 1) * Math.exp(-((x / 0.042) ** 4)) * THREE.MathUtils.clamp((-z - 0.06) / 0.06, 0, 1);
  return [0, -drop * w, drop * 0.25 * w];
};
const lips = (press: number, pucker: number, raise = 0): Shape => (x, y, z, mesh) => {
  if (mesh !== "skin" || !front(z)) return null;
  const w = g(x, 0.025, y - MOUTH_Y, 0.011);
  return w < 0.02 ? null : [-x * pucker * 14 * w, (MOUTH_Y - y) * press * w + raise * w, -pucker * w];
};
const cheek = (side: number): Shape => (x, y, z, mesh) => {
  if (mesh !== "skin" || !front(z)) return null;
  const w = g(x - side * 0.042, 0.018, y - 1.632, 0.018);
  return w < 0.02 ? null : [0, 0.0055 * w, -0.0015 * w];
};
const sneer = (side: number): Shape => (x, y, z, mesh) => {
  if (mesh !== "skin" || !front(z)) return null;
  const w = g(x - side * 0.014, 0.01, y - 1.628, 0.012);
  return w < 0.02 ? null : [0, 0.0045 * w, 0];
};
/** eyeballs turn about their own centre */
const gaze = (side: number, yaw: number, pitch: number): Shape => (x, y, z, mesh) => {
  if (mesh !== "eyes" || Math.sign(x) !== side) return null;
  const rx = x - side * EYE.x, ry = y - EYE.y, rz = z - EYE.z;
  return [-rz * yaw, -rz * pitch, rx * yaw + ry * pitch];
};
const sum = (...shapes: Shape[]): Shape => (x, y, z, mesh) => {
  let out: V3 | null = null;
  for (const s of shapes) {
    const d = s(x, y, z, mesh);
    if (d) out = out ? [out[0] + d[0], out[1] + d[1], out[2] + d[2]] : d;
  }
  return out;
};

const L = -1, R = 1;
export const SHAPES: Record<string, Shape> = {
  EyeBlinkLeft: lidShape(L, -0.0028, -0.0036), EyeBlinkRight: lidShape(R, -0.0028, -0.0036),
  EyeSquintLeft: lidShift(L, -0.0022, 0.0028), EyeSquintRight: lidShift(R, -0.0022, 0.0028),
  EyeWideLeft: lidShift(L, 0.0036, -0.0008), EyeWideRight: lidShift(R, 0.0036, -0.0008),
  BrowInnerUp: brow(0, 0.026, 0.0085),
  BrowDownLeft: brow(L * 0.022, 0.024, -0.0058, 0.0022), BrowDownRight: brow(R * 0.022, 0.024, -0.0058, -0.0022),
  BrowOuterUpLeft: brow(L * 0.046, 0.018, 0.0075), BrowOuterUpRight: brow(R * 0.046, 0.018, 0.0075),
  MouthFrownLeft: corner(L, 0.001, -0.0085), MouthFrownRight: corner(R, 0.001, -0.0085),
  MouthSmileLeft: corner(L, 0.005, 0.0072, 0.002), MouthSmileRight: corner(R, 0.005, 0.0072, 0.002),
  MouthStretchLeft: corner(L, 0.0075, -0.0035), MouthStretchRight: corner(R, 0.0075, -0.0035),
  MouthDimpleLeft: corner(L, 0.0025, 0, 0.004), MouthDimpleRight: corner(R, 0.0025, 0, 0.004),
  MouthPressLeft: lips(0.55, 0), MouthPressRight: lips(0, -0.0008),
  MouthPucker: lips(0.1, 0.006), MouthFunnel: sum(lips(0, 0.0045), jaw(0.006)),
  MouthShrugLower: lips(0, 0, 0.0035),
  JawOpen: jaw(0.02),
  CheekSquintLeft: cheek(L), CheekSquintRight: cheek(R),
  NoseSneerLeft: sneer(L), NoseSneerRight: sneer(R),
  EyeLookOutRight: gaze(R, 0.34, 0), EyeLookInLeft: gaze(L, 0.34, 0),
  EyeLookOutLeft: gaze(L, -0.34, 0), EyeLookInRight: gaze(R, -0.34, 0),
  EyeLookUpLeft: gaze(L, 0, 0.2), EyeLookUpRight: gaze(R, 0, 0.2),
  EyeLookDownLeft: gaze(L, 0, -0.22), EyeLookDownRight: gaze(R, 0, -0.22),
  v_PP: lips(0.6, 0), v_FF: lips(0.3, 0, 0.0025), v_TH: jaw(0.005), v_DD: jaw(0.004), v_kk: jaw(0.005),
  v_CH: sum(lips(0, 0.0035), jaw(0.003)), v_SS: sum(corner(L, 0.003, 0), corner(R, 0.003, 0), jaw(0.002)),
  v_nn: jaw(0.0035), v_RR: sum(lips(0, 0.002), jaw(0.004)), v_aa: jaw(0.013),
  v_E: sum(jaw(0.007), corner(L, 0.004, 0), corner(R, 0.004, 0)), v_I: sum(jaw(0.004), corner(L, 0.0045, 0.001), corner(R, 0.0045, 0.001)),
  v_O: sum(jaw(0.01), lips(0, 0.0045)), v_U: sum(jaw(0.004), lips(0, 0.006)),
};

/** returns a geometry copy carrying every shape; positions in the copy are untouched */
function morphed(mesh: THREE.SkinnedMesh) {
  const geo = mesh.geometry.clone();
  const pos = geo.attributes.position;
  const rest: V3[] = [];
  const inverse: THREE.Matrix3[] = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const toWorld = (i: number, v: THREE.Vector3) => mesh.applyBoneTransform(i, v).applyMatrix4(mesh.matrixWorld);
  for (let i = 0; i < pos.count; i++) {
    toWorld(i, a.fromBufferAttribute(pos, i));
    rest.push([a.x, a.y, a.z]);
    if (a.y < 1.5) continue;
    // linear part of the bind-pose transform for this vertex, to bring world offsets back to mesh space
    const m = new THREE.Matrix3();
    const cols: number[] = [];
    for (const axis of [0, 1, 2]) {
      b.fromBufferAttribute(pos, i);
      b.setComponent(axis, b.getComponent(axis) + 1);
      toWorld(i, b).sub(c.set(...rest[i]));
      cols.push(b.x, b.y, b.z);
    }
    m.set(cols[0], cols[3], cols[6], cols[1], cols[4], cols[7], cols[2], cols[5], cols[8]);
    inverse[i] = m.invert();
  }
  geo.morphTargetsRelative = true;
  geo.morphAttributes.position = Object.entries(SHAPES).map(([name, shape]) => {
    const data = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      if (!inverse[i]) continue;
      const d = shape(...rest[i], mesh.name);
      if (!d) continue;
      a.set(...d).applyMatrix3(inverse[i]).toArray(data, i * 3);
    }
    const attr = new THREE.Float32BufferAttribute(data, 3);
    attr.name = name;
    return attr;
  });
  return geo;
}

export async function loadProtagonist(): Promise<Protagonist> {
  const t = await loadCharacter();
  const scene = clone(t.scene) as THREE.Group;
  scene.updateMatrixWorld(true);
  const geometries: THREE.BufferGeometry[] = [];
  scene.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh;
    if (!mesh.isSkinnedMesh || !FACE_MESHES.includes(mesh.name)) return;
    mesh.skeleton.update();
    mesh.geometry = morphed(mesh);
    mesh.updateMorphTargets();
    geometries.push(mesh.geometry);
  });
  return { scene, clips: t.clips, speeds: t.speeds, geometries };
}

/** Chapter 3 bone name -> this skeleton */
export const EXPLORER_BONES: Record<string, string> = {
  Pelvis: "Hips", Spine: "Spine", Spine1: "Spine1", Spine2: "Spine2", Neck: "Neck", Head: "Head",
  ...Object.fromEntries((["L", "R"] as const).flatMap((s) => {
    const side = s === "L" ? "Left" : "Right";
    return [["Clavicle", "Shoulder"], ["UpperArm", "Arm"], ["Forearm", "ForeArm"], ["Hand", "Hand"], ["Thigh", "UpLeg"], ["Calf", "Leg"], ["Foot", "Foot"]].map(([a, b]) => [`${s}_${a}`, side + b]);
  })),
};

/** the Chapter 3 screenplay names Rocketbox clips; these are her own equivalents */
export function explorerClip(name: string) {
  if (/run/.test(name)) return "run";
  if (/walk/.test(name)) return "walk";
  if (/crouch/.test(name)) return "crouch_idle";
  return "idle";
}

export const EYE_LOCAL = { left: new THREE.Vector3(-EYE.x, EYE.y, EYE.z), right: new THREE.Vector3(EYE.x, EYE.y, EYE.z) };

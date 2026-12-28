import * as THREE from "three";
import { textures } from "../world/Materials";

type V3 = [number, number, number];

/** name, parent index, bind position */
const BONES: [string, number, V3][] = [
  ["hips", -1, [0, 1.3, 0]], ["spine", 0, [0, 1.52, -0.035]], ["chest", 1, [0, 1.76, -0.06]], ["neck", 2, [0, 2.06, -0.02]], ["head", 3, [0, 2.23, 0.03]],
  ["armL", 2, [0.23, 1.97, -0.04]], ["foreL", 5, [0.34, 1.49, -0.08]], ["handL", 6, [0.41, 0.98, 0]],
  ["armR", 2, [-0.23, 1.97, -0.04]], ["foreR", 8, [-0.34, 1.49, -0.08]], ["handR", 9, [-0.41, 0.98, 0]],
  ["thighL", 0, [0.11, 1.26, 0]], ["shinL", 11, [0.145, 0.69, 0.035]], ["footL", 12, [0.165, 0.09, -0.025]],
  ["thighR", 0, [-0.11, 1.26, 0]], ["shinR", 14, [-0.145, 0.69, 0.035]], ["footR", 15, [-0.165, 0.09, -0.025]],
];

interface Cap { a: THREE.Vector3; b: THREE.Vector3; ra: number; rb: number; bone: number; cut?: boolean; k?: number }

function capsules(): Cap[] {
  const out: Cap[] = [];
  const C = (a: V3, b: V3, ra: number, rb: number, bone: number, k = 0.028, cut = false) =>
    out.push({ a: new THREE.Vector3(...a), b: new THREE.Vector3(...b), ra, rb, bone, cut, k });
  // pelvis, wasted belly, ribcage
  C([-0.09, 1.3, 0], [0.09, 1.3, 0], 0.07, 0.07, 0, 0.05);
  C([0, 1.34, -0.01], [0, 1.6, -0.035], 0.072, 0.052, 1, 0.06);
  C([0, 1.66, -0.05], [0, 1.9, -0.045], 0.1, 0.125, 2, 0.06);
  C([-0.19, 1.98, -0.045], [0.19, 1.98, -0.045], 0.062, 0.062, 2, 0.06);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const y = 1.66 + i * 0.052, w = 0.085 + i * 0.008;
      C([0.012 * s, y - 0.025, 0.058 + i * 0.002], [s * w, y, 0.04], 0.009, 0.012, 2, 0.012);
      C([s * w, y, 0.04], [s * (w + 0.025), y + 0.02, -0.05], 0.012, 0.011, 2, 0.012);
    }
    C([s * 0.01, 2.01, 0.01], [s * 0.19, 2.02, -0.02], 0.016, 0.02, 2, 0.015); // collarbones
    C([s * 0.08, 1.86, -0.13], [s * 0.16, 1.98, -0.11], 0.03, 0.022, 2, 0.03); // shoulder blades
    C([s * 0.09, 1.34, 0.05], [s * 0.015, 1.26, 0.07], 0.022, 0.018, 0, 0.02);
    // arms: stringy muscle with knotted joints
    const arm = s > 0 ? 5 : 8;
    const sh: V3 = [s * 0.23, 1.97, -0.04], el: V3 = [s * 0.34, 1.49, -0.08], wr: V3 = [s * 0.41, 0.98, 0];
    C(sh, [s * 0.285, 1.73, -0.06], 0.055, 0.038, arm);
    C([s * 0.285, 1.73, -0.06], el, 0.038, 0.022, arm);
    C(el, [s * 0.34, 1.47, -0.09], 0.034, 0.034, arm + 1, 0.015);
    C(el, [s * 0.375, 1.27, -0.045], 0.026, 0.035, arm + 1);
    C([s * 0.375, 1.27, -0.045], wr, 0.035, 0.016, arm + 1);
    C([s * 0.355, 1.45, -0.05], [s * 0.405, 1.0, 0.02], 0.012, 0.009, arm + 1, 0.012);
    C(wr, [s * 0.425, 0.86, 0.015], 0.02, 0.03, arm + 2, 0.015);
    // legs
    const leg = s > 0 ? 11 : 14;
    const hp: V3 = [s * 0.11, 1.26, 0], kn: V3 = [s * 0.145, 0.69, 0.035], an: V3 = [s * 0.165, 0.09, -0.025];
    C(hp, [s * 0.13, 0.98, 0.028], 0.068, 0.048, leg);
    C([s * 0.13, 0.98, 0.028], kn, 0.048, 0.028, leg);
    C(kn, [s * 0.146, 0.67, 0.055], 0.04, 0.04, leg + 1, 0.015);
    C(kn, [s * 0.15, 0.48, 0.0], 0.028, 0.045, leg + 1);
    C([s * 0.15, 0.48, 0.0], an, 0.045, 0.018, leg + 1);
    C(an, [s * 0.175, 0.04, 0.12], 0.03, 0.028, leg + 2, 0.02);
    C(an, [s * 0.16, 0.04, -0.06], 0.024, 0.026, leg + 2, 0.02);
  }
  // vertebrae
  for (let i = 0; i < 13; i++) {
    const y = 1.34 + i * 0.055, z = y > 1.64 ? -0.165 + Math.abs(y - 1.85) * 0.12 : -0.092;
    C([0, y, z], [0, y + 0.01, z - 0.008], 0.017, 0.015, y > 1.66 ? 2 : 1, 0.018);
  }
  // neck with tendons
  C([0, 2.02, -0.04], [0, 2.22, 0.005], 0.045, 0.034, 3);
  for (const s of [-1, 1]) C([s * 0.02, 2.02, 0.01], [s * 0.04, 2.21, 0.01], 0.011, 0.012, 3, 0.012);
  // long skull, brow, cheekbones, hanging jaw
  C([0, 2.27, 0.02], [0, 2.4, -0.015], 0.083, 0.07, 4, 0.03);
  C([-0.045, 2.315, 0.082], [0.045, 2.32, 0.082], 0.022, 0.02, 4, 0.02);
  for (const s of [-1, 1]) C([s * 0.052, 2.245, 0.062], [s * 0.018, 2.18, 0.09], 0.02, 0.014, 4, 0.018);
  C([-0.028, 2.15, 0.072], [0.028, 2.152, 0.072], 0.016, 0.018, 4, 0.02);
  C([0, 2.17, 0.02], [0, 2.145, 0.075], 0.022, 0.017, 4, 0.02);
  // cuts: eye sockets, torn mouth, hollow gut
  C([0.038, 2.283, 0.11], [0.041, 2.28, 0.095], 0.022, 0.022, 4, 0.01, true);
  C([-0.038, 2.283, 0.11], [-0.041, 2.275, 0.095], 0.022, 0.022, 4, 0.01, true);
  C([-0.024, 2.192, 0.105], [0.024, 2.19, 0.105], 0.017, 0.017, 4, 0.008, true);
  C([0, 1.52, 0.09], [0, 1.44, 0.11], 0.07, 0.055, 1, 0.03, true);
  return out;
}

function segDist(p: THREE.Vector3, c: Cap) {
  const bax = c.b.x - c.a.x, bay = c.b.y - c.a.y, baz = c.b.z - c.a.z;
  const pax = p.x - c.a.x, pay = p.y - c.a.y, paz = p.z - c.a.z;
  const h = Math.max(0, Math.min(1, (pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz || 1)));
  return Math.hypot(pax - bax * h, pay - bay * h, paz - baz * h) - (c.ra + (c.rb - c.ra) * h);
}

const hash = (x: number, y: number, z: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
function noise3(x: number, y: number, z: number) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const f = (t: number) => t * t * (3 - 2 * t);
  const fx = f(x - ix), fy = f(y - iy), fz = f(z - iz);
  const L = THREE.MathUtils.lerp;
  const plane = (dz: number) => L(L(hash(ix, iy, iz + dz), hash(ix + 1, iy, iz + dz), fx), L(hash(ix, iy + 1, iz + dz), hash(ix + 1, iy + 1, iz + dz), fx), fy);
  return L(plane(0), plane(1), fz);
}

/** Polygonise the capsule field with surface nets, then skin it to the skeleton. */
function bodyGeometry() {
  const caps = capsules();
  const step = 0.0125;
  const min = new THREE.Vector3(-0.53, -0.01, -0.23);
  const nx = 86, ny = 202, nz = 43;
  const field = new Float32Array(nx * ny * nz).fill(1);
  const idx = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  const p = new THREE.Vector3();
  for (const c of caps) {
    const m = Math.max(c.ra, c.rb) + 0.07;
    const lo = (a: number, b: number, o: number) => Math.max(0, Math.floor((Math.min(a, b) - m - o) / step));
    const hi = (a: number, b: number, o: number, n: number) => Math.min(n - 1, Math.ceil((Math.max(a, b) + m - o) / step));
    for (let k = lo(c.a.z, c.b.z, min.z); k <= hi(c.a.z, c.b.z, min.z, nz); k++)
      for (let j = lo(c.a.y, c.b.y, min.y); j <= hi(c.a.y, c.b.y, min.y, ny); j++)
        for (let i = lo(c.a.x, c.b.x, min.x); i <= hi(c.a.x, c.b.x, min.x, nx); i++) {
          p.set(min.x + i * step, min.y + j * step, min.z + k * step);
          const d = segDist(p, c), n = idx(i, j, k), cur = field[n], s = c.k!;
          if (c.cut) field[n] = Math.max(cur, -d);
          else {
            const h = Math.max(s - Math.abs(cur - d), 0) / s;
            field[n] = Math.min(cur, d) - h * h * s * 0.25;
          }
        }
  }
  const cell = new Int32Array(nx * ny * nz).fill(-1);
  const verts: number[] = [];
  const corners = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const v = corners.map(([a, b, c]) => field[idx(i + a, j + b, k + c)]);
        let mask = 0;
        for (let q = 0; q < 8; q++) if (v[q] < 0) mask |= 1 << q;
        if (mask === 0 || mask === 255) continue;
        let x = 0, y = 0, z = 0, n = 0;
        for (const [a, b] of edges) {
          if (v[a] < 0 === v[b] < 0) continue;
          const t = v[a] / (v[a] - v[b]);
          x += corners[a][0] + (corners[b][0] - corners[a][0]) * t;
          y += corners[a][1] + (corners[b][1] - corners[a][1]) * t;
          z += corners[a][2] + (corners[b][2] - corners[a][2]) * t;
          n++;
        }
        cell[idx(i, j, k)] = verts.length / 3;
        verts.push(min.x + (i + x / n) * step, min.y + (j + y / n) * step, min.z + (k + z / n) * step);
      }
  const tris: number[] = [];
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) tris.push(a, c, b, a, d, c);
    else tris.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const s = field[idx(i, j, k)] < 0;
        if (s !== field[idx(i + 1, j, k)] < 0) quad(cell[idx(i, j - 1, k - 1)], cell[idx(i, j, k - 1)], cell[idx(i, j, k)], cell[idx(i, j - 1, k)], !s);
        if (s !== field[idx(i, j + 1, k)] < 0) quad(cell[idx(i - 1, j, k - 1)], cell[idx(i - 1, j, k)], cell[idx(i, j, k)], cell[idx(i, j, k - 1)], !s);
        if (s !== field[idx(i, j, k + 1)] < 0) quad(cell[idx(i - 1, j - 1, k)], cell[idx(i, j - 1, k)], cell[idx(i, j, k)], cell[idx(i - 1, j, k)], !s);
      }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
  g.setIndex(tris);
  g.computeVertexNormals();
  const pos = g.attributes.position, nor = g.attributes.normal;
  const count = pos.count;
  const skinI = new Uint16Array(count * 4), skinW = new Float32Array(count * 4), col = new Float32Array(count * 3);
  const solid = caps.filter((c) => !c.cut);
  const best = new Float32Array(BONES.length);
  for (let v = 0; v < count; v++) {
    p.fromBufferAttribute(pos, v);
    best.fill(9);
    for (const c of solid) {
      const d = segDist(p, c);
      if (d < best[c.bone]) best[c.bone] = d;
    }
    let a = 0, b = -1;
    for (let i = 1; i < best.length; i++) if (best[i] < best[a]) a = i;
    for (let i = 0; i < best.length; i++) if (i !== a && (b < 0 || best[i] < best[b])) b = i;
    // only blend bones that are actually connected, so legs and arms never stick together
    const linked = BONES[a][1] === b || BONES[b][1] === a;
    const wb = linked ? Math.exp(-(best[b] - best[a]) / 0.022) : 0;
    skinI.set([a, b, 0, 0], v * 4);
    skinW.set([1 / (1 + wb), wb / (1 + wb), 0, 0], v * 4);
    // sinewy striations
    const fib = noise3(p.x * 150, p.y * 24, p.z * 150), lump = noise3(p.x * 34, p.y * 34, p.z * 34);
    const d = (fib - 0.5) * 0.0075 + (lump - 0.5) * 0.008;
    pos.setXYZ(v, p.x + nor.getX(v) * d, p.y + nor.getY(v) * d, p.z + nor.getZ(v) * d);
    const shade = 0.45 + fib * 0.65 + (lump - 0.5) * 0.4;
    const flesh = Math.max(0, noise3(p.x * 11 + 9, p.y * 11, p.z * 11) - 0.66) * 2.2;
    col.set([shade * (1 + flesh * 0.7), shade, shade * 0.96], v * 3);
  }
  g.computeVertexNormals();
  g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(skinI, 4));
  g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(skinW, 4));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
}

function skinMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0x1f1e1d, roughness: 0.4, metalness: 0.2, vertexColors: true });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.tSkin = { value: textures.skin };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vBind; varying vec3 vBindN;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvBind = position; vBindN = normal;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vBind; varying vec3 vBindN; uniform sampler2D tSkin;")
      .replace("#include <map_fragment>", `
        vec3 bw = pow(abs(normalize(vBindN)), vec3(4.0)); bw /= (bw.x+bw.y+bw.z);
        vec3 sk = texture2D(tSkin, vBind.zy*2.3).rgb*bw.x + texture2D(tSkin, vBind.xz*2.3).rgb*bw.y + texture2D(tSkin, vBind.xy*2.3).rgb*bw.z;
        diffuseColor.rgb *= sk*1.9;`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(roughness + (0.18 - sk.r)*1.4, 0.22, 0.8);");
  };
  return m;
}

export class EntityModel {
  root = new THREE.Group();
  bones: Record<string, THREE.Bone> = {};
  private fingers: THREE.Object3D[] = [];
  private eyes: THREE.Mesh[] = [];

  constructor() {
    const list = BONES.map(([name]) => {
      const b = new THREE.Bone();
      b.name = name;
      this.bones[name] = b;
      return b;
    });
    BONES.forEach(([, parent, p], i) => {
      if (parent < 0) list[i].position.set(...p);
      else {
        const q = BONES[parent][2];
        list[i].position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
        list[parent].add(list[i]);
      }
    });
    const mat = skinMaterial();
    const mesh = new THREE.SkinnedMesh(bodyGeometry(), mat);
    mesh.add(list[0]);
    mesh.updateMatrixWorld(true);
    mesh.bind(new THREE.Skeleton(list));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    this.root.add(mesh);

    const claw = new THREE.MeshStandardMaterial({ color: 0x0c0a09, roughness: 0.3, metalness: 0.2 });
    const flesh = new THREE.MeshStandardMaterial({ color: 0x151210, roughness: 0.45 });
    const seg = (parent: THREE.Object3D, len: number, r0: number, r1: number, m: THREE.Material) => {
      const g = new THREE.CylinderGeometry(r1, r0, len, 8);
      g.translate(0, -len / 2, 0);
      const mm = new THREE.Mesh(g, m);
      mm.castShadow = true;
      const knuckle = new THREE.Mesh(new THREE.SphereGeometry(r0 * 1.12, 8, 6), m);
      parent.add(mm, knuckle);
    };
    // long jointed fingers with claws
    for (const s of [1, -1]) {
      const hand = this.bones[s > 0 ? "handL" : "handR"];
      for (let f = 0; f < 4; f++) {
        let parent: THREE.Object3D = new THREE.Group();
        parent.position.set(s * (0.015 + (f === 3 ? -0.04 : 0)), f === 3 ? -0.05 : -0.11, f === 3 ? 0.035 : -0.035 + f * 0.033);
        parent.rotation.z = s * (f === 3 ? -0.2 : 0.06);
        parent.rotation.x = f === 3 ? -0.5 : (f - 1) * -0.1;
        hand.add(parent);
        const lens = f === 3 ? [0.07, 0.06, 0.05] : [0.1, 0.095, 0.09];
        lens.forEach((len, i) => {
          const j = new THREE.Group();
          if (i) j.position.y = -lens[i - 1];
          parent.add(j);
          seg(j, len, 0.013 - i * 0.0032, i === 2 ? 0.0008 : 0.0098 - i * 0.003, i === 2 ? claw : flesh);
          this.fingers.push(j);
          parent = j;
        });
      }
      const foot = this.bones[s > 0 ? "footL" : "footR"];
      for (let t = 0; t < 3; t++) {
        const g = new THREE.Group();
        g.position.set((t - 1) * 0.03, -0.055, 0.14);
        g.rotation.set(-Math.PI / 2, 0, (t - 1) * 0.2, "ZXY");
        seg(g, 0.11, 0.015, 0.002, claw);
        foot.add(g);
      }
    }
    // eyes and teeth
    const head = this.bones.head;
    for (const [x, r, i] of [[0.039, 0.0095, 7], [-0.039, 0.0055, 2.2]] as const) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xe8f4ee, emissiveIntensity: i }));
      e.position.set(x, 0.05, 0.064);
      head.add(e);
      this.eyes.push(e);
    }
    const tooth = new THREE.MeshStandardMaterial({ color: 0x8a8168, roughness: 0.4 });
    for (let i = 0; i < 8; i++) {
      for (const up of [1, -1]) {
        const t = new THREE.Mesh(new THREE.ConeGeometry(0.0035, 0.018 + ((i * 7 + up + 2) % 3) * 0.005, 5), tooth);
        t.position.set(-0.022 + i * 0.0063, -0.04 + up * 0.013, 0.075 - Math.abs(i - 3.5) * 0.002);
        t.rotation.x = up > 0 ? Math.PI : 0;
        head.add(t);
      }
    }
  }

  private p: Record<string, number> = {};
  private phase = 0;
  private jerkT = 1;
  private jerk = new THREE.Vector3();
  /** fired when a foot strikes the ground */
  onFootfall: () => void = () => {};

  /** Procedural animation: gait, posture, head tracking and unnatural twitches. */
  animate(dt: number, t: number, speed: number, mode: "idle" | "walk" | "investigate" | "search" | "run" | "attack" | "stare", look?: THREE.Vector3) {
    const b = this.bones;
    const prev = Math.floor(this.phase / Math.PI);
    const run = mode === "run";
    this.phase += speed * dt * (run ? 2.3 : 2.7);
    if (speed > 0.1 && Math.floor(this.phase / Math.PI) !== prev) this.onFootfall();
    const moving = Math.min(1, speed / 1.2);
    this.jerkT -= dt;
    if (this.jerkT < 0) {
      this.jerkT = 0.4 + Math.random() * (mode === "stare" ? 3 : 1.8);
      this.jerk.set((Math.random() - 0.5) * 0.25, (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.9);
    }
    const set = (key: string, v: number, rate = 8) => (this.p[key] = THREE.MathUtils.damp(this.p[key] ?? 0, v, rate, dt));
    const breathe = Math.sin(t * 1.9);
    const hunch = { idle: 0.04, walk: 0.1, investigate: 0.3, search: 0.2, run: 0.46, attack: 0.5, stare: 0 }[mode];
    const h = set("hunch", hunch, 4);
    b.spine.rotation.set(h * 0.55, Math.sin(this.phase) * 0.08 * moving, Math.sin(t * 0.6) * 0.02);
    b.chest.rotation.set(h * 0.55 + breathe * 0.025, -Math.sin(this.phase) * 0.12 * moving, 0);
    b.chest.scale.set(1 + breathe * 0.014, 1, 1 + breathe * 0.025);

    // head tracks the look target independently of the body
    let yaw = 0, pitch = 0;
    if (look) {
      const l = this.root.worldToLocal(look.clone());
      yaw = THREE.MathUtils.clamp(Math.atan2(l.x, l.z), -1.2, 1.2);
      pitch = THREE.MathUtils.clamp(Math.atan2(2.25 - l.y, Math.hypot(l.x, l.z)), -0.5, 0.8);
    } else if (mode === "search") yaw = Math.sin(t * 1.3) * 1.15;
    const hy = set("headY", yaw, 6), hx = set("headX", pitch - h * 0.95, 6);
    const tilt = set("tilt", mode === "investigate" ? 0.55 : mode === "stare" ? 0.28 : 0, 3);
    const jx = set("jx", this.jerk.x, 26), jz = set("jz", this.jerk.z * (mode === "run" ? 0.3 : 0.55), 26);
    b.neck.rotation.set(hx * 0.45, hy * 0.45, tilt * 0.4);
    b.head.rotation.set(hx * 0.55 + jx, hy * 0.55, tilt * 0.6 + jz);

    const stride = run ? 0.72 : 0.4;
    for (const [side, off] of [["L", 0], ["R", Math.PI]] as const) {
      const s = side === "L" ? 1 : -1;
      const ph = this.phase + off;
      b["thigh" + side].rotation.x = set("th" + side, -Math.sin(ph) * stride * moving - h * 0.45, 14);
      b["shin" + side].rotation.x = set("sh" + side, (Math.max(0, Math.cos(ph)) * (run ? 1.5 : 0.9) + 0.06) * moving + h * 0.85, 14);
      b["foot" + side].rotation.x = -(b["thigh" + side].rotation.x + b["shin" + side].rotation.x) * 0.9;
      let ax = Math.sin(ph) * stride * 0.6 * moving - h * 0.5, fx = -0.12 - Math.max(0, Math.sin(-ph)) * 0.3 * moving, az = s * (0.02 + breathe * 0.012), hz = 0;
      if (run) { ax = -0.75 + Math.sin(ph) * 0.5; fx = -0.55 - Math.cos(ph) * 0.25; az = s * 0.25; }
      if (mode === "attack") { ax = -1.65 + Math.sin(t * 17 + off) * 0.18; fx = -0.45; az = s * 0.1; hz = -s * 0.2; }
      if (mode === "investigate" && side === "L") { ax = -0.55; fx = -0.95; }
      b["arm" + side].rotation.set(set("ax" + side, ax, 9), 0, set("az" + side, az, 9));
      b["fore" + side].rotation.x = set("fx" + side, fx, 9);
      b["hand" + side].rotation.set(Math.sin(t * 2.3 + off) * 0.08, 0, hz);
    }
    this.fingers.forEach((f, i) => {
      const open = mode === "attack" || run ? -0.05 : 0.2;
      f.rotation.z = (i < 12 ? -1 : 1) * (open + Math.sin(t * 2.6 + i * 1.7) * 0.09);
    });
    // keep the lowest foot on the floor (no sliding up into the air)
    b.hips.position.y = 1.3;
    b.hips.rotation.z = Math.sin(this.phase) * 0.05 * moving;
    this.root.updateMatrixWorld(true);
    const v = new THREE.Vector3();
    const low = Math.min(b.footL.getWorldPosition(v).y, b.footR.getWorldPosition(v).y) - this.root.getWorldPosition(v).y;
    b.hips.position.y += 0.085 - low;
    (this.eyes[0].material as THREE.MeshStandardMaterial).emissiveIntensity = mode === "run" || mode === "attack" ? 12 : 6;
  }
}

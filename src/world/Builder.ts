import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { decalTexture, mats, MatName, signTexture } from "./Materials";
import type { Language } from "../game/GameState";
import { translateText } from "../i18n/Localization";

export interface Collider {
  minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number;
  off?: boolean;
  /** glass: blocks movement but not sight */
  clear?: boolean;
  door?: string;
}

const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const ONE = new THREE.Vector3(1, 1, 1);

/** Collects static geometry per material & chunk, then merges it to keep draw calls low. */
export class Builder {
  readonly group = new THREE.Group();
  readonly colliders: Collider[] = [];
  private buckets = new Map<string, { mat: THREE.Material; geos: THREE.BufferGeometry[] }>();
  private language: Language = "en";
  private signs: Array<{ mesh: THREE.Mesh; lines: string[]; bg: string; fg: string; width: number; height: number }> = [];

  /** Re-render physical room signs when the player changes the game language. */
  setLanguage(language: Language) {
    if (this.language === language) return;
    this.language = language;
    for (const sign of this.signs) {
      const material = sign.mesh.material as THREE.MeshStandardMaterial;
      const previous = material.map;
      material.map = signTexture(sign.lines.map((line) => translateText(line, language)), sign.bg, sign.fg, 512, Math.round((512 * sign.height) / sign.width));
      material.needsUpdate = true;
      previous?.dispose();
    }
  }

  add(mat: MatName, geo: THREE.BufferGeometry, m: THREE.Matrix4) {
    const material = mats[mat];
    let g = geo.index ? geo.toNonIndexed() : geo;
    g.applyMatrix4(m);
    // world-space box mapping so textures never stretch
    const p = g.attributes.position, n = g.attributes.normal;
    const s = material.userData.scale as number || 1;
    const uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
      let u: number, v: number;
      if (ay > ax && ay > az) { u = p.getX(i); v = p.getZ(i); }
      else if (ax > az) { u = p.getZ(i); v = p.getY(i); }
      else { u = p.getX(i); v = p.getY(i); }
      uv[i * 2] = u / s;
      uv[i * 2 + 1] = v / s;
    }
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    g.computeBoundingBox();
    const c = g.boundingBox!.min;
    const key = `${mat}|${Math.floor(c.x / 14)}|${Math.floor(c.z / 14)}`;
    let b = this.buckets.get(key);
    if (!b) this.buckets.set(key, (b = { mat: material, geos: [] }));
    b.geos.push(g);
  }

  collide(x: number, z: number, w: number, d: number, y0 = 0, y1 = 3, clear = false) {
    const c: Collider = { minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, minY: y0, maxY: y1, clear };
    this.colliders.push(c);
    return c;
  }

  box(mat: MatName, x: number, y: number, z: number, w: number, h: number, d: number, ry = 0, rx = 0, rz = 0) {
    tmpM.compose(new THREE.Vector3(x, y, z), tmpQ.setFromEuler(new THREE.Euler(rx, ry, rz, "YXZ")), ONE);
    this.add(mat, new THREE.BoxGeometry(w, h, d), tmpM);
  }
  soft(mat: MatName, x: number, y: number, z: number, w: number, h: number, d: number, ry = 0, r = 0.06, rx = 0) {
    tmpM.compose(new THREE.Vector3(x, y, z), tmpQ.setFromEuler(new THREE.Euler(rx, ry, 0, "YXZ")), ONE);
    this.add(mat, new RoundedBoxGeometry(w, h, d, 2, Math.min(r, h / 2.1, w / 2.1, d / 2.1)), tmpM);
  }
  cyl(mat: MatName, x: number, y: number, z: number, r: number, h: number, seg = 10, rx = 0, rz = 0, rTop = r, ry = 0) {
    tmpM.compose(new THREE.Vector3(x, y, z), tmpQ.setFromEuler(new THREE.Euler(rx, ry, rz, "YXZ")), ONE);
    this.add(mat, new THREE.CylinderGeometry(rTop, r, h, seg), tmpM);
  }
  ball(mat: MatName, x: number, y: number, z: number, r: number, sy = 1, sx = 1, sz = 1) {
    tmpM.compose(new THREE.Vector3(x, y, z), tmpQ.identity(), new THREE.Vector3(sx, sy, sz));
    this.add(mat, new THREE.SphereGeometry(r, 12, 9), tmpM);
  }
  torus(mat: MatName, x: number, y: number, z: number, R: number, r: number, rx = 0, ry = 0, arc = Math.PI * 2) {
    tmpM.compose(new THREE.Vector3(x, y, z), tmpQ.setFromEuler(new THREE.Euler(rx, ry, 0, "YXZ")), ONE);
    this.add(mat, new THREE.TorusGeometry(R, r, 8, 20, arc), tmpM);
  }
  /** Sagging cable / bent pipe through the given points. */
  tube(mat: MatName, pts: [number, number, number][], r: number) {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    this.add(mat, new THREE.TubeGeometry(curve, pts.length * 8, r, 6), tmpM.identity());
  }

  /** Wall running along X (axis "x") or Z, with door / window gaps. */
  wall(axis: "x" | "z", from: number, to: number, at: number, gaps: { c: number; w: number; win?: boolean }[] = [], opts: { mat?: MatName; low?: MatName; h?: number; t?: number } = {}) {
    const { mat = "plaster", low, h = 3.2, t = 0.2 } = opts;
    const seg = (a: number, b: number, y0: number, y1: number, collide: boolean, clear = false) => {
      if (b - a < 0.01) return;
      const c = (a + b) / 2, len = b - a;
      const place = (m: MatName, p: number, q: number, extra = 0) => {
        if (q <= p) return;
        if (axis === "x") this.box(m, c, (p + q) / 2, at, len, q - p, t + extra);
        else this.box(m, at, (p + q) / 2, c, t + extra, q - p, len);
      };
      if (!clear) {
        if (low) {
          place(low, y0, Math.min(y1, 1.45), 0.012);
          place(mat, Math.max(y0, 1.45), y1);
          if (y0 < 1.45 && y1 > 1.45) place("metalDark", 1.43, 1.48, 0.04);
        } else place(mat, y0, y1);
        if (y0 === 0) place("metalDark", 0, 0.09, 0.03);
      }
      if (collide) {
        if (axis === "x") this.collide(c, at, len, t, y0, clear ? y1 : y1, clear);
        else this.collide(at, c, t, len, y0, y1, clear);
      }
    };
    let cur = from;
    for (const g of [...gaps].sort((a, b) => a.c - b.c)) {
      const a = g.c - g.w / 2, b = g.c + g.w / 2;
      seg(cur, a, 0, h, true);
      if (g.win) {
        seg(a, b, 0, 1.1, true);
        seg(a, b, 2.3, h, true);
        seg(a, b, 1.1, 2.3, true, true); // glazed opening: see-through, not walkable
        const c = g.c;
        if (axis === "x") {
          this.box("glass", c, 1.7, at, g.w, 1.2, 0.02);
          for (const dx of [-g.w / 2, 0, g.w / 2]) this.box("metalDark", c + dx, 1.7, at, 0.05, 1.2, t + 0.03);
          for (const y of [1.1, 2.3]) this.box("metalDark", c, y, at, g.w, 0.06, t + 0.06);
        } else {
          this.box("glass", at, 1.7, c, 0.02, 1.2, g.w);
          for (const dz of [-g.w / 2, 0, g.w / 2]) this.box("metalDark", at, 1.7, c + dz, t + 0.03, 1.2, 0.05);
          for (const y of [1.1, 2.3]) this.box("metalDark", at, y, c, t + 0.06, 0.06, g.w);
        }
      } else {
        seg(a, b, 2.3, h, false);
        for (const e of [a, b]) {
          if (axis === "x") this.box("metalDark", e, 1.15, at, 0.08, 2.3, t + 0.07);
          else this.box("metalDark", at, 1.15, e, t + 0.07, 2.3, 0.08);
        }
        if (axis === "x") this.box("metalDark", g.c, 2.33, at, g.w + 0.08, 0.08, t + 0.07);
        else this.box("metalDark", at, 2.33, g.c, t + 0.07, 0.08, g.w + 0.08);
      }
      cur = b;
    }
    seg(cur, to, 0, h, true);
  }

  floor(mat: MatName, x0: number, x1: number, z0: number, z1: number, y = 0) {
    this.box(mat, (x0 + x1) / 2, y - 0.1, (z0 + z1) / 2, x1 - x0, 0.2, z1 - z0);
  }
  ceil(x0: number, x1: number, z0: number, z1: number, h = 3.2, mat: MatName = "ceiling") {
    this.box(mat, (x0 + x1) / 2, h + 0.1, (z0 + z1) / 2, x1 - x0, 0.2, z1 - z0);
  }

  /** Flat decal (blood, scratches, cracks). normal: "up" for floors, else yaw of the wall face. */
  decal(kind: string, x: number, y: number, z: number, w: number, h: number, face: "up" | number, rot = 0) {
    const m = new THREE.MeshStandardMaterial({
      map: decalTexture(kind), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3,
      roughness: kind === "scratch" || kind === "crack" ? 0.9 : 0.22,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    mesh.position.set(x, y, z);
    if (face === "up") mesh.rotation.set(-Math.PI / 2, 0, rot);
    else mesh.rotation.set(0, face, rot, "YXZ");
    mesh.receiveShadow = true;
    this.group.add(mesh);
    return mesh;
  }

  sign(lines: string[], x: number, y: number, z: number, w: number, h: number, yaw = 0, bg = "#1d3a33", fg = "#c9d2c4") {
    const tex = signTexture(lines.map((line) => translateText(line, this.language)), bg, fg, 512, Math.round((512 * h) / w));
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }));
    mesh.name = "world-room-sign";
    mesh.userData.originalSignLines = [...lines];
    mesh.position.set(x, y, z);
    mesh.rotation.y = yaw;
    this.group.add(mesh);
    this.signs.push({ mesh, lines: [...lines], bg, fg, width: w, height: h });
    return mesh;
  }

  finalize() {
    for (const { mat, geos } of this.buckets.values()) {
      const merged = mergeGeometries(geos, false);
      geos.forEach((g) => g.dispose());
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, mat);
      const transparent = (mat as THREE.MeshStandardMaterial).transparent;
      mesh.castShadow = !transparent;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      this.group.add(mesh);
    }
    this.buckets.clear();
  }
}

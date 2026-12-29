import * as THREE from "three";
import { instantiate, type CharacterTemplate } from "../character/CharacterAsset";
import { CharacterAnimator } from "../character/CharacterAnimator";

/** A person built on the explorer rig. Materials are cloned so each one can be dressed differently. */
export class Human {
  root = new THREE.Group();
  body: THREE.Group;
  private anim: CharacterAnimator;
  speed = 0;
  crouch = false;
  downed = false;
  action: "" | "interact" | "pickup" = "";

  constructor(t: CharacterTemplate, tint: Partial<Record<"jacket" | "pants" | "shirt" | "skin" | "hair" | "boots" | "gloves", number>> = {}, hidden: string[] = []) {
    this.body = instantiate(t);
    this.body.traverse((o) => {
      const mesh = o as THREE.SkinnedMesh;
      if (!mesh.isSkinnedMesh) return;
      const key = mesh.name as keyof typeof tint;
      if (tint[key] !== undefined) {
        const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
        mat.color.set(tint[key]!);
        mesh.material = mat;
      }
      if (hidden.includes(mesh.name)) mesh.visible = false;
    });
    this.root.add(this.body);
    this.anim = new CharacterAnimator(this.body, t);
  }
  /** yaw uses the camera convention: 0 looks toward -z */
  place(x: number, z: number, yaw: number, y = 0) {
    this.root.position.set(x, y, z);
    this.root.rotation.y = yaw + Math.PI;
    return this;
  }
  update(dt: number) {
    this.anim.update(dt, { speed: this.speed, direction: 1, turnRate: 0, crouch: this.crouch, height: 0, action: this.action, downed: this.downed });
  }
}

/** The man in the raincoat: the same skeleton, broadened and hidden under a long hooded coat. */
export function makeKiller(t: CharacterTemplate) {
  const h = new Human(t, { jacket: 0x10140f, pants: 0x0b0b0c, shirt: 0x151515, skin: 0x8d8a86, boots: 0x070707, gloves: 0x050505 }, ["hair", "eyelashes"]);
  h.update(0.016);
  h.root.updateMatrixWorld(true);
  const coat = new THREE.MeshStandardMaterial({ color: 0x151a14, roughness: 0.32, metalness: 0.25, side: THREE.DoubleSide });
  const bone = (n: string) => h.body.getObjectByName("mixamorig" + n);
  const attach = (name: string, mesh: THREE.Object3D, offset: THREE.Vector3) => {
    const b = bone(name);
    if (!b) return;
    const p = b.getWorldPosition(new THREE.Vector3()).add(offset);
    mesh.position.copy(p);
    h.root.add(mesh);
    h.root.updateMatrixWorld(true);
    b.attach(mesh);
  };
  const lathe = (pts: [number, number][], seg = 20) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), coat);
  // coat skirt and shoulders
  attach("Hips", lathe([[0.3, -0.68], [0.24, -0.35], [0.185, 0], [0.17, 0.14]]), new THREE.Vector3());
  const chest = lathe([[0.18, -0.3], [0.21, -0.05], [0.25, 0.14], [0.19, 0.24], [0.06, 0.29]]);
  chest.scale.set(1.08, 1, 0.78);
  attach("Spine2", chest, new THREE.Vector3(0, 0, 0));
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.165, 20, 14, Math.PI * 0.82, Math.PI * 1.36), coat);
  attach("Head", hood, new THREE.Vector3(0, 0.08, -0.01));
  const mask = new THREE.Mesh(new THREE.SphereGeometry(0.098, 18, 12, 0, Math.PI), new THREE.MeshStandardMaterial({ color: 0xb9b4a6, roughness: 0.45 }));
  mask.scale.set(0.85, 1.12, 0.6);
  attach("Head", mask, new THREE.Vector3(0, 0.07, 0.07));
  const black = new THREE.MeshBasicMaterial({ color: 0x000000 });
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 6), black);
    eye.scale.set(1.3, 0.7, 0.5);
    attach("Head", eye, new THREE.Vector3(s * 0.032, 0.095, 0.128));
  }
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.75, 8), new THREE.MeshStandardMaterial({ color: 0x3a2a20, metalness: 0.8, roughness: 0.5 }));
  attach("RightHand", pipe, new THREE.Vector3(0, -0.25, 0.03));
  h.body.scale.multiplyScalar(1);
  h.root.scale.set(1.14, 1.12, 1.14);
  h.root.traverse((o) => ((o as THREE.Mesh).isMesh ? (o.castShadow = true) : 0));
  return h;
}

export type CreatureKind = "swimmer" | "watcher" | "hanger";
/** Silhouettes from the deep cohort: nothing like the man, or like the thing in Chapter 1. */
export function makeCreature(kind: CreatureKind) {
  const g = new THREE.Group();
  const flesh = new THREE.MeshStandardMaterial({ color: kind === "watcher" ? 0x6a7068 : 0x1a211c, roughness: 0.28, metalness: 0.2 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: kind === "hanger" ? 0xff4028 : 0xd8ffe8 });
  const add = (geo: THREE.BufferGeometry, x: number, y: number, z: number, mat: THREE.Material = flesh, rx = 0, rz = 0) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, 0, rz);
    g.add(mesh);
    return mesh;
  };
  const parts: THREE.Mesh[] = [];
  if (kind === "swimmer") {
    for (let i = 0; i < 16; i++) {
      const r = 0.3 * Math.sin(((i + 1.5) / 18) * Math.PI) + 0.06;
      parts.push(add(new THREE.SphereGeometry(r, 10, 8), 0, 0, i * 0.3));
      if (i % 2) parts.push(add(new THREE.ConeGeometry(0.05, 0.4, 6), 0, r, i * 0.3));
    }
    for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.035, 6, 6), s * 0.08, 0.1, -0.1, eyeMat);
  } else if (kind === "watcher") {
    add(new THREE.CapsuleGeometry(0.16, 1.5, 4, 10), 0, 1.6, 0);
    const head = add(new THREE.SphereGeometry(0.5, 16, 12), 0, 3, 0);
    head.scale.set(1, 1.25, 0.8);
    parts.push(head);
    for (const s of [-1, 1]) {
      add(new THREE.CylinderGeometry(0.05, 0.03, 2.2, 6), s * 0.45, 1.5, 0, flesh, 0, s * 0.14);
      add(new THREE.CylinderGeometry(0.09, 0.05, 1.1, 6), s * 0.14, 0.5, 0);
      add(new THREE.SphereGeometry(0.04, 8, 6), s * 0.17, 3.08, 0.4, eyeMat);
    }
  } else {
    add(new THREE.SphereGeometry(0.42, 12, 10), 0, 0, 0).scale.set(1.3, 0.8, 1);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const upper = add(new THREE.CylinderGeometry(0.05, 0.035, 1.3, 6), Math.cos(a) * 0.75, 0.3, Math.sin(a) * 0.75);
      upper.rotation.set(Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1);
      parts.push(upper);
      add(new THREE.CylinderGeometry(0.035, 0.01, 1.5, 6), Math.cos(a) * 1.3, -0.15, Math.sin(a) * 1.3);
    }
    for (let i = 0; i < 5; i++) add(new THREE.SphereGeometry(0.03, 6, 6), -0.16 + i * 0.08, 0.05 + (i % 2) * 0.08, 0.42, eyeMat);
  }
  return {
    root: g,
    update(t: number) {
      if (kind === "swimmer") parts.forEach((p, i) => (p.position.x = Math.sin(t * 2.4 - i * 0.35) * 0.3));
      else if (kind === "watcher") parts[0].rotation.y = Math.sin(t * 0.5) * 1.1;
      else parts.forEach((p, i) => (p.position.y = 0.3 + Math.sin(t * 6 + i * 2) * 0.06));
    },
  };
}

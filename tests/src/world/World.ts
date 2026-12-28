import * as THREE from "three";
import type { Language, ZoneId } from "../game/GameState";
import { Builder, Collider } from "./Builder";
import { canvasTex, mats } from "./Materials";
import { Door, DoorOpts } from "../interactions/Door";
import type { HandAction, Host, Interactable } from "../interactions/Interactable";
import { itemDef } from "../story/Items";
import { buildHospital } from "./Hospital";
import { buildBasement } from "./Basement";
import { buildSewer } from "./Sewer";

export interface Lamp {
  pos: THREE.Vector3;
  color: number;
  power: number;
  range: number;
  flicker?: number;
  needs?: string;
  red?: boolean;
  bulb?: THREE.Mesh;
  level: number;
}

export interface Locker {
  id: string;
  zone: ZoneId;
  inside: THREE.Vector3;
  yaw: number;
  outside: THREE.Vector3;
  door: THREE.Group;
  open: number;
  target: number;
}

export class Zone {
  id: ZoneId;
  builder = new Builder();
  lamps: Lamp[] = [];
  constructor(id: ZoneId) {
    this.id = id;
  }
  get group() {
    return this.builder.group;
  }
  get colliders(): Collider[] {
    return this.builder.colliders;
  }
}

export class World {
  zones: Record<ZoneId, Zone> = { surface: new Zone("surface"), basement: new Zone("basement"), sewer: new Zone("sewer") };
  interactables: Interactable[] = [];
  doors: Record<string, Door> = {};
  lockers: Record<string, Locker> = {};
  syncers: (() => void)[] = [];
  updaters: ((dt: number, t: number) => void)[] = [];
  /** named objects scripted events need to animate */
  refs: Record<string, THREE.Object3D> = {};
  host: Host;
  root = new THREE.Group();

  constructor(host: Host, language: Language = "en") {
    this.host = host;
    for (const zone of Object.values(this.zones)) zone.builder.setLanguage(language);
    buildHospital(this);
    buildBasement(this);
    buildSewer(this);
    for (const z of Object.values(this.zones)) {
      z.builder.finalize();
      this.root.add(z.group);
    }
    this.sync();
  }

  /** Update all physical signs without rebuilding level geometry. */
  setLanguage(language: Language) {
    for (const zone of Object.values(this.zones)) zone.builder.setLanguage(language);
  }

  door(opts: DoorOpts) {
    const z = this.zones[opts.zone];
    const d = new Door(this.host, opts, z.colliders);
    z.group.add(d.root);
    this.doors[opts.id] = d;
    this.interactables.push(d);
    return d;
  }

  use(zone: ZoneId, o: {
    id: string; at: [number, number, number]; size?: [number, number, number]; anim?: HandAction;
    name: string | (() => string); prompt: string | (() => string); active?: () => boolean; use: () => void;
  }) {
    const pos = new THREE.Vector3(...o.at);
    const it: Interactable = {
      id: o.id, zone, pos, anim: o.anim ?? "reach",
      box: new THREE.Box3().setFromCenterAndSize(pos, new THREE.Vector3(...(o.size ?? [0.5, 0.5, 0.5]))),
      name: typeof o.name === "string" ? () => o.name as string : o.name,
      prompt: typeof o.prompt === "string" ? () => o.prompt as string : o.prompt,
      active: o.active ?? (() => true),
      use: o.use,
    };
    this.interactables.push(it);
    return it;
  }

  /** A collectible. It exists exactly while flag got_<id> is unset. */
  item(zone: ZoneId, id: string, x: number, y: number, z: number, ry = 0, visible?: () => boolean) {
    const mesh = itemMesh(id);
    mesh.position.set(x, y, z);
    mesh.rotation.y = ry;
    this.zones[zone].group.add(mesh);
    const got = () => !!this.host.data.flags["got_" + id];
    const shown = () => !got() && (visible?.() ?? true);
    const def = itemDef(id);
    this.use(zone, {
      id, at: [x, y + 0.04, z], size: [0.42, 0.34, 0.42], anim: "pickup",
      name: def.name.toUpperCase(),
      prompt: def.cat === "Documents" ? "Press E to read and take" : "Press E to pick up",
      active: shown,
      use: () => this.host.collect(id),
    });
    this.syncers.push(() => (mesh.visible = shown()));
    this.updaters.push(() => (mesh.visible = shown()));
    this.refs["item_" + id] = mesh;
    return mesh;
  }

  lamp(zone: ZoneId, x: number, y: number, z: number, o: Partial<Lamp> & { fixture?: "tube" | "bulb" | "none" } = {}) {
    const { color = 0xcfe6e0, power = 9, range = 9, flicker = 0, needs, red, fixture = "tube" } = o;
    let bulb: THREE.Mesh | undefined;
    const zn = this.zones[zone];
    if (fixture !== "none") {
      bulb = new THREE.Mesh(
        fixture === "tube" ? new THREE.BoxGeometry(1.15, 0.05, 0.2) : new THREE.SphereGeometry(0.07, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0x222222, emissive: color, emissiveIntensity: 2 }),
      );
      bulb.position.set(x, y + 0.12, z);
      zn.group.add(bulb);
      if (fixture === "tube") zn.builder.box("metal", x, y + 0.17, z, 1.3, 0.05, 0.3);
      else zn.builder.cyl("metalDark", x, y + 0.22, z, 0.11, 0.1, 10, 0, 0, 0.04);
    }
    const lamp: Lamp = { pos: new THREE.Vector3(x, y - 0.1, z), color, power, range, flicker, needs, red, bulb, level: 1 };
    zn.lamps.push(lamp);
    return lamp;
  }

  locker(zone: ZoneId, id: string, x: number, z: number, yaw: number) {
    const b = this.zones[zone].builder;
    const s = Math.sin(yaw), c = Math.cos(yaw);
    const W = (lx: number, lz: number): [number, number] => [x + lx * c + lz * s, z - lx * s + lz * c];
    const box = (lx: number, y: number, lz: number, w: number, h: number, d: number) => {
      const [wx, wz] = W(lx, lz);
      b.box("metalDark", wx, y, wz, w, h, d, yaw);
    };
    box(-0.42, 1.05, 0, 0.04, 2.1, 0.72);
    box(0.42, 1.05, 0, 0.04, 2.1, 0.72);
    box(0, 1.05, -0.36, 0.88, 2.1, 0.04);
    box(0, 2.12, 0, 0.88, 0.04, 0.76);
    box(0, 0.04, 0, 0.88, 0.08, 0.76);
    const sw = Math.abs(0.9 * c) + Math.abs(0.76 * s), sd = Math.abs(0.9 * s) + Math.abs(0.76 * c);
    b.collide(x, z, sw, sd, 0, 2.15);
    const door = new THREE.Group();
    const [hx, hz] = W(-0.42, 0.37);
    door.position.set(hx, 0, hz);
    door.rotation.y = yaw;
    const part = (y: number, h: number, w = 0.84, lx = 0.42) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.03), mats.metal);
      m.position.set(lx, y, 0);
      m.castShadow = m.receiveShadow = true;
      door.add(m);
    };
    part(0.66, 1.2);
    part(1.98, 0.28);
    for (let i = 0; i < 7; i++) part(1.3 + i * 0.085, 0.028);
    part(1.55, 0.6, 0.06, 0.03);
    part(1.55, 0.6, 0.06, 0.81);
    this.zones[zone].group.add(door);
    const [ix, iz] = W(0, -0.05);
    const [ox, oz] = W(0, 0.85);
    const l: Locker = { id, zone, inside: new THREE.Vector3(ix, 1.55, iz), outside: new THREE.Vector3(ox, 0, oz), yaw: yaw + Math.PI, door, open: 0, target: 0 };
    this.lockers[id] = l;
    this.use(zone, {
      id, at: [W(0, 0.4)[0], 1.15, W(0, 0.4)[1]], size: [0.8, 1.9, 0.8], anim: "hide",
      name: "STEEL LOCKER", prompt: "Press E to hide", use: () => this.host.hide(id),
    });
    this.updaters.push((dt) => {
      if (l.open === l.target) return;
      l.open = l.target > l.open ? Math.min(l.target, l.open + dt * 2.5) : Math.max(l.target, l.open - dt * 2.5);
      door.rotation.y = yaw - l.open * 1.7;
    });
    return l;
  }

  paperOnWall(zone: ZoneId, x: number, y: number, z: number, yaw: number, title: string, w = 0.6, h = 0.8) {
    const tex = canvasTex(256, 340, (g) => {
      g.fillStyle = "#a8a088";
      g.fillRect(0, 0, 256, 340);
      g.fillStyle = "#1c1a14";
      g.font = "bold 24px Arial";
      g.textAlign = "center";
      title.split("\n").forEach((t, i) => g.fillText(t, 128, 40 + i * 30));
      for (let i = 0; i < 16; i++) g.fillRect(24, 120 + i * 12, 90 + Math.random() * 120, 3);
      g.strokeStyle = "#5a1a14";
      g.strokeRect(10, 10, 236, 320);
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
    m.position.set(x, y, z);
    m.rotation.y = yaw;
    this.zones[zone].group.add(m);
  }

  sync() {
    for (const d of Object.values(this.doors)) d.sync();
    for (const l of Object.values(this.lockers)) {
      l.open = l.target = 0;
      l.door.rotation.y = l.yaw - Math.PI;
    }
    this.syncShared();
  }

  /** Refresh shared pickups without resetting local hiding/locker animations. */
  syncShared() {
    for (const s of this.syncers) s();
  }

  update(dt: number, t: number, zone: ZoneId) {
    for (const d of Object.values(this.doors)) if (d.zone === zone) d.update(dt);
    for (const u of this.updaters) u(dt, t);
  }
}

/** Small detailed meshes for collectibles, with a faint sheen so they can be found. */
function itemMesh(id: string) {
  const g = new THREE.Group();
  const m = (color: number, metal = 0.4, rough = 0.45, glow = 0.12) =>
    new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough, emissive: color, emissiveIntensity: glow });
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = true;
    g.add(mesh);
  };
  const def = itemDef(id);
  if (def.cat === "Documents") {
    const paper = m(0x7f7a66, 0, 0.95, 0.07);
    for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(0.21, 0.004, 0.29), paper, i * 0.008, i * 0.005, 0, 0, i * 0.13);
    for (let i = 0; i < 6; i++) add(new THREE.BoxGeometry(0.15, 0.001, 0.008), m(0x221d16, 0, 1, 0), 0.01, 0.017, -0.09 + i * 0.03, 0, 0.26);
  } else if (def.cat === "Audio Logs") {
    add(new THREE.BoxGeometry(0.16, 0.035, 0.1), m(0x222226), 0, 0.018);
    add(new THREE.BoxGeometry(0.11, 0.004, 0.035), m(0xb8b09a, 0, 0.8), 0, 0.037, -0.012);
    for (const x of [-0.03, 0.03]) add(new THREE.TorusGeometry(0.012, 0.004, 6, 12), m(0xdddddd), x, 0.038, 0.02, Math.PI / 2);
  } else if (def.cat === "Keys") {
    const brass = m(0xa88a3a, 0.9, 0.3, 0.18);
    add(new THREE.TorusGeometry(0.03, 0.008, 8, 16), brass, -0.05, 0.01, 0, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.007, 0.007, 0.1, 8), brass, 0.02, 0.01, 0, 0, 0, Math.PI / 2);
    for (const x of [0.045, 0.065]) add(new THREE.BoxGeometry(0.008, 0.008, 0.028), brass, x, 0.01, 0.015);
    add(new THREE.BoxGeometry(0.05, 0.003, 0.03), m(0x8a1c14), -0.1, 0.004, 0.02, 0, 0.5);
  } else if (def.cat === "Keycards") {
    add(new THREE.BoxGeometry(0.1, 0.006, 0.065), m(id === "senior_card" ? 0x8a1c14 : 0xc8c8c0, 0.2, 0.3, 0.2), 0, 0.005);
    add(new THREE.BoxGeometry(0.03, 0.001, 0.035), m(0x3a5a70), -0.025, 0.009);
    add(new THREE.BoxGeometry(0.1, 0.001, 0.012), m(0x101010), 0, 0.009, 0.024);
  } else if (def.cat === "Batteries") {
    for (const x of [-0.022, 0.022]) {
      add(new THREE.CylinderGeometry(0.018, 0.018, 0.09, 14), m(0x3b6b4a), x, 0.045);
      add(new THREE.CylinderGeometry(0.007, 0.007, 0.012, 10), m(0xcccccc, 0.9), x, 0.096);
    }
  } else if (def.cat === "Fuses") {
    add(new THREE.CylinderGeometry(0.022, 0.022, 0.07, 14), m(0xc9c2ae, 0.1), 0, 0.022, 0, 0, 0, Math.PI / 2);
    for (const x of [-0.045, 0.045]) add(new THREE.CylinderGeometry(0.025, 0.025, 0.025, 14), m(0xb07a3a, 0.9, 0.3), x, 0.022, 0, 0, 0, Math.PI / 2);
  } else if (id === "drive_belt") {
    add(new THREE.TorusGeometry(0.13, 0.014, 6, 32), m(0x2a2a2a, 0, 0.8, 0.3), 0, 0.02, 0, Math.PI / 2);
  } else if (id === "valve_handle") {
    const iron = m(0x8a3a24, 0.7, 0.5);
    add(new THREE.TorusGeometry(0.16, 0.022, 8, 28), iron, 0, 0.03, 0, Math.PI / 2);
    for (let i = 0; i < 3; i++) add(new THREE.CylinderGeometry(0.01, 0.01, 0.31, 8), iron, 0, 0.03, 0, 0, (i * Math.PI) / 3, Math.PI / 2);
  } else {
    add(new THREE.CylinderGeometry(0.04, 0.04, 0.16, 14), new THREE.MeshStandardMaterial({ color: 0x335544, emissive: 0x55ffaa, emissiveIntensity: 1.2 }), 0, 0.09);
    for (const y of [0.01, 0.175]) add(new THREE.CylinderGeometry(0.052, 0.052, 0.025, 14), m(0x555a58, 0.9, 0.3), 0, y);
  }
  return g;
}

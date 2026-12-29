import * as THREE from "three";
import { m, type Level } from "./kit";
import { waterPlane } from "./water";
import { makeVehicle, type VehicleKind } from "./vehicles";

const PI = Math.PI;

/** a parked vehicle with a matching collider; ry = 0 faces +z */
export function park(l: Level, kind: VehicleKind, color: number, x: number, z: number, ry: number) {
  const car = makeVehicle(kind, color);
  car.position.set(x, 0, z);
  car.rotation.y = ry;
  l.group.add(car);
  const long = Math.abs(Math.cos(ry)) > 0.7;
  const [w, d] = kind === "motorbike" ? [0.7, 1.9] : [2.0, kind === "ambulance" ? 5.3 : 4.6];
  l.b.collide(x, z, long ? w : d, long ? d : w, 0, 1.45);
  return car;
}

function puddle(l: Level, x: number, z: number, w: number, d: number, rot: number, y = 0.014) {
  const p = waterPlane(w, d, x, y, z, { color: 0x0b1116, opacity: 0.8, rain: 1, chop: 0.25, puddle: true });
  p.rotation.z = rot;
  p.userData.puddle = true;
  l.group.add(p);
}

function bin(l: Level, x: number, z: number, color: number) {
  const g = new THREE.Group();
  const body = new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.3 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x101112, roughness: 0.6 });
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.25, 0.9, 20), body);
  shell.position.y = 0.48;
  const lid = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 8, 0, PI * 2, 0, PI / 3), dark);
  lid.position.y = 0.77;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.025, 8, 24), dark);
  rim.rotation.x = PI / 2;
  rim.position.y = 0.93;
  const slot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.02), dark);
  slot.position.set(0, 0.76, 0.292);
  g.add(shell, lid, rim, slot);
  g.position.set(x, 0, z);
  g.traverse((o) => ((o as THREE.Mesh).isMesh ? (o.castShadow = o.receiveShadow = true) : 0));
  l.group.add(g);
  l.b.collide(x, z, 0.6, 0.6, 0, 1);
}

/** residents' mailboxes: framed doors with slots, locks and numbers */
function mailboxes(l: Level, x: number, z: number, ry: number) {
  const g = new THREE.Group();
  const frame = new THREE.MeshStandardMaterial({ color: 0x6b5a3a, metalness: 0.8, roughness: 0.35 });
  const door = new THREE.MeshStandardMaterial({ color: 0x8d8a82, metalness: 0.75, roughness: 0.38 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.5 });
  const cols = 8, rows = 4, w = 0.32, h = 0.24;
  const back = new THREE.Mesh(new THREE.BoxGeometry(cols * w + 0.1, rows * h + 0.1, 0.12), frame);
  g.add(back);
  const doors = new THREE.InstancedMesh(new THREE.BoxGeometry(w - 0.025, h - 0.025, 0.02), door, cols * rows);
  const slots = new THREE.InstancedMesh(new THREE.BoxGeometry(0.17, 0.016, 0.006), dark, cols * rows);
  const locks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.014, 0.014, 0.012, 10).rotateX(PI / 2), frame, cols * rows);
  const tags = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 0.035, 0.004), new THREE.MeshStandardMaterial({ color: 0xd8d0b8 }), cols * rows);
  const t = new THREE.Matrix4();
  for (let i = 0; i < cols * rows; i++) {
    const cx = ((i % cols) - (cols - 1) / 2) * w, cy = (Math.floor(i / cols) - (rows - 1) / 2) * h;
    doors.setMatrixAt(i, t.makeTranslation(cx, cy, 0.066));
    slots.setMatrixAt(i, t.makeTranslation(cx, cy + 0.06, 0.079));
    locks.setMatrixAt(i, t.makeTranslation(cx + 0.1, cy - 0.045, 0.082));
    tags.setMatrixAt(i, t.makeTranslation(cx - 0.04, cy - 0.045, 0.078));
  }
  g.add(doors, slots, locks, tags);
  g.position.set(x, 1.35, z);
  g.rotation.y = ry;
  l.group.add(g);
}

function bollard(l: Level, x: number, z: number) {
  l.b.cyl("metalDark", x, 0.45, z, 0.07, 0.9, 12);
  l.b.cyl(m("lamp"), x, 0.83, z, 0.078, 0.06, 12);
  l.b.collide(x, z, 0.18, 0.18, 0, 1);
}

export function dressCourt(l: Level) {
  // vehicles along the kerb and in the visitor bays, no two alike
  park(l, "sedan", 0x1d3154, -16, 36, PI / 2);
  park(l, "suv", 0xc4c8cc, 14, 36, -PI / 2);
  park(l, "hatch", 0x7a1c17, -22, 26, 0);
  park(l, "guard", 0xd8d8d2, 14.5, 28.5, -PI / 2);
  park(l, "motorbike", 0x6a1010, 12.2, 30.6, 2.4);
  park(l, "motorbike", 0x101418, -13, 30.4, -2.6);
  park(l, "suv", 0x23282b, -23, 33, 0);
  for (const [x, z, w, d, r] of [[-3, 24, 3.4, 2.2, 0.4], [4.5, 20, 2, 1.4, 1.2], [1, 29, 2.8, 1.8, -0.3], [-13, 16, 2.4, 1.6, 0.9], [13.5, 8, 2, 1.5, 0.2], [-9, 37, 5, 2.6, 0.1], [7, 40, 6, 3, -0.2], [-2, -2, 2.2, 1.3, 2]] as const)
    puddle(l, x, z, w, d, r);
  bin(l, -5.8, -7.2, 0x1f4a34);
  bin(l, 5.8, -7.2, 0x2a3c5a);
  bin(l, -11.8, 19, 0x1f4a34);
  for (const x of [-6, -5.2, 5.2, 6]) bollard(l, x, 31);
  // parking bay markings
  for (let x = -26; x <= -18; x += 2.8) l.b.box("white", x, 0.008, 26, 0.09, 0.006, 4.8);
  l.textPlane(["TỐC ĐỘ · 5 KM/H", "RESIDENTS ONLY"], 11.5, 1.5, 25, 1.4, 0.7, 0);
  l.b.box("metalDark", 11.5, 0.6, 24.96, 0.08, 1.2, 0.05);
}

export function dressLobby(l: Level) {
  mailboxes(l, -13.82, 3.6, PI / 2);
  l.textPlane(["HỘP THƯ · MAIL"], -13.86, 2.05, 3.6, 1.4, 0.22, PI / 2, "#2b1c10", "#e8c987");
  bin(l, -3.2, 9.2, 0x3a3226);
  bin(l, 3.4, -9.2, 0x3a3226);
  l.model("security_camera_01", -13.7, 3.3, -8, PI / 2, 1);
  // a row of waiting chairs
  for (let i = 0; i < 3; i++) l.model("dining_chair_02", -13.3, 0, -1.6 + i * 0.75, PI / 2, 1, true);
  puddle(l, 0.3, 8.6, 1.8, 1.1, 0.3);
}

export function dressParking(l: Level) {
  park(l, "sedan", 0x1d3154, -8.8, 11.5, 0);
  park(l, "suv", 0xc4c8cc, -1.8, 11.5, 0);
  park(l, "hatch", 0x7a1c17, 5.2, -11.5, PI);
  park(l, "sedan", 0x15171a, -5.3, -11.5, PI);
  park(l, "guard", 0xd8d8d2, -16, 6, PI / 2);
  park(l, "motorbike", 0x0e2a50, 1.8, 12.4, 0.3);
  park(l, "motorbike", 0x501010, 2.9, 12.2, 0.15);
  for (const [x, z, w, d] of [[-12, 2, 2.6, 1.6], [3, -3, 3.4, 2], [14, 8, 2, 1.4], [-4, 6, 1.6, 1.1]] as const) puddle(l, x, z, w, d, x);
}

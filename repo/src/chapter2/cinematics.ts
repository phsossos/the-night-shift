import { resolveCircle } from "../player/PlayerController";
import * as THREE from "three";
import { Timeline } from "../game/Timeline";
import { canvasTex } from "../world/Materials";
import { el } from "../ui/UI";
import { Human } from "./actors";
import { close, direct, dolly, ots, two, type Shot } from "./director";
import { makeKiller, Person, type Looker, type Role } from "./npc";
import { Store } from "./save";
import { disturb } from "./water";
import { makeVehicle } from "./vehicles";
import type { Chapter2 } from "./Chapter2";
import type { EndingId } from "./story";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const PI = Math.PI;
const span = (t: number, a: number, b: number) => THREE.MathUtils.smoothstep((t - a) / (b - a), 0, 1);

function cast(g: Chapter2, role: Role, x: number, z: number, yaw: number, idle?: string) {
  const p = new Person(role, idle).place(x, z, yaw);
  g.scene.add(p.root);
  g.cineActors.push(p);
  return p;
}
/** the protagonist */
function heroine(g: Chapter2, x: number, z: number, yaw: number) {
  const h = new Human(g.character).place(x, z, yaw);
  g.scene.add(h.root);
  g.cineActors.push(h);
  return h;
}
function prop<T extends THREE.Object3D>(g: Chapter2, o: T) {
  g.scene.add(o);
  g.cineProps.push(o);
  return o;
}
function box(g: Chapter2, color: number, w: number, h: number, d: number, x: number, y: number, z: number, emissive = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.3, emissive, emissiveIntensity: 2 }));
  m.position.set(x, y, z);
  m.castShadow = true;
  return prop(g, m);
}
/** a body under a sheet: head, chest and feet read through the cloth */
function covered(g: Chapter2, x: number, y: number, z: number) {
  const group = prop(g, new THREE.Group());
  const cloth = new THREE.MeshStandardMaterial({ color: 0x8f938f, roughness: 0.95 });
  for (const [r, dz, sy] of [[0.15, -0.72, 1], [0.3, -0.34, 0.65], [0.26, 0.08, 0.55], [0.2, 0.46, 0.5], [0.14, 0.8, 0.9]]) {
    const lump = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), cloth);
    lump.scale.set(1, sy, 1.55);
    lump.position.z = dz;
    lump.castShadow = true;
    group.add(lump);
  }
  group.position.set(x, y, z);
  return group;
}

type Walker = Person | Human;
/** walk an actor in a straight line during [a, b]; gait speed follows the distance, so feet do not skate */
function walk(h: Walker, t: number, a: number, b: number, from: [number, number], to: [number, number]) {
  const k = THREE.MathUtils.clamp((t - a) / (b - a), 0, 1);
  const dx = to[0] - from[0], dz = to[1] - from[1];
  h.speed = t > a && t < b ? Math.hypot(dx, dz) / (b - a) : 0;
  if (t >= a && t < b + 0.2) h.place(from[0] + dx * k, from[1] + dz * k, Math.atan2(-dx, -dz));
}
type Pt = [number, number];
/** where you are `d` metres along a polyline, and which way it is heading */
function along(path: Pt[], d: number) {
  for (let i = 1; ; i++) {
    const [ax, az] = path[i - 1], [bx, bz] = path[i];
    const len = Math.hypot(bx - ax, bz - az);
    if (d <= len || i === path.length - 1) {
      const k = THREE.MathUtils.clamp(d / len, 0, 1);
      return { x: ax + (bx - ax) * k, z: az + (bz - az) * k, yaw: Math.atan2(ax - bx, az - bz) };
    }
    d -= len;
  }
}
const lengthOf = (path: Pt[]) => path.slice(1).reduce((n, p, i) => n + Math.hypot(p[0] - path[i][0], p[1] - path[i][1]), 0);
/** like `walk`, but round the furniture: hand-placed waypoints at a constant pace */
function stroll(h: Walker, t: number, a: number, b: number, path: Pt[]) {
  const total = lengthOf(path), k = THREE.MathUtils.clamp((t - a) / (b - a), 0, 1);
  h.speed = t > a && t < b ? total / (b - a) : 0;
  if (t >= b + 0.2) return;
  const at = along(path, total * k);
  h.place(at.x, at.z, at.yaw);
}
/** people passing each other step aside instead of walking through one another */
function separate(list: Walker[], min = 0.55) {
  for (let pass = 0; pass < 3; pass++)
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i].root.position, b = list[j].root.position;
        const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
        if (d >= min) continue;
        const push = (min - d) / 2;
        // head-on: sidestep along x, the routes mostly run along z
        const nx = d > 0.2 ? dx / d : dx < 0 ? -1 : 1, nz = d > 0.2 ? dz / d : 0;
        a.x -= nx * push; a.z -= nz * push;
        b.x += nx * push; b.z += nz * push;
      }
}
const lookAt = (who: Walker, at: Looker | THREE.Vector3 | null) => {
  who.gaze.target = at === null ? null : at instanceof THREE.Vector3 ? at : () => at.head();
};

interface Line {
  at: number;
  key: string;
  sec: number;
  by?: Walker;
  to?: Looker;
  gesture?: string;
  feel?: Person["emotion"];
  /** everyone else turns to the speaker */
  others?: Walker[];
}
/** subtitle, mouth, gesture and eyelines are scheduled together so they cannot drift apart */
function lines(g: Chapter2, t: Timeline, list: Line[]) {
  for (const l of list)
    t.at(l.at, () => {
      g.say(l.key, l.sec);
      if (l.by instanceof Person) l.by.talk(l.sec - 0.4, l.gesture, l.feel);
      else l.by?.talk(l.sec - 0.4);
      if (l.by && l.to) lookAt(l.by, l.to);
      for (const o of l.others ?? []) {
        if (l.by) lookAt(o, l.by);
        if (o instanceof Human) o.nod(0.9);
      }
    });
}
function say(g: Chapter2, t: Timeline, at: number, key: string, sec = 4) {
  t.at(at, () => g.say(key, sec));
}
function run(g: Chapter2, t: Timeline) {
  g.mode = "CINE";
  g.cine = t;
  g.camOn = g.blocking = false;
  g.ui.close();
  t.frame(0, 0);
}
const rig = (g: Chapter2, shots: [number, Shot][], end: number) => direct(g.camera, () => g.level.colliders, shots, end);
/** hand the camera back to first person without a jump */
function release(g: Chapter2) {
  g.cine = null;
  g.mode = "PLAY";
  g.camera.fov = g.settings.fov;
  g.camera.updateProjectionMatrix();
  g.ui.fade(0);
}

// ------------------------------------------------------------------ scene 1: the office
/** where his hips are: the middle of the executive chair's cushion (see the office level) */
const SEAT: [number, number] = [0, -2.55];
/** the seated clip is authored a little high for this floor */
const SEAT_DROP = -0.05;

function contract(g: Chapter2, x: number, z: number) {
  const tex = canvasTex(256, 340, (c) => {
    c.fillStyle = "#ece7da";
    c.fillRect(0, 0, 256, 340);
    c.fillStyle = "#1a1a1a";
    c.font = "bold 20px serif";
    c.fillText("HALCYON MEDIA", 34, 38);
    c.font = "14px serif";
    c.fillText("EXCLUSIVE RIGHTS AGREEMENT", 18, 66);
    for (let i = 0; i < 9; i++) c.fillRect(24, 90 + i * 17, 150 + ((i * 53) % 60), 3);
    c.font = "bold 30px serif";
    c.fillText("$1,000,000", 46, 280);
    c.fillRect(40, 318, 170, 2);
  });
  const paper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.006, 0.32), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
  paper.position.set(x, 0.803, z);
  paper.receiveShadow = true;
  return prop(g, paper);
}

export function executive(g: Chapter2) {
  const hale = cast(g, "hale", SEAT[0], SEAT[1], PI, "m_sit_table_breathe_01");
  hale.root.position.y = SEAT_DROP;
  const aide = cast(g, "assistant", 2.15, -1.9, 0);
  aide.face(0, -1);
  const guard = cast(g, "guard", -1.5, 4.35, 0, "m_idle_neutral_02");
  guard.idle = "m_idle_neutral_01";
  // during play they keep an eye on her
  for (const p of [hale, aide, guard]) p.gaze.target = () => g.camera.position;
  return { hale, aide, guard };
}

export function office(g: Chapter2) {
  g.mode = "CINE";
  g.enter("office", "start", false);
  g.clearCine();
  const { hale, aide, guard } = executive(g);
  const she = heroine(g, 0.25, 3.6, 0);
  const paper = contract(g, -0.28, -1.95);
  const t = new Timeline(36, () => {
    g.cine = null;
    g.ui.fade(0);
    g.clearCine();
    // the executive stays at his desk while the player walks out
    executive(g);
    contract(g, 0.22, -1.2);
    payment(g);
  });
  g.ui.fade(1);
  t.at(0.4, () => { g.ui.fade(0); g.say("exName", 3.5); });
  lookAt(hale, V(0, 0.8, -1.8));
  t.at(2.2, () => { lookAt(hale, she); hale.emotion = "neutral"; });
  lookAt(guard, she);
  lookAt(aide, she);
  lines(g, t, [
    { at: 4, key: "d1", sec: 4.6, by: hale, to: she, gesture: "m_gestic_talk_self_assured_01", feel: "smile", others: [she, aide] },
    { at: 8.8, key: "d2", sec: 3, by: she, to: hale, others: [hale, aide] },
    { at: 12, key: "d3", sec: 5, by: hale, to: she, gesture: "m_gestic_talk_neutral_01", feel: "neutral", others: [she] },
    { at: 17.4, key: "d4", sec: 2.6, by: she, to: hale, others: [hale, aide] },
    { at: 21.4, key: "d5", sec: 2.6, by: hale, to: she, gesture: "m_gestic_thoughtful_01", feel: "angry", others: [she] },
    { at: 24.6, key: "d6", sec: 3.2, by: she, to: hale, others: [hale] },
    { at: 28, key: "d7", sec: 5, by: hale, to: she, gesture: "m_gestic_presentation_right_01", feel: "smile", others: [she, aide] },
    { at: 33.4, key: "d8", sec: 2.4, by: hale, to: she, gesture: "m_gestic_talk_relaxed_01" },
  ]);
  t.at(14, () => g.sound.paper()).at(28.6, () => g.sound.paper());
  t.at(15.2, () => { g.sound.paper(); hale.gesture("m_documents_out", 2.2); });
  t.at(10.2, () => hale.gesture("m_gestic_listen_accept_01", 1.8));
  t.at(18, () => { hale.emotion = "smile"; });
  // she looks down at the money, then back up at him
  t.at(18.4, () => lookAt(she, paper.position)).at(20.4, () => lookAt(she, hale));
  t.at(30.4, () => lookAt(she, paper.position)).at(32.6, () => lookAt(she, hale));
  t.at(34, () => { lookAt(aide, hale); aide.gesture("m_gestic_listen_accept_02", 2); });

  const desk = V(0, 0.8, -1.35);
  const cuts = rig(g, [
    [0, dolly(V(4.3, 2.3, 3.8), V(2.9, 1.9, 2.4), V(-0.2, 1.1, -1.6), 50)],
    [4, ots(hale, she, 1, 34)],
    [8.8, ots(she, hale, -1, 36)],
    [12, close(hale, she, 0.35, 1.15, 30)],
    [17.4, two(she, hale, 1, 2.7, 42)],
    [21.4, close(hale, she, -0.3, 0.9, 28)],
    [24.6, close(she, hale, 0.5, 0.95, 30)],
    [28, dolly(V(1.15, 1.55, -0.25), V(0.75, 1.4, -0.45), desk, 38)],
    [31, ots(hale, she, 1, 32)],
    [33.4, dolly(V(-3.2, 1.7, -0.4), V(-3.6, 1.8, 0.6), V(0.2, 1.15, -1.5), 46)],
  ], 36);
  t.frame = (time) => {
    walk(she, time, 0.3, 3.6, [0.25, 3.6], [0.25, -0.35]);
    // the contract slides across the desk as the sum is named
    const k = span(time, 28.5, 30.3);
    paper.position.set(-0.28 + k * 0.5, 0.803, -1.95 + k * 0.75);
    paper.rotation.y = k * 0.25;
    cuts(time);
  };
  run(g, t);
}

export function payment(g: Chapter2) {
  g.camera.fov = g.settings.fov;
  g.camera.updateProjectionMatrix();
  g.camera.position.set(0, 1.66, 0.4);
  g.player.pos.set(0, 0, 0.4);
  g.player.yaw = 0;
  g.camera.rotation.set(-0.15, 0, 0, "YXZ");
  g.sound.ding();
  g.modal(g.t("payTitle"), g.t("payBody"), [[g.t("acceptPay"), () => {
    g.flag("paid");
    g.resume();
    g.say("afterPay", 6);
    g.save("office");
  }]], "c2-bank");
}

// ------------------------------------------------------------------ home
export function homecoming(g: Chapter2) {
  g.clearCine();
  const she = heroine(g, -0.5, 3.4, 0);
  const end = 10;
  const t = new Timeline(end, () => { g.clearCine(); release(g); });
  t.at(0.2, () => g.sound.audio.doorCreak(V(-0.5, 1, 4), true));
  lines(g, t, [{ at: 1.4, key: "flatIntro", sec: 6, by: she }]);
  t.at(4.2, () => lookAt(she, V(-4.6, 1.4, -1)));
  t.at(5.8, () => lookAt(she, V(2.2, 0.4, -0.9)));
  t.at(7.4, () => lookAt(she, V(-3.1, 0.5, 1.3)));
  const cuts = rig(g, [
    [0, dolly(V(-4.4, 2.1, -2.4), V(-3.9, 1.8, -1.2), V(-0.7, 1.2, 2.6), 56)],
    [3.6, close(she, V(-4, 1.5, -0.5), 0.3, 1.25, 36)],
    [6.4, dolly(V(0.7, 1.9, 3.2), V(0.1, 1.75, 2.6), V(-3, 0.6, 0.6), 52)],
  ], end);
  t.frame = (time) => {
    stroll(she, time, 0.3, 3.4, [[-0.5, 3.4], [-0.55, 1.7], [-1.55, 0.8]]);
    if (time > 3.6 && time < 6) she.face(-4, -0.4);
    if (time >= 6) she.face(-3.1, 1.3);
    cuts(time);
  };
  run(g, t);
}

/** the management announcement: the building stops being ordinary */
export function notice(g: Chapter2) {
  g.clearCine();
  const from = g.player.pos.clone();
  const she = heroine(g, -2.2, 0.9, PI);
  const end = 13.6;
  const t = new Timeline(end, () => {
    g.clearCine();
    g.player.pos.copy(from);
    release(g);
  });
  const speaker = V(-0.5, 2.8, 3.7);
  t.at(0.1, () => { g.sound.pa(); lookAt(she, speaker); });
  lines(g, t, [
    { at: 0.6, key: "afterNotice", sec: 6.4, by: she },
    { at: 7.4, key: "afterNotice2", sec: 6, by: she },
  ]);
  t.at(3.4, () => { g.sound.audio.bang(V(-0.5, 1, 5), 0.6); lookAt(she, V(-0.5, 1.4, 4)); });
  t.at(8.6, () => lookAt(she, V(-3.15, 0.8, 3.3))).at(11, () => lookAt(she, V(0.75, 1, -0.9)));
  const cuts = rig(g, [
    [0, dolly(V(-4.5, 2.5, -1.6), V(-4, 2.2, -0.8), V(-1.2, 1.5, 2.6), 52)],
    [3.4, close(she, V(-0.5, 1.6, 4), 0.55, 0.9, 32)],
    [5.6, dolly(V(1.8, 1.7, 1.6), V(1.1, 1.65, 2.3), V(-0.6, 1.35, 3.5), 46)],
    [8.6, dolly(V(-0.9, 1.75, 1.2), V(-1.8, 1.6, 1.8), V(-3.6, 0.9, 3.4), 44)],
    [11, close(she, V(0.75, 1.4, -0.9), -0.4, 1.0, 34)],
  ], end);
  t.frame = (time) => {
    if (time >= 3.8) stroll(she, time, 3.8, 5.8, [[-2.2, 0.9], [-0.6, 1.3], [-0.55, 3.25]]);
    if (time >= 5.9 && time < 8.6) she.face(-0.5, 4);
    if (time >= 8.6) she.face(-3.2, 3.2);
    cuts(time);
  };
  run(g, t);
}

// ------------------------------------------------------------------ the neighbours in the lobby (optional)
export function residents(g: Chapter2) {
  const man = cast(g, "elder", -4.4, -3.3, PI, "m_idle_nervous_01");
  const woman = cast(g, "res_f", -5.35, -2.95, PI, "f_idle_nervous_01");
  man.face(-4, 0);
  woman.face(-4.4, -3.3);
  man.emotion = woman.emotion = "fear";
  lookAt(man, V(0, 1.6, 10));
  lookAt(woman, man);
  return { man, woman };
}

export function residentTalk(g: Chapter2) {
  const man = g.cineActors.find((a) => a instanceof Person && a.role === "elder") as Person | undefined;
  const woman = g.cineActors.find((a) => a instanceof Person && a.role === "res_f") as Person | undefined;
  if (!man || !woman) return;
  const from = g.player.pos.clone(), yaw = g.player.yaw;
  const dir = from.clone().sub(man.root.position).setY(0).normalize();
  const spot = man.root.position.clone().addScaledVector(dir, 1.35);
  resolveCircle(spot, 0.3, g.level.colliders);
  const she = heroine(g, spot.x, spot.z, 0);
  she.face(man.root.position.x, man.root.position.z);
  man.face(spot.x, spot.z);
  const noise = V(8, 1.2, -9.8);
  const end = 26;
  const t = new Timeline(end, () => {
    she.root.removeFromParent();
    g.cineActors.splice(g.cineActors.indexOf(she), 1);
    lookAt(man, V(0, 1.6, 10));
    lookAt(woman, man);
    g.player.pos.copy(from);
    g.player.yaw = yaw;
    g.flag("met_resident");
    release(g);
  });
  lines(g, t, [
    { at: 0.4, key: "r1", sec: 4.6, by: man, to: she, gesture: "m_gestic_talk_nervous_01", feel: "fear", others: [she, woman] },
    { at: 5.2, key: "r2", sec: 3, by: she, to: man, others: [man, woman] },
    { at: 8.4, key: "r3", sec: 5, by: man, to: she, gesture: "m_gestic_talk_nervous_01", others: [she] },
    { at: 17.2, key: "r4", sec: 3.2, by: woman, to: man, feel: "fear", others: [man, she] },
    { at: 20.6, key: "r5", sec: 3.4, by: man, to: she, gesture: "m_gestic_talk_sad_01", feel: "sad", others: [she, woman] },
    { at: 23.6, key: "r6", sec: 2.4, by: she, to: man, others: [man, woman] },
  ]);
  t.at(10.8, () => lookAt(man, V(0, 1.5, 10))).at(12.2, () => lookAt(man, she));
  // a bang from the stairwell: everyone stops, turns, and waits
  t.at(13.4, () => {
    g.sound.audio.bang(noise, 1);
    man.emotion = woman.emotion = "surprise";
    man.gesture("m_gestic_listen_nervous_01", 3.6);
    woman.gesture("f_idle_nervous_01", 3.6);
    for (const p of [man, woman, she]) lookAt(p, noise);
  });
  t.at(16.6, () => { man.emotion = woman.emotion = "fear"; });
  const cuts = rig(g, [
    [0, two(she, man, -1, 2.5, 42)],
    [2, ots(man, she, 1, 34)],
    [5.2, ots(she, man, -1, 36)],
    [8.4, close(man, she, 0.45, 0.95, 32)],
    [13.4, close(woman, noise, 0.9, 1.1, 36)],
    [14.6, dolly(V(-5.6, 2, -5.6), V(-4.6, 1.95, -5.8), noise, 40)],
    [17.2, close(woman, man, -0.3, 0.9, 32)],
    [20.6, ots(man, she, -1, 30)],
    [23.6, two(she, man, 1, 2.6, 42)],
  ], end);
  t.frame = (time) => cuts(time);
  run(g, t);
}

// ------------------------------------------------------------------ the roof
function confrontActors(g: Chapter2) {
  let she = g.cineActors.find((a) => a instanceof Human) as Human | undefined;
  const him = g.killerBody;
  if (!she) {
    she = heroine(g, g.player.pos.x, g.player.pos.z, g.player.yaw);
    she.face(g.killer.pos.x, g.killer.pos.z);
  }
  him.face(she.root.position.x, she.root.position.z);
  lookAt(him, she);
  lookAt(she, him);
  return { she, him };
}

export function confront(g: Chapter2) {
  const { she, him } = confrontActors(g);
  const end = 9;
  const t = new Timeline(end, () => { g.cine = null; g.choose(0); });
  lines(g, t, [
    { at: 0.2, key: "confront1", sec: 4 },
    { at: 4.4, key: "confront2", sec: 4.6, by: him, to: she, gesture: "m_gestic_talk_angry_01", feel: "angry" },
  ]);
  const cuts = rig(g, [
    [0, two(she, him, 1, 4.2, 48)],
    [2.6, close(she, him, 0.4, 1.0, 34)],
    [4.4, ots(him, she, 1, 36)],
    [7, close(him, she, 0.25, 1.1, 28)],
  ], end);
  t.frame = (time) => cuts(time);
  run(g, t);
}

/** he hears his daughter's voice on the tape */
export function confrontTape(g: Chapter2) {
  const { she, him } = confrontActors(g);
  const end = 17;
  const t = new Timeline(end, () => { g.cine = null; g.choose(1); });
  lines(g, t, [
    { at: 0.3, key: "tapeText", sec: 5 },
    { at: 5.5, key: "confront3", sec: 3, by: him, to: she, gesture: "m_gestic_talk_sad_01", feel: "sad" },
    { at: 8.6, key: "confront4", sec: 5, by: she, to: him, others: [him] },
    { at: 13.8, key: "confront5", sec: 3.2, by: him, to: she, gesture: "m_gestic_talk_neutral_02", feel: "angry", others: [she] },
  ]);
  t.at(0.6, () => { him.gesture("m_idle_nervous_01", 4.8); lookAt(him, V(him.root.position.x, 0.2, him.root.position.z + 0.4)); });
  const cuts = rig(g, [
    [0, close(him, she, 0.6, 1.5, 34)],
    [3, two(she, him, -1, 3.4, 42)],
    [5.5, close(him, she, -0.2, 0.9, 28)],
    [8.6, ots(she, him, 1, 34)],
    [11.6, close(she, him, -0.45, 0.95, 32)],
    [13.8, ots(him, she, -1, 34)],
  ], end);
  t.frame = (time) => cuts(time);
  run(g, t);
}

// ------------------------------------------------------------------ the fall
export function collapse(g: Chapter2) {
  g.flag("fell_together");
  g.save("collapse", false);
  const p = g.player.pos.clone();
  const she = heroine(g, p.x - 0.4, -93, 0);
  const him = g.killerBody;
  him.root.visible = true;
  him.speed = 0;
  him.gaze.target = null;
  const planks = Array.from({ length: 14 }, (_, i) => box(g, 0x5a3a26, 1.2, 0.07, 0.4, ((i % 4) - 1.5) * 1.1, 0, -89 - (i % 7)));
  const t = new Timeline(17, () => {
    g.cine = null;
    g.clearCine();
    him.root.rotation.z = 0;
    wake(g);
  });
  t.at(0.1, () => { g.say("collapse", 3); g.sound.audio.collapse(); g.player.shake = 1; lookAt(she, him); lookAt(him, she); him.emotion = "surprise"; });
  t.at(2.6, () => { g.sound.audio.splash(V(0, 0, -93)); for (let i = 0; i < 5; i++) disturb(Math.sin(i * 2) * 0.8, -92 + Math.cos(i * 2), 1); });
  t.at(5, () => { g.say("t1", 6); g.sound.score("true"); });
  t.at(9, () => g.sound.audio.splash(V(0, 0, -60)));
  let ripple = 0;
  t.frame = (time, dt) => {
    if (time < 4) {
      // both drop with the walkway
      const k = span(time, 0.8, 3.4), y = -k * k * 7;
      planks.forEach((pl, i) => { pl.position.y = y * (1 + (i % 3) * 0.2); pl.rotation.set(k * (i % 5) * 0.4, i, k * (i % 3)); });
      she.place(-0.6, -92, 0.5, y * 0.5);
      him.place(0.7, -93, PI, y * 0.55);
      she.root.rotation.z = k * 0.9;
      him.root.rotation.z = -k * 0.8;
      const view = time < 1.7 ? two(she, him, 1, 2.7, 50) : dolly(V(1.4, 2.5, -89), V(1.4, 2.5, -89), V(0, 0.9 + y * 0.35, -92.6), 62);
      direct(g.camera, () => [], [[0, view]], 4)(time);
    } else if (time < 14.5) {
      // swept along the channel
      g.ui.fade(0.12);
      const z = -10 - (time - 4) * 7.2;
      she.place(-0.7 + Math.sin(time * 1.7) * 0.3, z - 1.6, PI + Math.sin(time) * 0.7, -0.85 + Math.sin(time * 3) * 0.12);
      him.place(0.8 + Math.cos(time * 1.3) * 0.3, z - 3, PI - Math.cos(time) * 0.7, -0.95 + Math.cos(time * 2.6) * 0.12);
      if ((ripple -= dt) <= 0) { ripple = 0.14; disturb(she.root.position.x, she.root.position.z); disturb(him.root.position.x, him.root.position.z); }
      g.camera.position.set(Math.sin(time) * 0.4, 1.35 + Math.sin(time * 4) * 0.12, z + 1.2);
      g.camera.lookAt(0, 0.2, z - 3);
      g.camera.rotateZ(Math.sin(time * 2.1) * 0.22);
    } else {
      g.ui.fade(span(time, 14.5, 16));
    }
  };
  g.chase = null;
  run(g, t);
}

/** she comes round below the hospital; the three things living there introduce themselves */
export function wake(g: Chapter2) {
  g.mode = "CINE";
  g.enter("depths", "start", false);
  g.ui.fade(1);
  const him = g.killerBody;
  him.root.visible = true;
  him.place(2.4, 7.6, 2.4);
  him.gaze.target = () => g.camera.position;
  him.emotion = "neutral";
  const { stalker, crawler, watcher } = g.hunt;
  watcher.root.position.set(1.5, 0, -10);
  watcher.root.rotation.y = 0;
  stalker.root.position.set(-7, 0, -6);
  stalker.root.rotation.y = 0.6;
  crawler.root.position.set(-13, 0, 1);
  crawler.root.rotation.y = PI / 2;
  const t = new Timeline(17, () => {
    release(g);
    g.hunt.reset(g.level.colliders);
    g.toast("depthsGoal");
  });
  t.at(0.6, () => { g.say("wake", 5); him.talk(3); });
  t.at(6.4, () => g.say("wake2", 5.5));
  // on this route they may never have spoken: he has to give his name before it can be used
  if (!g.data.flags.confronted) t.at(12.1, () => { g.say("wakeName", 4.6); g.flag("knows_name"); him.talk(3); });
  t.at(9.4, () => g.sound.audio.clicks(V(-6, 0.5, 2)));
  t.at(12.4, () => g.sound.audio.shriek(V(-7, 2.4, -6)));
  const cuts = rig(g, [
    [0, dolly(V(0, 0.4, 10), V(0, 1.55, 10), V(0, 3.4, 0), 66, V(2.4, 1.5, 7.6))],
    [6.4, dolly(V(0.5, 1.7, -1), V(1, 2.1, -4.6), V(1.5, 2.6, -10), 44)],
    [9.4, dolly(V(-2.5, 0.75, 4.4), V(-3.4, 0.6, 3.6), () => crawler.root.position.clone().setY(0.5), 48)],
    [12.4, dolly(V(-4.2, 1.5, -1.4), V(-5.7, 2.1, -3.8), V(-7, 1.9, -6), 46, V(-7, 2.45, -5.7))],
    [15.2, dolly(V(1, 1.66, 10), V(0, 1.66, 10), V(0, 1.4, 2), 68)],
  ], 17);
  t.frame = (time, dt) => {
    g.ui.fade(1 - span(time, 0.5, 2.6));
    watcher.pose = time > 7.6 ? "observe" : "still";
    watcher.look = time > 7.6 ? g.camera.position : null;
    crawler.pose = time > 11.4 ? "observe" : "walk";
    crawler.speed = time < 11.4 ? 1.3 : 0;
    if (time > 9.4 && time < 11.4) crawler.root.position.x = -9 + (time - 9.4) * 1.3;
    stalker.pose = time > 13.6 ? "observe" : "still";
    stalker.look = time > 13.6 ? g.camera.position : null;
    for (const c of g.hunt.all) c.update(dt, time);
    cuts(time);
  };
  run(g, t);
}

export function trueEnding(g: Chapter2) {
  Store.unlock("true");
  const { stalker, crawler, watcher } = g.hunt;
  watcher.root.position.set(-6, 0, -12.2);
  watcher.root.scale.setScalar(1);
  watcher.root.rotation.y = -1.9;
  stalker.root.position.set(-4.5, 0, -6.5);
  stalker.root.rotation.y = 0.75;
  crawler.root.position.set(-9, 0, 0.6);
  crawler.root.rotation.y = PI / 2;
  const she = heroine(g, 0.2, 2, 0);
  she.crouch = true;
  const him = g.killerBody;
  him.root.visible = true;
  him.place(1.55, 2.3, 0.5);
  lookAt(she, V(-6, 2.6, -12));
  lookAt(him, V(-6, 2.6, -12));
  g.hands.flashlight.on = false;
  const t = new Timeline(30, () => {
    g.clearCine();
    him.root.visible = false;
    g.finish("true");
  });
  g.sound.score("true");
  say(g, t, 0.5, "t2", 4.5);
  say(g, t, 6, "t3", 4.5);
  lines(g, t, [
    { at: 11.5, key: "t4", sec: 4, by: him, to: she, others: [she] },
    { at: 16, key: "t5", sec: 3.5, by: she, to: him, others: [him] },
  ]);
  say(g, t, 21, "t6", 5);
  t.at(6, () => g.sound.audio.splash(V(-6, 0, 0)));
  t.at(11.5, () => { him.emotion = "sad"; him.gesture("m_gestic_talk_sad_01", 4); });
  t.at(16, () => { him.emotion = "fear"; });
  t.at(21, () => { lookAt(she, V(-4.5, 2.4, -6)); lookAt(him, V(-4.5, 2.4, -6)); });
  t.at(21.5, () => { g.sound.audio.shriek(V(-4.5, 2.4, -6)); g.sound.audio.voice(g.t("t6")); });
  const under = () => crawler.root.position.clone().setY(0.4);
  const cuts = rig(g, [
    [0, dolly(V(-2.4, 2.4, -8.4), V(-3.6, 2.5, -9.8), V(-6, 2.6, -12.2), 40)],
    [6, dolly(V(-2, 3.2, 6), V(-1.4, 2.4, 4.6), under, 52)],
    [11.5, close(him, she, -0.5, 1.15, 32)],
    [16, close(she, him, 0.55, 0.95, 32)],
    [19, two(she, him, -1, 3, 44)],
    [21, dolly(V(-1.3, 1.7, -2.4), V(-3, 2.2, -4.6), V(-4.5, 2.35, -6.4), 44)],
    [25.5, dolly(V(2.6, 1.35, 4.6), V(3, 1.5, 5.4), V(-2, 1.7, -3), 55)],
  ], 30);
  let ripple = 0;
  t.frame = (time, dt) => {
    watcher.pose = time > 1.6 ? "observe" : "still";
    // the head comes round while the body stays where it is
    watcher.look = time > 1.6 ? V(-2, 2.6, -8) : null;
    const slide = span(time, 6, 11.5);
    crawler.pose = time < 11.5 ? "walk" : "observe";
    crawler.speed = time > 6 && time < 11.5 ? 2 : 0;
    crawler.root.position.set(-9 + slide * 13, -0.52 + span(time, 9.8, 11) * 0.12, 0.6);
    if (time > 6 && time < 11.5 && (ripple -= dt) <= 0) { ripple = 0.12; disturb(crawler.root.position.x + 0.6, 0.6); disturb(crawler.root.position.x - 0.8, 0.6, 0.7); }
    stalker.pose = time < 21 ? "still" : time < 26 ? "observe" : "walk";
    stalker.look = time > 21 ? she.head() : null;
    stalker.speed = time > 26 ? 0.7 : 0;
    if (time > 26) stalker.root.position.set(-4.5 + (time - 26) * 0.42, 0, -6.5 + (time - 26) * 0.55);
    for (const c of g.hunt.all) c.update(dt, time);
    g.ui.fade(span(time, 27.5, 30));
    cuts(time);
  };
  run(g, t);
}

// ------------------------------------------------------------------ courtyard endings
function emergency(g: Chapter2, kind: "police" | "ambulance", x: number, z: number) {
  const car = prop(g, makeVehicle(kind, kind === "police" ? 0xdfe3e8 : 0xeeeeea));
  car.position.set(x, 0, z);
  const glow = new THREE.PointLight(0xff2020, 30, 18, 1.4);
  glow.position.set(0, 2.4, 0);
  car.add(glow);
  return {
    car,
    /** drive from x0 to x1 along the street */
    drive(x0: number, x1: number, k: number) {
      car.position.x = THREE.MathUtils.lerp(x0, x1, k);
      car.rotation.y = x1 > x0 ? PI / 2 : -PI / 2;
    },
    flash(t: number) {
      glow.color.set(Math.sin(t * 9 + x) > 0 ? 0xff2020 : 0x2050ff);
      glow.intensity = 18 + Math.abs(Math.sin(t * 9 + x)) * 24;
    },
  };
}
const RESIDENTS: Role[] = ["res_f", "elder", "res_m", "res_f2", "res_m2"];

function toCourt(g: Chapter2) {
  g.mode = "CINE";
  g.clearCine();
  g.enter("court", "start", false);
  g.ui.showHud(false);
  g.handsVisible = true;
}
function insert(g: Chapter2, title: string, body: string) {
  const card = el("div", "c2-insert");
  card.append(el("i", "", "⊘<br>≡"), el("strong"), el("p"));
  card.querySelector("strong")!.textContent = title;
  card.querySelector("p")!.textContent = body;
  g.ui.open("c2-clear", card);
}

function normal(g: Chapter2) {
  toCourt(g);
  const she = heroine(g, 0, 23, PI);
  const cars = [emergency(g, "police", -34, 37), emergency(g, "police", 34, 39.5), emergency(g, "ambulance", -40, 41)];
  // every route goes through the open gate and down the paving either side of the pool
  const officerRoutes: Pt[][] = [
    [[-3, 36], [-1.2, 32.5], [0.05, 31.15]],
    [[-1.4, 36], [-1.6, 31], [-3.2, 21.6], [-9.3, 16.2], [-9.3, -2.6], [-2, -7]],
    [[1.4, 36], [1.6, 31], [3.2, 21.4], [9, 16.2], [9, -2.6], [0.2, -7]],
    [[3, 36], [2.8, 31], [4.2, 21], [9.7, 16.6], [9.7, -2.6], [2.4, -7]],
  ];
  const medicRoute: Pt[] = [[2.2, 37.6], [2.4, 31], [3.4, 21.4], [9.3, 16.4], [9.3, 2.4], [4.6, 2]];
  const residentRoutes: Pt[][] = RESIDENTS.map((_, i) => {
    const side = i < 3 ? -1 : 1, lane = 9 + (i % 2) * 0.6;
    const end: Pt = [[-6, 22], [-3, 24], [-1, 22], [3, 24], [6, 22]][i] as Pt;
    return [[-2 + i, -9], [side * 4, -6], [side * lane, -2.8], [side * lane, 16], end];
  });
  const officers = (["officer_m", "officer_f", "officer_m", "officer_f"] as Role[]).map((r, i) => cast(g, r, officerRoutes[i][0][0], officerRoutes[i][0][1], 0));
  const medic = cast(g, "medic", medicRoute[0][0], medicRoute[0][1], 0);
  const people = RESIDENTS.map((r, i) => cast(g, r, -2 + i, -9, PI));
  const lead = officers[0];
  const t = new Timeline(40, () => done(g, "normal"));
  g.sound.score("normal");
  say(g, t, 1, "n1", 4);
  lines(g, t, [
    { at: 11.5, key: "n2", sec: 4, by: lead, to: she, gesture: "m_gestic_talk_neutral_01", others: [she] },
    { at: 16, key: "n3", sec: 5, by: she, to: lead, others: [lead] },
  ]);
  say(g, t, 23, "n4", 7);
  t.at(8, () => { g.sound.siren(0.05); });
  t.at(2, () => lookAt(she, V(-8, 1.6, 37))).at(9, () => lookAt(she, lead));
  t.at(16.5, () => lead.gesture("m_gestic_listen_accept_03", 4));
  // the second officer calls it in while the first one listens to her
  t.at(9.2, () => medic.gesture("m_idle_look_around_01", 1));
  t.at(22.5, () => lead.gesture("m_cell_phone_listen_01", 6));
  t.at(21, () => { lead.emotion = "surprise"; });
  t.at(24, () => { for (const p of people) p.emotion = "fear"; });
  t.at(31.5, () => insert(g, "MERIDIAN — SITE TWO", g.t("n5")));
  const cuts = rig(g, [
    [0, dolly(V(3, 1.5, 24.5), V(1.8, 1.55, 25.5), V(-2, 1.4, 34), 58)],
    [6, close(she, V(0, 1.6, 36), 0.6, 1.3, 36)],
    [9, dolly(V(3.6, 1.7, 29), V(3, 1.7, 29.8), V(-0.3, 1.3, 31), 44)],
    [11.5, ots(lead, she, 1, 34)],
    [16, ots(she, lead, -1, 34)],
    [19.5, two(she, lead, 1, 2.8, 40)],
    [23, dolly(V(-9, 2.6, 22), V(-7, 3.4, 27), V(0, 1.3, 2), 50)],
    [29, dolly(V(-9, 4.5, 30), V(-5, 5.5, 31), V(0, 3, -8), 55, V(0, 11, -8))],
  ], 40);
  t.frame = (time) => {
    const arrive = span(time, 1, 9);
    cars[0].drive(-34, -8, arrive);
    cars[1].drive(34, 9, arrive);
    cars[2].drive(-40, -15, arrive);
    for (const c of cars) c.flash(time);
    walk(she, time, 0, 5.5, [0, 23], [0, 29.8]);
    if (time > 5.6 && time < 30) she.place(0, 29.8, PI);
    officers.forEach((o, i) => {
      if (i === 0) {
        if (time >= 7.5) stroll(o, time, 7.5, 11, officerRoutes[0]);
        if (time > 11.1) o.face(0, 29.8);
      } else if (time >= 9 + i) stroll(o, time, 9 + i, 24 + i * 1.5, officerRoutes[i]);
    });
    if (time >= 10) stroll(medic, time, 10, 27, medicRoute);
    people.forEach((r, i) => { if (time >= 17 + i * 1.6) stroll(r, time, 17 + i * 1.6, 33 + i * 1.4, residentRoutes[i]); });
    separate([...officers.slice(1), medic, ...people]);
    cuts(time);
  };
  run(g, t);
}

function bad(g: Chapter2) {
  toCourt(g);
  const fog = g.scene.fog as THREE.FogExp2;
  for (const l of g.level.lamps) if (Math.abs(l.pos.x) < 8 && l.pos.z < 22) l.off = true;
  const she = heroine(g, -3, 18, -0.4);
  she.crouch = true;
  const cars = [emergency(g, "police", -44, 37), emergency(g, "ambulance", 46, 40.5)];
  // from the ambulance, through the gate and down the clear west side of the pool
  const carry: Pt[] = [[2, 33.5], [2, 29], [-3.6, 21.8], [-9.4, 16.4], [-9.4, 7]];
  const reach = lengthOf(carry) - 1.3;
  const bearers = [cast(g, "medic", 2, 30, 0), cast(g, "officer_m", 2, 33, 0)];
  const officer = cast(g, "officer_f", -0.5, 25, PI);
  const stretcher = box(g, 0x8a8f96, 0.7, 0.08, 2, 2, 0.85, 31);
  const sheet = covered(g, 2, 1.02, 31);
  // the covered rows that are already waiting
  for (let i = 0; i < 9; i++) {
    covered(g, 6 + (i % 3) * 1.1, 0.16, 16 + Math.floor(i / 3) * 2.4);
    if (i % 3 === 0) box(g, 0x3a0503, 0.9, 0.012, 0.7, 6 + (i % 2), 0.01, 15.4 + i * 0.5);
  }
  for (let i = 0; i < 12; i++) box(g, i % 2 ? 0x6a2a20 : 0x2a3a5a, 0.3, 0.14, 0.22, Math.sin(i * 7) * 5, 0.07, -5 + (i % 6) * 1.4).rotation.y = i;
  const t = new Timeline(44, () => done(g, "bad"));
  say(g, t, 1, "b1", 5);
  t.at(9, () => g.sound.score("bad"));
  say(g, t, 11, "b2", 7);
  say(g, t, 21, "b3", 7);
  lines(g, t, [
    { at: 30.5, key: "b4", sec: 4.5, by: officer, to: she, feel: "sad", gesture: "m_gestic_talk_sad_01", others: [she] },
    { at: 37, key: "b5", sec: 5, by: she, others: [officer] },
  ]);
  t.at(21, () => g.sound.pa());
  t.at(12, () => g.sound.siren(0.012));
  lookAt(she, V(-4, 0, 16));
  t.at(6, () => lookAt(she, V(0, 1, 9))).at(14, () => lookAt(she, bearers[0])).at(37.5, () => lookAt(she, V(-3.4, 0.2, 18.8)));
  const night = new THREE.Color(0x1a2030), dawn = new THREE.Color(0x8a90a0);
  const cuts = rig(g, [
    [0, dolly(V(-1.2, 1.25, 21), V(-1.4, 1.8, 20.6), V(-3.1, 0.9, 17.8), 42)],
    [10, dolly(V(-9, 7, 30), V(-7.5, 6, 29), V(3, 1, 6), 52)],
    [24, dolly(V(10.5, 1.9, 24), V(10.5, 1.9, 21), V(6.6, 0.2, 17.5), 46)],
    [30.5, ots(officer, she, 1, 36)],
    [34, close(officer, she, 0.4, 1, 32)],
    [36, close(she, officer, -0.6, 1.0, 32)],
    [40, dolly(V(-5.5, 2.4, 15), V(-8, 6, 9), V(-3, 1, 18), 40)],
  ], 44);
  t.frame = (time) => {
    const day = span(time, 8, 18);
    // a cold dawn: they came when the night was already over
    (g.scene.background as THREE.Color).copy(night).lerp(dawn, day);
    fog.color.copy(night).lerp(dawn, day);
    fog.density = 0.02;
    cars[0].drive(-44, -9, span(time, 8, 17));
    cars[1].drive(46, 12, span(time, 8, 17));
    for (const c of cars) c.flash(time * 0.35);
    // distance along the route: out empty-handed, back with the covered body
    const s = time < 24 ? THREE.MathUtils.lerp(1.3, reach, span(time, 13, 24)) : THREE.MathUtils.lerp(reach, 1.3, span(time, 25, 38));
    const moving = (time > 13 && time < 24) || (time > 25 && time < 38);
    bearers.forEach((b, i) => {
      const at = along(carry, s + (i ? -1.3 : 1.3));
      b.place(at.x, at.z, time < 24 ? at.yaw : at.yaw + PI);
      b.speed = moving ? (reach - 1.3) / 12 : 0;
    });
    const mid = along(carry, s);
    stretcher.position.set(mid.x, 0.85, mid.z);
    sheet.position.set(mid.x, 1.02, mid.z);
    stretcher.rotation.y = sheet.rotation.y = mid.yaw;
    sheet.visible = time > 24;
    walk(officer, time, 25, 30, [-0.5, 25], [-2.35, 18.9]);
    if (time >= 30) officer.face(-3, 18);
    g.ui.fade(span(time, 41, 44) * 0.8);
    cuts(time);
  };
  run(g, t);
}

function simp(g: Chapter2) {
  g.mode = "CINE";
  g.clearCine();
  g.enter("roof", "start", false);
  // the dining table ends at z = 2.1: they talk well clear of it
  const Z = 3.5;
  const she = heroine(g, -1.2, Z, -PI / 2);
  const him = makeKiller();
  g.scene.add(him.root);
  g.cineActors.push(him);
  g.killerBody.root.visible = false;
  him.place(1.2, Z, PI / 2);
  lookAt(she, him);
  lookAt(him, she);
  const t = new Timeline(36, () => done(g, "simp"));
  g.sound.score("simp");
  lines(g, t, [
    { at: 1, key: "s1", sec: 3.5, by: him, to: she, gesture: "m_gestic_listen_deny_01", feel: "angry", others: [she] },
    { at: 5.5, key: "s2", sec: 5, by: she, to: him, others: [him] },
    { at: 12, key: "s3", sec: 5, by: him, to: she, gesture: "m_gestic_talk_neutral_02", feel: "neutral", others: [she] },
    { at: 18.5, key: "s4", sec: 5, by: she, to: him, others: [him] },
  ]);
  t.at(8.5, () => { him.emotion = "sad"; lookAt(him, V(0, 0, Z + 0.6)); }).at(10.6, () => lookAt(him, she));
  t.at(21.5, () => him.gesture("m_gestic_listen_accept_04", 2.5));
  t.at(28, () => { g.sound.buzz(); insert(g, "UNKNOWN NUMBER · SITE TWO", g.t("s5")); });
  const cuts = rig(g, [
    [0, dolly(V(0, 1.7, 7.9), V(0, 1.65, 6.5), V(0, 1.3, Z), 44)],
    [2, ots(him, she, 1, 34)],
    [5.5, ots(she, him, -1, 34)],
    [9, close(him, she, 0.45, 1, 30)],
    [12, close(him, she, -0.3, 0.9, 28)],
    [15.5, close(she, him, 0.4, 0.9, 30)],
    [18.5, two(she, him, 1, 3, 40)],
    [24, dolly(V(5, 2.5, 8.6), V(5, 5.5, 8.6), V(-4, 1.3, 0), 55, V(-8, 0, -5))],
  ], 36);
  t.frame = (time) => {
    if (time > 24) {
      lookAt(she, null);
      stroll(she, time, 24, 34, [[-1.2, Z], [-3.2, 3.3], [-6, 0], [-10.2, -5.6]]);
      if (time >= 24.6) stroll(him, time, 24.6, 35, [[1.2, Z], [-0.8, 4], [-3.3, 3.8], [-6.6, 0.3], [-8.4, -5.2]]);
    }
    g.ui.fade(span(time, 34, 36) * 0.7);
    cuts(time);
  };
  run(g, t);
}

function done(g: Chapter2, id: EndingId) {
  g.cine = null;
  g.clearCine();
  for (const l of g.levels.court.lamps) l.off = false;
  g.camera.fov = g.settings.fov;
  g.camera.updateProjectionMatrix();
  g.endCard(id);
}

export function ending(g: Chapter2, id: Exclude<EndingId, "true">) {
  g.sound.audio.stopVoice();
  ({ normal, bad, simp })[id](g);
}

import * as THREE from "three";
import { Timeline } from "../game/Timeline";
import { el } from "../ui/UI";
import { Human, makeCreature, makeKiller } from "./actors";
import { Store } from "./save";
import type { Chapter2 } from "./Chapter2";
import type { EndingId } from "./story";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const ease = (k: number) => THREE.MathUtils.smoothstep(k, 0, 1);
const span = (t: number, a: number, b: number) => ease((t - a) / (b - a));
type Tint = ConstructorParameters<typeof Human>[1];

function shot(g: Chapter2, from: THREE.Vector3, to: THREE.Vector3, fov = 50) {
  g.camera.position.copy(from);
  g.camera.lookAt(to);
  if (g.camera.fov !== fov) { g.camera.fov = fov; g.camera.updateProjectionMatrix(); }
}
function human(g: Chapter2, x: number, z: number, yaw: number, tint: Tint = {}, hidden: string[] = []) {
  const h = new Human(g.character, tint, hidden).place(x, z, yaw);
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
function officer(g: Chapter2, x: number, z: number) {
  const h = human(g, x, z, 0, OFFICER);
  const cap = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x0b1330, roughness: 0.6 });
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.115, 0.09, 16), mat);
  const brim = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.015, 0.09), mat);
  brim.position.set(0, -0.04, 0.14);
  const badge = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.01), new THREE.MeshStandardMaterial({ color: 0xd8b860, metalness: 0.9, roughness: 0.3 }));
  badge.position.set(0, 0, 0.128);
  cap.add(crown, brim, badge);
  cap.position.set(0, 1.71, 0);
  h.root.add(cap);
  return h;
}
/** walk an actor in a straight line during [a, b] */
function walk(h: Human, t: number, a: number, b: number, from: [number, number], to: [number, number]) {
  const k = THREE.MathUtils.clamp((t - a) / (b - a), 0, 1);
  const dx = to[0] - from[0], dz = to[1] - from[1];
  h.speed = t > a && t < b ? Math.hypot(dx, dz) / (b - a) : 0;
  if (t >= a) h.place(from[0] + dx * k, from[1] + dz * k, Math.atan2(-dx, -dz));
}
function say(g: Chapter2, t: Timeline, at: number, key: string, sec = 4) {
  t.at(at, () => g.say(key, sec));
}
function run(g: Chapter2, t: Timeline) {
  g.mode = "CINE";
  g.cine = t;
  g.camOn = g.blocking = false;
  g.ui.close();
}

// ------------------------------------------------------------------ scene 1
export function executive(g: Chapter2) {
  return human(g, 0, -2.6, Math.PI, { jacket: 0x7a1f2b, pants: 0x1a1416, shirt: 0xe8e0d0, hair: 0x1c1410, gloves: 0xc99b80 });
}
export function office(g: Chapter2) {
  g.mode = "CINE";
  g.enter("office", "start", false);
  g.clearCine();
  const hale = executive(g);
  human(g, 0.5, 0.7, -0.1); // the protagonist, same model as in the endings
  const t = new Timeline(36, () => {
    g.cine = null;
    g.ui.fade(0);
    g.clearCine();
    // the executive stays at her desk while the player walks out
    executive(g);
    payment(g);
  });
  g.ui.fade(1);
  t.at(0.4, () => { g.ui.fade(0); g.say("exName", 3.5); });
  const lines: [number, string, number][] = [[4, "d1", 4.6], [8.8, "d2", 3], [12, "d3", 5], [17.4, "d4", 2.6], [21.4, "d5", 2.6], [24.6, "d6", 3.2], [28, "d7", 5], [33.4, "d8", 2.4]];
  for (const [at, key, sec] of lines) say(g, t, at, key, sec);
  t.frame = (time) => {
    hale.action = time > 32 ? "interact" : "";
    if (time < 8) shot(g, V(4.2 - span(time, 0, 8) * 1.6, 2.2, 3.6), V(-0.5, 1.2, -2.4), 58);
    else if (time < 17) shot(g, V(1.3, 1.75, 1.9), V(-0.1, 1.45, -2.6), 34);
    else if (time < 21) shot(g, V(-1.2, 1.7, -3.6), V(0.5, 1.5, 0.7), 36);
    else if (time < 28) shot(g, V(-0.7 + span(time, 21, 28) * 0.3, 1.62, -0.9), V(0, 1.55, -2.6), 36);
    else shot(g, V(-3.4, 1.7, -0.5 - span(time, 28, 36)), V(1.5, 1.2, -4), 52);
  };
  run(g, t);
}

export function payment(g: Chapter2) {
  g.camera.fov = g.settings.fov;
  g.camera.updateProjectionMatrix();
  g.camera.position.set(0, 1.66, 0.4);
  g.player.pos.set(0, 0, 0.4);
  g.player.yaw = 0;
  g.camera.rotation.set(-0.1, 0, 0, "YXZ");
  g.sound.ding();
  g.modal(g.t("payTitle"), g.t("payBody"), [[g.t("acceptPay"), () => {
    g.flag("paid");
    g.resume();
    g.say("afterPay", 6);
    g.save("office");
  }]], "c2-bank");
}

// ------------------------------------------------------------------ the fall
export function collapse(g: Chapter2) {
  g.flag("fell_together");
  g.save("collapse", false);
  const p = g.player.pos.clone();
  const she = human(g, p.x - 0.4, -93, 0);
  const him = g.killerBody;
  him.root.visible = true;
  him.speed = 0;
  const planks = Array.from({ length: 14 }, (_, i) => box(g, 0x5a3a26, 1.2, 0.07, 0.4, ((i % 4) - 1.5) * 1.1, 0, -89 - (i % 7)));
  const t = new Timeline(17, () => {
    g.cine = null;
    g.clearCine();
    him.root.rotation.z = 0;
    wake(g);
  });
  t.at(0.1, () => { g.say("collapse", 3); g.sound.audio.collapse(); g.player.shake = 1; });
  t.at(2.6, () => g.sound.audio.splash(V(0, 0, -93)));
  t.at(5, () => { g.say("t1", 6); g.sound.score("true"); });
  t.at(9, () => g.sound.audio.splash(V(0, 0, -60)));
  t.frame = (time) => {
    if (time < 4) {
      // both drop with the walkway
      const k = span(time, 0.8, 3.4), y = -k * k * 7;
      planks.forEach((pl, i) => { pl.position.y = y * (1 + (i % 3) * 0.2); pl.rotation.set(k * (i % 5) * 0.4, i, k * (i % 3)); });
      she.place(-0.6, -92, 0.5, y * 0.5);
      him.place(0.7, -93, Math.PI, y * 0.55);
      she.root.rotation.z = k * 0.9;
      him.root.rotation.z = -k * 0.8;
      shot(g, V(1.4, 2.5, -89), V(0, 0.9 + y * 0.35, -92.6), 62);
    } else if (time < 14.5) {
      // swept along the channel
      g.ui.fade(0.12);
      const z = -10 - (time - 4) * 7.2;
      she.place(-0.7 + Math.sin(time * 1.7) * 0.3, z - 1.6, Math.PI + Math.sin(time) * 0.7, -0.85 + Math.sin(time * 3) * 0.12);
      him.place(0.8 + Math.cos(time * 1.3) * 0.3, z - 3, Math.PI - Math.cos(time) * 0.7, -0.95 + Math.cos(time * 2.6) * 0.12);
      shot(g, V(Math.sin(time) * 0.4, 1.35 + Math.sin(time * 4) * 0.12, z + 1.2), V(0, 0.2, z - 3), 66);
      g.camera.rotateZ(Math.sin(time * 2.1) * 0.22);
    } else {
      g.ui.fade(span(time, 14.5, 16));
    }
  };
  g.chase = null;
  run(g, t);
}

/** she comes round below the hospital; the player is in control again, in a place that is not empty */
function wake(g: Chapter2) {
  g.mode = "CINE";
  g.enter("depths", "start", false);
  g.ui.fade(1);
  const him = g.killerBody;
  him.root.visible = true;
  him.place(2.4, 7.6, 2.4);
  const watcher = makeCreature("watcher"), swimmer = makeCreature("swimmer"), hanger = makeCreature("hanger");
  watcher.root.position.set(1.5, 0, -15.2);
  swimmer.root.position.set(-18, 0.02, 1);
  swimmer.root.rotation.y = Math.PI / 2;
  hanger.root.position.set(-7, 6.4, -12);
  for (const c of [watcher, swimmer, hanger]) prop(g, c.root);
  let age = 0;
  const lv = g.level;
  const anim = (time: number, dt: number) => {
    if (!swimmer.root.parent) return void lv.anim.splice(lv.anim.indexOf(anim), 1);
    age += dt;
    watcher.update(time);
    swimmer.update(time);
    hanger.update(time);
    swimmer.root.position.x = -18 + ((age * 2.3) % 40);
    swimmer.root.position.z = 2 + Math.sin(age * 0.4) * 2;
    hanger.root.position.x = -7 + Math.sin(age * 0.33) * 7;
    him.root.rotation.y = Math.atan2(g.player.pos.x - him.root.position.x, g.player.pos.z - him.root.position.z);
  };
  lv.anim.push(anim);
  const t = new Timeline(13, () => {
    g.cine = null;
    g.ui.fade(0);
    g.mode = "PLAY";
    g.camera.fov = g.settings.fov;
    g.camera.updateProjectionMatrix();
    g.toast("depthsGoal");
  });
  t.at(0.6, () => g.say("wake", 5));
  t.at(6.4, () => g.say("wake2", 5.5));
  t.at(9, () => g.sound.audio.shriek(V(-10, 3, -14)));
  t.frame = (time) => {
    g.ui.fade(1 - span(time, 0.5, 3));
    const up = span(time, 3, 8);
    shot(g, V(0, 0.35 + up * 1.31, 10), V(up * 2.6 * (1 - span(time, 8.5, 12)), 3.5 - up * 2.2, 0), 68);
  };
  run(g, t);
}

export function trueEnding(g: Chapter2) {
  Store.unlock("true");
  const watcher = makeCreature("watcher");
  watcher.root.position.set(-3, 0, -6);
  prop(g, watcher.root);
  const she = human(g, 0.2, 2, 0);
  she.crouch = true;
  g.killerBody.root.visible = true;
  g.killerBody.place(1.8, 2.4, 0.2);
  g.hands.flashlight.on = false;
  const t = new Timeline(30, () => {
    g.clearCine();
    g.killerBody.root.visible = false;
    g.finish("true");
  });
  g.sound.score("true");
  say(g, t, 0.5, "t2", 4.5);
  say(g, t, 6, "t3", 4.5);
  say(g, t, 11.5, "t4", 4);
  say(g, t, 16, "t5", 3.5);
  say(g, t, 21, "t6", 5);
  t.at(6, () => g.sound.audio.splash(V(-6, 0, 0)));
  t.at(21.5, () => { g.sound.audio.shriek(V(0, 3, -14)); g.sound.audio.voice(g.t("t6")); });
  t.frame = (time) => {
    watcher.update(time);
    if (time < 6) shot(g, V(-1 + span(time, 0, 6) * 2, 2.6, -8.5), V(1.5, 2.6, -15), 40);
    else if (time < 11.5) shot(g, V(5, 3.8 - span(time, 6, 11.5), 6), V(-3, 0, 0), 60);
    else if (time < 21) shot(g, V(-1.2, 1.25, 4.6), V(1, 1.3, 2), 46);
    else {
      watcher.root.position.z = -6 + span(time, 21, 29) * 5;
      shot(g, V(0.8, 1.2, 4 + span(time, 21, 29) * 1.5), V(-2.6, 2.6, -5), 55);
    }
    g.ui.fade(span(time, 27, 30));
  };
  run(g, t);
}

// ------------------------------------------------------------------ courtyard endings
function policeCar(g: Chapter2, x: number, z: number, body = 0xdfe3e8, stripe = 0x14213d) {
  const car = prop(g, new THREE.Group());
  const part = (color: number, w: number, h: number, d: number, px: number, py: number, pz: number, emissive = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.25, metalness: 0.5, emissive, emissiveIntensity: 3 }));
    m.position.set(px, py, pz);
    car.add(m);
    return m;
  };
  part(body, 4.4, 0.62, 1.9, 0, 0.68, 0);
  part(0x101820, 2.3, 0.52, 1.72, -0.2, 1.24, 0);
  part(body, 1.7, 0.08, 1.64, -0.25, 1.54, 0);
  part(stripe, 4.42, 0.2, 1.92, 0, 0.7, 0);
  for (const wx of [-1.45, 1.45]) for (const wz of [-0.9, 0.9]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.26, 18), new THREE.MeshStandardMaterial({ color: 0x0b0b0b }));
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(wx, 0.34, wz);
    car.add(wheel);
  }
  const red = part(0x200000, 0.36, 0.16, 0.5, -0.25, 1.66, -0.35, 0xff1010), blue = part(0x000020, 0.36, 0.16, 0.5, -0.25, 1.66, 0.35, 0x1040ff);
  const glow = new THREE.PointLight(0xff2020, 30, 18, 1.4);
  glow.position.set(0, 2.2, 0);
  car.add(glow);
  car.position.set(x, 0, z);
  return {
    car,
    flash(t: number) {
      const r = Math.sin(t * 9 + x) > 0;
      glow.color.set(r ? 0xff2020 : 0x2050ff);
      (red.material as THREE.MeshStandardMaterial).emissiveIntensity = r ? 4 : 0.2;
      (blue.material as THREE.MeshStandardMaterial).emissiveIntensity = r ? 0.2 : 4;
    },
  };
}
const OFFICER: Tint = { jacket: 0x14213d, pants: 0x0c1224, shirt: 0x8fa8d0, boots: 0x0a0a0a };
const RESIDENTS: Tint[] = [
  { jacket: 0xb8b0a0, pants: 0x34425a, hair: 0x2a1a10 }, { jacket: 0x6a3a3a, pants: 0x222222 }, { jacket: 0x3a6a5a, pants: 0x4a3a2a, hair: 0x777066 },
  { jacket: 0xc9a24a, pants: 0x1c2430 }, { jacket: 0x8890b0, pants: 0x55504a, hair: 0x101010 },
];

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
  const she = human(g, 0, 23, Math.PI);
  const cars = [policeCar(g, -34, 37), policeCar(g, 34, 39), policeCar(g, -40, 40, 0xf0f0f0, 0xb01818)];
  const officers = [0, 1, 2, 3].map((i) => officer(g, -3 + i * 2, 36));
  const residents = RESIDENTS.map((tint, i) => human(g, -2 + i, -9, Math.PI, tint));
  const t = new Timeline(40, () => done(g, "normal"));
  g.sound.score("normal");
  say(g, t, 1, "n1", 4);
  say(g, t, 11.5, "n2", 4);
  say(g, t, 16, "n3", 5);
  say(g, t, 23, "n4", 7);
  t.at(8, () => g.sound.siren(0.05));
  t.at(31.5, () => insert(g, "MERIDIAN — SITE TWO", g.t("n5")));
  t.frame = (time) => {
    cars.forEach((c, i) => {
      c.flash(time);
      c.car.position.x = THREE.MathUtils.lerp(i === 1 ? 34 : -34 - i * 4, [-8, 9, -15][i], span(time, 1, 9));
    });
    walk(she, time, 0, 6, [0, 23], [0, 30]);
    if (time > 6 && time < 11) she.place(0, 30, Math.PI);
    officers.forEach((o, i) => {
      if (i === 0) walk(o, time, 8, 11, [-1, 36], [0, 31.2]);
      else walk(o, time, 9 + i, 22 + i, [-4 + i * 3, 36], [-2 + i * 1.4, -7]);
    });
    she.action = time > 14 && time < 17 ? "interact" : "";
    residents.forEach((r, i) => walk(r, time, 18 + i * 1.6, 34 + i * 1.6, [-1.6 + i * 0.8, -9], [-6 + i * 3, 24 + (i % 2) * 2]));
    if (time < 10) shot(g, V(3 - span(time, 0, 10) * 1.2, 1.5, 34.6), V(-0.4, 1.4, 27), 55);
    else if (time < 22) shot(g, V(3, 1.75, 30.2), V(-0.3, 1.45, 30.6), 40);
    else shot(g, V(-13 + span(time, 22, 40) * 6, 4.5, 28), V(0, 3 + span(time, 30, 40) * 8, -8), 55);
  };
  run(g, t);
}

function bad(g: Chapter2) {
  toCourt(g);
  const fog = g.scene.fog as THREE.FogExp2;
  for (const l of g.level.lamps) if (Math.abs(l.pos.x) < 8 && l.pos.z < 22) l.off = true;
  const she = human(g, -3, 18, -0.4);
  she.crouch = true;
  const cars = [policeCar(g, -44, 37), policeCar(g, 46, 40, 0xf0f0f0, 0xb01818)];
  const bearers = [officer(g, 2, 30), officer(g, 2, 32)];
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
  say(g, t, 30.5, "b4", 4.5);
  say(g, t, 37, "b5", 5);
  t.at(21, () => g.sound.pa());
  t.at(12, () => g.sound.siren(0.012));
  const night = new THREE.Color(0x1a2030), dawn = new THREE.Color(0x8a90a0);
  t.frame = (time) => {
    const day = span(time, 8, 18);
    // a cold dawn: they came when the night was already over
    (g.scene.background as THREE.Color).copy(night).lerp(dawn, day);
    fog.color.copy(night).lerp(dawn, day);
    fog.density = 0.02;
    cars.forEach((c, i) => { c.flash(time * 0.35); c.car.position.x = THREE.MathUtils.lerp(i ? 46 : -44, i ? 12 : -9, span(time, 8, 17)); });
    const z = time < 24 ? 31 - span(time, 14, 24) * 40 : -9 + span(time, 25, 36) * 38;
    bearers.forEach((b, i) => { b.place(2, z + (i ? 1.3 : -1.3), time < 24 ? 0 : Math.PI); b.speed = (time > 14 && time < 24) || (time > 25 && time < 36) ? 1.2 : 0; });
    stretcher.position.z = sheet.position.z = z;
    sheet.visible = time > 24;
    if (time < 10) shot(g, V(-1.2, 1.25 + span(time, 0, 10) * 0.6, 21), V(-3.2, 0.8, 17), 42);
    else if (time < 24) shot(g, V(-9, 7, 30), V(3, 1, 6), 52);
    else if (time < 36) shot(g, V(10.5, 1.9, 24 - span(time, 24, 36) * 3), V(6.6, 0.2, 17.5), 46);
    else shot(g, V(-4.6, 1.5, 16.2), V(-3, 1.1, 18), 34);
    g.ui.fade(span(time, 41, 44) * 0.8);
  };
  run(g, t);
}

function simp(g: Chapter2) {
  g.mode = "CINE";
  g.clearCine();
  g.enter("roof", "start", false);
  const she = human(g, -1.2, 2, -Math.PI / 2);
  const him = makeKiller(g.character);
  g.scene.add(him.root);
  g.cineActors.push(him);
  g.killerBody.root.visible = false;
  him.place(1.6, 2, Math.PI / 2);
  const t = new Timeline(36, () => done(g, "simp"));
  g.sound.score("simp");
  say(g, t, 1, "s1", 3.5);
  say(g, t, 5.5, "s2", 5);
  say(g, t, 12, "s3", 5);
  say(g, t, 18.5, "s4", 5);
  t.at(28, () => { g.sound.buzz(); insert(g, "UNKNOWN NUMBER · SITE TWO", g.t("s5")); });
  t.frame = (time) => {
    if (time < 11) shot(g, V(0.2, 1.7, 6.6 - span(time, 0, 11) * 1.4), V(0.2, 1.3, 2), 44);
    else if (time < 18) shot(g, V(-2.3, 1.75, 1.2), V(1.6, 1.65, 2), 34);
    else if (time < 24) shot(g, V(2.7, 1.8, 2.9), V(-1.2, 1.55, 2), 36);
    else {
      walk(she, time, 24, 34, [-1.2, 2], [-10.2, -5.6]);
      walk(him, time, 24.6, 35, [1.6, 2], [-8.4, -5.2]);
      shot(g, V(5, 2.5 + span(time, 24, 36) * 3, 7.5), V(-6, 1.5 - span(time, 30, 36), -3), 55);
    }
    g.ui.fade(span(time, 34, 36) * 0.7);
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

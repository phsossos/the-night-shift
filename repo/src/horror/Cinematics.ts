import * as THREE from "three";
import type { Game } from "../game/Game";
import { Timeline } from "../game/Timeline";
import { CharacterAnimator } from "../character/CharacterAnimator";
import { instantiate, loadCharacter } from "../character/CharacterAsset";

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const ease = (k: number) => THREE.MathUtils.smoothstep(k, 0, 1);

function look(g: Game, from: THREE.Vector3, to: THREE.Vector3, roll = 0) {
  g.camera.position.copy(from);
  g.camera.lookAt(to);
  if (roll) g.camera.rotateZ(roll);
}

export function openingSequence(g: Game) {
  const t = new Timeline(12.5, () => {
    g.teleport("surface", 0, 28.5, 0);
    g.ui.fade(0);
    g.ui.subtitle("St. Aubrey Memorial. Closed for thirty years. This should be a simple assignment. Get the footage and leave.", 5);
    g.requestSave("start", true);
  });
  g.teleport("surface", 0, 28.5, 0);
  g.handsVisible = false;
  g.ui.fade(1);
  t.at(0.3, () => { g.ui.fade(0); g.ui.subtitle("THE LAST SHIFT\nChapter 1 — The Abandoned Hospital", 4); });
  t.at(5, () => g.ui.subtitle("Flashlight. Phone. Camera. That's everything. [Click to skip]", 3.5));
  t.at(8.4, () => { g.handsVisible = true; });
  t.at(9.5, () => g.audio.scrape(v(0, 1.2, 24)));
  t.frame = (time) => {
    if (time < 8) {
      const k = ease(time / 8);
      look(g, v(THREE.MathUtils.lerp(-14, -1.5, k), THREE.MathUtils.lerp(7.5, 1.9, k), THREE.MathUtils.lerp(38, 31, k)), v(0, THREE.MathUtils.lerp(4.5, 1.7, k), 10));
    } else {
      const k = ease((time - 8) / 4.5);
      look(g, v(THREE.MathUtils.lerp(-1.5, 0, k), 1.66 + Math.sin(time * 7) * 0.025 * (1 - k), THREE.MathUtils.lerp(31, 28.5, k)), v(0, 1.66, 10));
    }
  };
  return t;
}

export function fallSequence(g: Game) {
  const start = g.camera.position.clone();
  const yaw = g.player.yaw, pitch = g.player.pitch;
  const debris = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 0.12, 0.18), new THREE.MeshStandardMaterial({ color: 0x55554f, roughness: 0.9 }), 70);
  const seeds = Array.from({ length: 70 }, () => [Math.random() * 3 - 1.5, Math.random() * 3 - 1.5, Math.random(), Math.random() * 6]);
  debris.frustumCulled = false;
  const dummy = new THREE.Object3D();
  const t = new Timeline(12, () => {
    g.scene.remove(debris);
    g.ui.fade(0);
    g.teleport("basement", 101, 3.2, 0);
    g.data.flags.checked_light = false;
    g.flashlight.on = false;
    g.setFlag("fell");
    g.ui.subtitle("Where am I...? This place isn't on the floor plan. The flashlight… [F]", 5);
    g.requestSave("fell", true);
  });
  t.at(0, () => { g.audio.metal(v(-18, 0, -30), 0.4); g.ui.subtitle("What was that sound...? The floor just moved—", 2); });
  t.at(1.1, () => {
    g.audio.collapse();
    g.scene.add(debris);
    g.hands.play("fall");
  });
  t.at(3, () => { g.ui.fade(1); g.audio.bang(undefined, 1.2); });
  t.at(5.2, () => { g.scene.remove(debris); g.teleport("basement", 101, 3.2, 0); g.flashlight.on = false; g.player.shake = 0; });
  t.at(6.4, () => { g.ui.fade(0.35); g.hands.play("brace"); g.audio.cloth(); });
  t.at(8.6, () => g.ui.fade(0));
  t.at(9.5, () => g.audio.growl(v(120, 1, -6), 0.5));
  t.frame = (time) => {
    g.camera.rotation.set(pitch, yaw, 0, "YXZ");
    if (time < 1.1) {
      g.player.shake = time * 0.7;
      g.camera.position.copy(start);
      g.camera.position.y += (Math.random() - 0.5) * 0.04 * time;
    } else if (time < 5.2) {
      const d = time - 1.1;
      g.camera.position.set(start.x, start.y - d * d * 2.4, start.z);
      g.camera.rotation.set(pitch - Math.min(0.5, d * 0.35), yaw, Math.sin(d * 3) * 0.22 * d, "YXZ");
      seeds.forEach(([x, z, s, r], i) => {
        dummy.position.set(start.x + x, 0.4 + s * 2 - d * d * (1.4 + s * 1.6), start.z + z);
        dummy.rotation.set(r + d * 3 * s, r * 2, d * 4 * (s - 0.5));
        dummy.updateMatrix();
        debris.setMatrixAt(i, dummy.matrix);
      });
      debris.instanceMatrix.needsUpdate = true;
    } else {
      const k = ease((time - 6.2) / 4.8);
      g.camera.position.set(101, THREE.MathUtils.lerp(0.28, 1.66, k), 3.2);
      g.camera.rotation.set(THREE.MathUtils.lerp(0.55, 0, k), 0, THREE.MathUtils.lerp(1.1, 0, ease((time - 6) / 3)) + Math.sin(time * 2) * 0.03 * (1 - k), "YXZ");
    }
  };
  return t;
}

export function deathSequence(g: Game) {
  const t = new Timeline(3.4, () => g.gameOver());
  const from = g.camera.position.clone();
  const e = g.ai.pos.clone();
  const dir = e.clone().sub(g.player.pos).setY(0);
  if (dir.lengthSq() < 0.01) dir.set(0, 0, -1);
  dir.normalize();
  const p = from.clone().setY(1.66);
  t.at(0, () => { g.audio.shriek(); g.audio.stinger(); g.flashlight.on = true; });
  t.at(1.1, () => { g.hands.play("death"); g.audio.bang(undefined, 1); });
  t.at(2.2, () => g.ui.fade(1, "#160000"));
  t.frame = (time, dt) => {
    // it closes in, the camera is wrenched around to face it, then drops
    g.ai.script(p.x + dir.x * 0.85, p.z + dir.z * 0.85, Math.atan2(-dir.x, -dir.z));
    g.ai.model.animate(dt, time, 0, "attack", g.camera.position);
    const fall = ease((time - 1.1) / 1.4);
    const face = v(g.ai.pos.x, 2.12 - fall * 0.3, g.ai.pos.z);
    const cam = p.clone();
    cam.y -= fall * 1.25;
    look(g, cam, face, fall * 0.6 + (Math.random() - 0.5) * 0.06);
    g.distort = Math.min(1, time * 0.4);
    g.damage = Math.min(1, time * 0.5);
  };
  return t;
}

export function badEnding(g: Game) {
  const con = v(143.2, 1.66, -6), core = v(152, 3, -6);
  const t = new Timeline(36, () => g.finishEnding("bad"));
  g.teleport("basement", con.x, con.z, -Math.PI / 2);
  g.handsVisible = true;
  const say = (s: string, d = 3.5) => g.ui.subtitle(s, d);
  const droppedCam = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.13), new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.4, metalness: 0.5 }));
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.08, 18), body.material);
  lens.rotation.x = Math.PI / 2;
  lens.position.z = 0.1;
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.012), new THREE.MeshBasicMaterial({ color: 0xff2010 }));
  led.position.set(0.08, 0.07, 0.03);
  droppedCam.add(body, lens, led);

  t.at(0, () => { g.audio.score("bad"); g.audio.power(); say("Come on… start. Please work."); g.director.redAlert = 40; });
  t.at(3.5, () => { say("PROCESSOR CORE: SIGNAL MASS 1 → 2 → 2 → 2"); g.audio.alarm(); });
  t.at(7, () => { say("The readings aren't going down. They're getting higher."); g.audio.growl(core, 1.5); g.audio.growl(v(140, 2, 4), 1); });
  t.at(10.5, () => { g.ai.script(148.4, -6, -Math.PI / 2); g.audio.shriek(core); say("It's not dying."); g.hands.play("fall"); });
  t.at(16, () => { say("“Thank you.” That voice… it sounds like mine."); g.audio.stinger(); });
  t.at(19, () => { g.audio.collapse(); g.audio.shriek(); say("It's getting inside me. I can feel it—"); });
  t.at(24.3, () => { g.ui.fade(1); g.audio.bang(undefined, 1); g.ai.despawn(); g.hands.stop(); });
  t.at(25, () => say("In the dark, a voice whispers: “Your shift starts now.”", 4));
  t.at(29, () => {
    g.director.redAlert = 0;
    g.distort = 0;
    g.damage = 0;
    g.handsVisible = false;
    g.flashlight.on = false;
    g.teleport("surface", 0.5, 4.6, 0);
    droppedCam.position.set(0.2, 0.07, 2.6);
    droppedCam.rotation.set(0, 0.5, 0.18);
    g.scene.add(droppedCam);
    g.ui.fade(0);
    say("The lobby. Just as I left it. The camera is still recording.", 4);
    g.audio.phone(v(-2.9, 1.2, 0.6));
  });
  t.at(33.5, () => { g.audio.scrape(v(0, 1.4, 24)); say("Outside, the gate creaks open. Someone is coming in."); });
  t.at(35.6, () => { g.ui.fade(1); g.scene.remove(droppedCam); });
  t.frame = (time, dt) => {
    if (time < 24.3) {
      const shake = Math.min(1, time / 18) * (g.settings.reduceFx ? 0.015 : 0.06);
      const pull = ease((time - 18.5) / 5.5);
      const cam = con.clone().lerp(v(150.4, 2.7, -6), pull);
      cam.x += (Math.random() - 0.5) * shake;
      cam.y += (Math.random() - 0.5) * shake;
      let target = core.clone();
      if (g.ai.state === "SCRIPTED") {
        const k = ease((time - 10.5) / 7.5);
        const ex = THREE.MathUtils.lerp(148.4, 144.3, k) + pull * 6;
        g.ai.pos.set(ex, pull * 1.2, -6 + Math.sin(time * 2) * 0.05);
        g.ai.speed = time < 18 ? 0.8 : 0;
        g.ai.facing = -Math.PI / 2;
        if (time > 16) g.ai.model.animate(dt, time, 0, "attack", g.camera.position);
        target = v(ex, 2 + pull, -6).lerp(core, Math.max(0, pull - 0.6) * 2);
        // overlapping images: flashes of its face filling your view
        if (time > 17 && Math.sin(time * 9) * Math.sin(time * 3.3) > 0.55) {
          g.ai.pos.set(cam.x + 0.55, cam.y - 2.25, cam.z);
        }
      }
      look(g, cam, target, Math.sin(time * 1.7) * 0.02 + pull * pull * 2.4);
      g.distort = ease((time - 8) / 15);
      g.damage = ease((time - 14) / 10) * 0.8;
    } else if (time > 29) {
      // the camera lies on the lobby floor where you dropped it
      const k = ease((time - 29) / 6.5);
      look(g, v(1.3 - k * 0.5, 0.28 + k * 0.4, 4.7 + k * 0.8), v(0, 0.2 + k * 0.9, 1), 0.12 * (1 - k));
    }
  };
  return t;
}

interface EndingAvatar {
  root: THREE.Group;
  animator: CharacterAnimator;
}

/** Dispose only per-instance skeleton and animation state; GLB geometry/materials are shared. */
function disposeEndingAvatar(avatar: EndingAvatar) {
  avatar.animator.dispose();
  avatar.root.traverse((o) => {
    const skinned = o as THREE.SkinnedMesh;
    if (skinned.isSkinnedMesh) skinned.skeleton.dispose();
  });
}

export function goodEnding(g: Game) {
  const hole = v(14, 0, 27);
  // Use the exact explorer.glb template and animation controller used by remote players.
  // Start loading now so the avatar is ready before the third-person shot begins.
  let runner: EndingAvatar | null = null;
  let runnerStarted = false;
  let runnerDisposed = false;
  let runnerPoseReady = false;
  let previousRunnerYaw = 0;
  void loadCharacter().then((template) => {
    if (runnerDisposed) return;
    const root = instantiate(template);
    root.rotation.order = "YXZ";
    runner = { root, animator: new CharacterAnimator(root, template) };
    if (runnerStarted) g.scene.add(root);
  }).catch(() => {
    // Keep the ending timeline running if the optional third-person avatar cannot load.
  });
  const extra = new THREE.Group();
  const darkHole = new THREE.Mesh(new THREE.CircleGeometry(0.52, 28), new THREE.MeshBasicMaterial({ color: 0x010202 }));
  darkHole.rotation.x = -Math.PI / 2;
  darkHole.position.set(hole.x, 0.045, hole.z);
  const bars = new THREE.Group();
  for (let i = -3; i <= 3; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, Math.sqrt(0.29 - (i * 0.14) ** 2) * 2), new THREE.MeshStandardMaterial({ color: 0x5a4030, metalness: 0.7, roughness: 0.5 }));
    b.position.set(hole.x + i * 0.14, 0.11, hole.z);
    bars.add(b);
  }
  // the lit upper window with someone standing in it
  const win = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.65), new THREE.MeshBasicMaterial({ color: 0x6f8578 }));
  win.position.set(7, 4.6, 10.28);
  const figMat = new THREE.MeshBasicMaterial({ color: 0x020303 });
  const figure = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.75, 6, 10), figMat);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), figMat);
  head.position.y = 0.72;
  figure.add(trunk, head);
  figure.position.set(7.15, 4.2, 10.3);
  figure.scale.z = 0.2;
  const under = new THREE.PointLight(0x9fc4b0, 0, 3, 1.5);
  under.position.set(hole.x + 0.2, 0.55, hole.z + 0.55);
  extra.add(darkHole, bars, win, figure, under);
  const moon = new THREE.DirectionalLight(0x8ea6d0, 1.1);
  moon.position.set(12, 20, 30);
  extra.add(moon);
  const stars = new THREE.BufferGeometry();
  stars.setAttribute("position", new THREE.Float32BufferAttribute(Array.from({ length: 700 }, () => {
    const a = Math.random() * 6.283, h = 0.2 + Math.random() * 0.8, r = Math.sqrt(1 - h * h);
    return [Math.cos(a) * r * 60, h * 60, Math.sin(a) * r * 60 + 20];
  }).flat(), 3));
  extra.add(new THREE.Points(stars, new THREE.PointsMaterial({ color: 0xc8d8ff, size: 1.6, sizeAttenuation: false, fog: false })));

  const t = new Timeline(30, () => {
    runnerDisposed = true;
    g.scene.remove(extra);
    if (runner) {
      g.scene.remove(runner.root);
      disposeEndingAvatar(runner);
      runner = null;
    }
    g.finishEnding("good");
  });
  const say = (s: string, d = 3.5) => g.ui.subtitle(s, d);
  t.at(0, () => { g.hands.play("climb"); g.audio.metal(v(211.6, 1, -40), 0.3); g.ai.despawn(); });
  t.at(1.2, () => g.audio.metal(v(211.6, 2, -40), 0.25));
  t.at(3, () => g.ui.fade(1));
  t.at(4, () => {
    g.teleport("surface", hole.x, hole.z, 0);
    g.scene.add(extra);
    g.flashlight.on = false;
    g.ui.fade(0);
    g.hands.play("climb");
    g.audio.score("good");
  });
  t.at(7.4, () => { g.hands.play("brace"); say("Fresh air. The open sky. I actually made it out."); g.audio.cloth(); });
  t.at(12.5, () => { g.audio.bang(v(hole.x, 0, hole.z), 1.2); say("—!"); g.player.shake = 1; });
  t.at(13.6, () => { under.intensity = 2.2; g.ai.script(hole.x, hole.z, 0); g.ai.pos.y = -2.12; g.ai.model.root.position.y = -2.12; g.audio.clicks(v(hole.x, 0.3, hole.z)); });
  t.at(15, () => { say("It is right beneath the grate."); g.audio.shriek(v(hole.x, 0.5, hole.z)); });
  t.at(17, () => { under.intensity = 0; g.ai.despawn(); g.handsVisible = false; runnerStarted = true; if (runner) g.scene.add(runner.root); g.audio.siren(); g.player.shake = 0; });
  t.at(22.5, () => say("Sirens. Far away, but getting closer.", 3));
  t.at(25.5, () => { say("On the third floor… someone is standing at the window. Watching.", 4); g.audio.stinger(); });
  t.at(29.2, () => g.ui.fade(1));
  t.frame = (time, dt) => {
    if (time < 4) look(g, v(210.9, 1.66 + ease(time / 3.2) * 1.0, -40), v(211.6, 2.2 + ease(time / 3) * 1.4, -40));
    else if (time < 7.4) {
      const k = ease((time - 4) / 3.4);
      look(g, v(hole.x, -0.2 + k * 1.86, hole.z + 0.2 + k * 0.8), v(hole.x - 2, 8 - k * 5, 16));
    } else if (time < 12.5) {
      // breathing, staring back at the hospital, then up at the sky
      const up = Math.sin(ease((time - 8) / 4) * Math.PI);
      look(g, v(hole.x, 1.64 + Math.sin(time * 4.4) * 0.025, hole.z + 1), v(5, 3.5 + up * 9, 10));
    } else if (time < 17) {
      const k = ease((time - 12.5) / 0.7);
      look(g, v(hole.x, 1.66, hole.z + 1.3 + ease((time - 15) / 2)), v(5, 3.5, 10).lerp(v(hole.x, 0.05, hole.z), k));
      if (g.ai.state === "SCRIPTED") g.ai.model.animate(dt, time, 0, "stare", g.camera.position);
    } else {
      // cinematic: the runner flees through the gate while the camera cranes toward the window
      const k = (time - 17) / 8;
      const from = v(13, 0, 25.5), mid = v(1.2, 0, 27), end = v(-1, 0, 39);
      const q = Math.min(1.6, k * 1.6);
      const pos = q < 0.8 ? from.clone().lerp(mid, q / 0.8) : mid.clone().lerp(end, (q - 0.8) / 0.8);
      const actor = runner;
      if (runnerStarted && actor) {
        if (!runnerPoseReady) {
          actor.root.position.copy(from);
          runnerPoseReady = true;
          previousRunnerYaw = actor.root.rotation.y;
        }
        const previous = actor.root.position.clone();
        actor.root.position.set(pos.x, 0, pos.z);
        const dx = pos.x - previous.x, dz = pos.z - previous.z;
        const distance = Math.hypot(dx, dz);
        const yaw = distance > 1e-4 ? Math.atan2(-dx, -dz) : previousRunnerYaw;
        const angle = Math.atan2(Math.sin(yaw - previousRunnerYaw), Math.cos(yaw - previousRunnerYaw));
        const turnRate = dt > 1e-4 ? angle / dt : 0;
        actor.root.rotation.y = yaw;
        actor.animator.update(dt, {
          speed: Math.min(5.6, distance / Math.max(dt, 1e-4)),
          direction: 1,
          turnRate,
          crouch: false,
          height: 0,
          action: "",
          downed: false,
        });
        previousRunnerYaw = yaw;
      }
      if (time < 23.5) look(g, v(9 - k * 4, 2.6 + k * 2.4, 36 - k * 2), v(pos.x * 0.6, 1.4 + k * 1.2, pos.z * 0.75));
      else {
        const z = ease((time - 23.5) / 4.5);
        look(g, v(5.75, 4.45, 34.4).lerp(v(7, 4.6, 14.6), z), v(3, 2.7, 25).lerp(v(7.05, 4.6, 10), ease((time - 23.5) / 2)));
      }
    }
  };
  return t;
}

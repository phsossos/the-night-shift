import * as THREE from "three";
import type { CharacterTemplate } from "./CharacterAsset";
import type { ActionName } from "../net/protocol";

export type AnimState = "idle" | "walking" | "running" | "crouching" | "jumping" | "falling" | "interacting" | "downed";

export interface Motion {
  /** ground speed in m/s, measured from the interpolated position */
  speed: number;
  /** +1 forward, -1 backwards */
  direction: number;
  turnRate: number;
  crouch: boolean;
  height: number;
  action: ActionName;
  downed: boolean;
}

const LOOPS = ["idle", "walk", "run", "sprint", "crouch_idle", "crouch_walk", "fall", "kneel", "push"] as const;
const ONCE = ["jump_start", "land", "interact", "pickup", "downed"] as const;
type ClipName = (typeof LOOPS)[number] | (typeof ONCE)[number];
const GAITS = new Set<ClipName>(["walk", "run", "sprint", "crouch_walk"]);

/** One mixer per character. Every clip stays playing and only its weight moves, so no transition can pop. */
export class CharacterAnimator {
  readonly mixer: THREE.AnimationMixer;
  state: AnimState = "idle";
  private actions = new Map<ClipName, THREE.AnimationAction>();
  private weights = new Map<ClipName, number>();
  private phase = 0;
  private air = 0;
  private landing = 0;
  private lastHeight = 0;
  private lastAction: ActionName = "";
  private wasDowned = false;
  /** seconds left of getting up: the fall played backwards */
  private rising = 0;
  private speeds: Record<string, number>;

  constructor(root: THREE.Object3D, template: CharacterTemplate) {
    this.mixer = new THREE.AnimationMixer(root);
    this.speeds = template.speeds;
    for (const name of [...LOOPS, ...ONCE]) {
      const clip = template.clips.get(name);
      if (!clip) throw new Error(`explorer.glb has no clip "${name}"`);
      const a = this.mixer.clipAction(clip);
      if ((ONCE as readonly string[]).includes(name)) {
        a.setLoop(THREE.LoopOnce, 1);
        a.clampWhenFinished = true;
      }
      a.setEffectiveWeight(name === "idle" ? 1 : 0).play();
      this.actions.set(name, a);
      this.weights.set(name, name === "idle" ? 1 : 0);
    }
  }

  private restart(name: ClipName) {
    const a = this.actions.get(name)!;
    a.reset().play();
  }

  update(dt: number, m: Motion) {
    const want: Partial<Record<ClipName, number>> = {};
    const airborne = m.height > 0.04;
    if (airborne) {
      if (this.air === 0) this.restart("jump_start");
      this.air += dt;
    } else if (this.air > 0) {
      this.air = 0;
      this.landing = 0.28;
      this.restart("land");
    }
    this.landing = Math.max(0, this.landing - dt);
    const fall = this.actions.get("downed")!;
    if (m.downed && !this.wasDowned) {
      this.rising = 0;
      fall.timeScale = 1;
      this.restart("downed");
    } else if (!m.downed && this.wasDowned) {
      this.rising = fall.getClip().duration;
      fall.paused = false;
      fall.timeScale = -1;
      fall.time = fall.getClip().duration;
    }
    this.wasDowned = m.downed;
    this.rising = Math.max(0, this.rising - dt);
    if (m.action !== this.lastAction && (m.action === "interact" || m.action === "pickup")) this.restart(m.action);
    this.lastAction = m.action;

    let fade = 9;
    if (m.downed) {
      this.state = "downed";
      want.downed = 1;
    } else if (this.rising > 0) {
      this.state = "downed";
      want.downed = 1;
    } else if (airborne) {
      const rising = m.height >= this.lastHeight && this.air < 0.3;
      this.state = rising ? "jumping" : "falling";
      want[rising ? "jump_start" : "fall"] = 1;
      fade = 14;
    } else if (m.action && m.speed < 0.4) {
      this.state = "interacting";
      want[m.action] = 1;
    } else if (m.crouch) {
      this.state = "crouching";
      const k = THREE.MathUtils.clamp(m.speed / 0.6, 0, 1);
      want.crouch_walk = k;
      want.crouch_idle = 1 - k;
    } else if (m.speed < 0.15) {
      this.state = "idle";
      // turning on the spot: shuffle the feet instead of sliding round like a statue
      const turn = THREE.MathUtils.clamp((Math.abs(m.turnRate) - 0.6) / 2.5, 0, 0.45);
      want.walk = turn;
      want.idle = 1 - turn;
    } else {
      // blend space over the measured speed of each gait
      const stops: [ClipName, number][] = [["idle", 0], ["walk", 1.3], ["run", this.speeds.run], ["sprint", 5.6]];
      const s = Math.min(m.speed, stops[stops.length - 1][1]);
      let i = 1;
      while (i < stops.length - 1 && s > stops[i][1]) i++;
      const [lo, a] = stops[i - 1], [hi, b] = stops[i];
      const k = (s - a) / (b - a);
      want[lo] = 1 - k;
      want[hi] = (want[hi] ?? 0) + k;
      this.state = m.speed > 2.9 ? "running" : "walking";
    }
    if (this.landing > 0 && !m.downed && !airborne && m.speed < 1) {
      for (const k of Object.keys(want) as ClipName[]) want[k]! *= 0.35;
      want.land = 0.65;
    }

    // gait clips share one normalised phase so feet stay in step while blending
    let stride = 0, total = 0;
    for (const n of GAITS) {
      const w = this.weights.get(n)!;
      stride += w * this.speeds[n] * this.actions.get(n)!.getClip().duration;
      total += w;
    }
    if (total > 0.01) {
      const rate = m.speed < 0.15 ? 0.9 : m.speed / Math.max(0.3, stride / total);
      this.phase = (this.phase + dt * THREE.MathUtils.clamp(rate, 0.4, 2.2) * (m.direction < 0 ? -1 : 1) + 1) % 1;
    }

    const k = 1 - Math.exp(-fade * dt);
    for (const [name, action] of this.actions) {
      const w = this.weights.get(name)! + ((want[name] ?? 0) - this.weights.get(name)!) * k;
      this.weights.set(name, w);
      action.setEffectiveWeight(w < 0.001 ? 0 : w);
      if (GAITS.has(name)) {
        action.time = this.phase * action.getClip().duration;
        action.timeScale = 0;
      }
    }
    this.lastHeight = m.height;
    this.mixer.update(dt);
  }

  dispose() {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.mixer.getRoot());
  }
}

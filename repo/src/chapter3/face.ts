/**
 * Shared facial system: emotion blending on ARKit blendshapes, blinks, eye saccades and gaze,
 * and text-driven visemes (there are no recorded voices yet; see CHAPTER-3.md).
 */
export type Weights = Record<string, number>;

const both = (name: string, v: number): Weights => ({ [name + "Left"]: v, [name + "Right"]: v });
const mix = (...w: Weights[]): Weights => Object.assign({}, ...w);

export const EXPRESSIONS: Record<string, Weights> = {
  neutral: {},
  focused: mix(both("BrowDown", 0.22), both("EyeSquint", 0.18), both("MouthPress", 0.12)),
  suspicious: mix({ BrowDownLeft: 0.5, BrowOuterUpRight: 0.3, EyeSquintLeft: 0.45, EyeSquintRight: 0.25, MouthLeft: 0.14 }, both("MouthPress", 0.2)),
  fear: mix({ BrowInnerUp: 0.85, JawOpen: 0.1 }, both("BrowOuterUp", 0.25), both("EyeWide", 0.6), both("MouthStretch", 0.4)),
  shock: mix({ BrowInnerUp: 0.75, JawOpen: 0.3 }, both("BrowOuterUp", 0.7), both("EyeWide", 0.75)),
  sad: mix({ BrowInnerUp: 0.75, MouthShrugLower: 0.25 }, both("MouthFrown", 0.6), both("EyeSquint", 0.15), both("EyeLookDown", 0.15)),
  angry: mix(both("BrowDown", 0.85), both("NoseSneer", 0.35), both("EyeSquint", 0.4), both("MouthPress", 0.4), both("MouthFrown", 0.25), { JawForward: 0.25 }),
  crying: mix({ BrowInnerUp: 1, MouthShrugLower: 0.55, JawOpen: 0.05 }, both("BrowDown", 0.2), both("EyeSquint", 0.65), both("MouthFrown", 0.7), both("MouthStretch", 0.25), both("CheekSquint", 0.35), both("EyeBlink", 0.22)),
  smile: mix(both("MouthSmile", 0.7), both("CheekSquint", 0.45), both("EyeSquint", 0.2), both("MouthDimple", 0.2)),
  gentle: mix(both("MouthSmile", 0.28), { BrowInnerUp: 0.2 }, both("EyeSquint", 0.14)),
  relief: mix({ BrowInnerUp: 0.35, JawOpen: 0.05 }, both("MouthSmile", 0.3), both("EyeBlink", 0.15)),
  guilt: mix({ BrowInnerUp: 0.55, MouthRollLower: 0.25 }, both("MouthFrown", 0.35), both("EyeLookDown", 0.45), both("MouthPress", 0.25)),
  determined: mix(both("BrowDown", 0.42), both("MouthPress", 0.45), both("EyeSquint", 0.22), { JawForward: 0.18 }),
  pain: mix({ BrowInnerUp: 0.5, JawOpen: 0.08 }, both("BrowDown", 0.5), both("EyeSquint", 0.8), both("NoseSneer", 0.4), both("MouthStretch", 0.4)),
  nervous: mix({ BrowInnerUp: 0.5, MouthRight: 0.1, MouthRollLower: 0.2 }, both("EyeWide", 0.2), both("MouthPress", 0.2)),
};

/** "fear+determined": each part contributes, the first one most */
export function expression(spec: string, intensity = 0.85): Weights {
  const parts = spec.split("+");
  const out: Weights = {};
  parts.forEach((p, i) => {
    for (const [k, v] of Object.entries(EXPRESSIONS[p] ?? {})) out[k] = Math.min(1, Math.max(out[k] ?? 0, v * intensity * (i === 0 ? 1 : 0.7)));
  });
  return out;
}

export interface Viseme { t: number; id: string; open: number }
const DIGRAPH: Record<string, string> = { ph: "FF", th: "TH", ch: "CH", tr: "CH", kh: "kk", ng: "nn", nh: "nn", sh: "CH", gi: "SS" };
const SINGLE: Record<string, string> = {
  a: "aa", e: "E", i: "I", y: "I", o: "O", u: "U", b: "PP", p: "PP", m: "PP", f: "FF", v: "FF", t: "DD", d: "DD",
  k: "kk", c: "kk", g: "kk", q: "kk", h: "kk", j: "CH", s: "SS", x: "SS", z: "SS", n: "nn", l: "nn", r: "RR", w: "U",
};
const OPEN: Record<string, number> = { aa: 0.34, E: 0.2, I: 0.1, O: 0.26, U: 0.14, DD: 0.08, kk: 0.1, CH: 0.08, nn: 0.07, RR: 0.09, TH: 0.08, SS: 0.04, FF: 0.03, PP: 0 };

/** Vietnamese / English text -> timed mouth shapes. Returns the cues and the spoken duration. */
export function visemes(text: string, rate = 1): { cues: Viseme[]; duration: number } {
  const s = text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
  const cues: Viseme[] = [];
  let t = 0.08;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (/[.…!?]/.test(c)) { cues.push({ t, id: "Sil", open: 0 }); t += c === "…" ? 0.45 : 0.28; continue; }
    if (/[,;:—]/.test(c)) { cues.push({ t, id: "Sil", open: 0 }); t += 0.2; continue; }
    if (c === " ") { cues.push({ t, id: "Sil", open: 0 }); t += 0.045; continue; }
    const two = DIGRAPH[s.slice(i, i + 2)];
    const id = two ?? SINGLE[c];
    if (two) i++;
    if (!id) continue;
    cues.push({ t, id, open: OPEN[id] ?? 0.08 });
    t += ("aeiouy".includes(c) ? 0.095 : 0.055) / rate;
  }
  cues.push({ t, id: "Sil", open: 0 });
  return { cues, duration: t + 0.1 };
}

/** Anything with named morph targets. */
export interface MorphMesh { morphTargetDictionary?: Record<string, number>; morphTargetInfluences?: number[] }

export class Face {
  private meshes: MorphMesh[];
  private current: Weights = {};
  private goal: Weights = {};
  private blinkT = 1 + Math.random() * 3;
  private blink = 0;
  private saccadeT = 0;
  private saccade = { x: 0, y: 0 };
  private cues: Viseme[] = [];
  private speakT = 0;
  private speakDur = 0;
  emotion = "neutral";
  intensity = 0.85;
  /** gaze direction relative to the head, -1..1 (x right of the character, y up) */
  look = { x: 0, y: 0 };

  constructor(meshes: MorphMesh[]) {
    this.meshes = meshes.filter((m) => m.morphTargetDictionary);
    for (const m of this.meshes) m.morphTargetInfluences?.fill(0);
  }
  set(emotion: string, intensity = 0.85) {
    this.emotion = emotion;
    this.intensity = intensity;
    this.goal = expression(emotion, intensity);
  }
  speak(text: string, rate = 1) {
    const v = visemes(text, rate);
    this.cues = v.cues;
    this.speakT = 0;
    this.speakDur = v.duration;
    return v.duration;
  }
  get speaking() {
    return this.speakT < this.speakDur;
  }
  value(name: string) {
    return this.current[name] ?? 0;
  }

  update(dt: number) {
    if ((this.blinkT -= dt) <= 0) {
      const anxious = /fear|nervous|crying/.test(this.emotion);
      this.blinkT = (anxious ? 0.9 : 2.2) + Math.random() * 2.8;
      this.blink = 0.17;
    }
    this.blink = Math.max(0, this.blink - dt);
    if ((this.saccadeT -= dt) <= 0) {
      this.saccadeT = 0.25 + Math.random() * 1.3;
      const jitter = /fear|nervous|shock/.test(this.emotion) ? 0.22 : 0.1;
      this.saccade = { x: (Math.random() - 0.5) * jitter, y: (Math.random() - 0.5) * jitter * 0.6 };
    }
    const target: Weights = { ...this.goal };
    let open = 0;
    let shape = "";
    if (this.speaking) {
      this.speakT += dt;
      let i = this.cues.length - 1;
      while (i > 0 && this.cues[i].t > this.speakT) i--;
      const c = this.cues[i];
      if (c && c.t <= this.speakT) { shape = "v_" + c.id; open = c.open; }
    }
    const k = 1 - Math.exp(-dt * 7);
    const fast = 1 - Math.exp(-dt * 24);
    // eyes: gaze plus saccade, split into the ARKit "look" shapes
    const x = Math.max(-1, Math.min(1, this.look.x + this.saccade.x));
    const y = Math.max(-1, Math.min(1, this.look.y + this.saccade.y));
    const eyes: Weights = {
      EyeLookOutRight: Math.max(0, x), EyeLookInLeft: Math.max(0, x), EyeLookOutLeft: Math.max(0, -x), EyeLookInRight: Math.max(0, -x),
      EyeLookUpLeft: Math.max(0, y), EyeLookUpRight: Math.max(0, y), EyeLookDownLeft: Math.max(0, -y), EyeLookDownRight: Math.max(0, -y),
    };
    for (const [n, v] of Object.entries(eyes)) target[n] = Math.min(1, (target[n] ?? 0) + v);
    if (open) target.JawOpen = Math.min(0.6, (target.JawOpen ?? 0) + open);
    const lid = this.blink > 0 ? Math.sin((this.blink / 0.17) * Math.PI) : 0;

    const names = new Set([...Object.keys(this.current), ...Object.keys(target)]);
    if (shape) names.add(shape);
    for (const n of names) {
      const mouth = n.startsWith("v_") || n === "JawOpen";
      const want = n.startsWith("v_") ? (n === shape && n !== "v_Sil" ? 0.75 : 0) : target[n] ?? 0;
      this.current[n] = (this.current[n] ?? 0) + (want - (this.current[n] ?? 0)) * (mouth ? fast : n.startsWith("EyeLook") ? fast * 0.8 : k);
    }
    for (const m of this.meshes) {
      const dict = m.morphTargetDictionary!, inf = m.morphTargetInfluences!;
      for (const [n, v] of Object.entries(this.current)) {
        const i = dict[n];
        if (i !== undefined) inf[i] = v;
      }
      for (const n of ["EyeBlinkLeft", "EyeBlinkRight"]) {
        const i = dict[n];
        if (i !== undefined) inf[i] = Math.min(1, (this.current[n] ?? 0) + lid);
      }
    }
  }
}

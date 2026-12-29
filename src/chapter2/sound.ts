import * as THREE from "three";
import { AudioManager } from "../audio/AudioManager";
import type { Settings } from "../game/GameState";
import type { Zone2 } from "./story";

type Raw = {
  noise(dur: number, freq: number, vol: number, type?: BiquadFilterType, pos?: THREE.Vector3, delay?: number, q?: number): void;
  tone(f0: number, f1: number, dur: number, vol: number, type?: OscillatorType, pos?: THREE.Vector3, delay?: number, music?: boolean): void;
  master: GainNode;
  noiseBuf: AudioBuffer;
};

/** filter frequency and level of each area's room tone */
const BEDS: Record<Zone2, [number, number]> = {
  office: [260, 0.05], flat: [330, 0.045], court: [700, 0.09], lobby: [220, 0.05], f7: [180, 0.05], f12: [420, 0.06],
  stairs: [500, 0.07], roof: [900, 0.12], parking: [140, 0.1], drain: [600, 0.2], depths: [110, 0.22],
};

/** Chapter 2 sound: Chapter 1's synthesiser plus residential ambience with its own volume. */
export class Sound {
  audio: AudioManager;
  private settings: Settings;
  private bed: { gain: GainNode; filter: BiquadFilterNode } | null = null;
  private current: Zone2 = "office";
  private eventT = 5;

  constructor(settings: Settings) {
    this.settings = settings;
    this.audio = new AudioManager(settings);
  }
  private get raw() {
    return this.audio as unknown as Raw;
  }

  /** must run from a user gesture */
  init() {
    this.audio.init();
    const c = this.audio.ctx;
    if (!c || this.bed) return;
    const src = c.createBufferSource();
    src.buffer = this.raw.noiseBuf;
    src.loop = true;
    const filter = c.createBiquadFilter();
    filter.type = "lowpass";
    const gain = c.createGain();
    gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(this.raw.master);
    src.start();
    this.bed = { gain, filter };
    this.zone(this.current);
  }

  apply() {
    this.audio.applyVolumes();
    this.zone(this.current);
  }

  zone(z: Zone2) {
    this.current = z;
    if (!this.bed || !this.audio.ctx) return;
    const [f, v] = BEDS[z];
    this.bed.filter.frequency.setTargetAtTime(f, this.audio.ctx.currentTime, 0.4);
    this.bed.gain.gain.setTargetAtTime(v * this.settings.ambient, this.audio.ctx.currentTime, 0.4);
  }

  private amb(fn: (v: number) => void) {
    if (this.audio.ctx && this.settings.ambient > 0) fn(this.settings.ambient);
  }

  update(dt: number, camera: THREE.Camera, s: { zone: Zone2; danger: number; chase: boolean; hidden: boolean; playing: boolean; tired: number }) {
    if (!this.audio.ctx) return;
    this.audio.listener(camera);
    const map = s.zone === "drain" || s.zone === "depths" ? "sewer" : s.zone === "parking" ? "basement" : "home";
    this.audio.update(dt, { ...s, zone: map });
    this.eventT -= dt;
    if (this.eventT > 0 || !s.playing) return;
    this.eventT = 4 + Math.random() * 9;
    const at = camera.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 16, 1, (Math.random() - 0.5) * 16));
    const r = this.raw, pick = Math.random();
    this.amb((v) => {
      if (s.zone === "court" || s.zone === "roof" || s.zone === "office" || s.zone === "flat") {
        r.noise(2.4, 420, 0.07 * v); // a car passing
        if (pick < 0.3) r.tone(392, 370, 0.5, 0.012 * v, "triangle");
      } else if (s.zone === "drain" || s.zone === "depths") {
        r.tone(70 + pick * 40, 40, 2.5, 0.12 * v, "sawtooth", at);
        if (s.zone === "depths" && pick > 0.6) r.tone(420, 120, 1.8, 0.07 * v, "sine", at, 0.6);
      } else if (pick < 0.3) {
        for (let i = 0; i < 4; i++) r.noise(0.07, 260, 0.25 * v, "lowpass", at.clone().setY(3.4), i * 0.5); // steps overhead
      } else if (pick < 0.55) r.noise(1.1, 900, 0.05 * v, "bandpass", at, 0, 8); // creak
      else if (pick < 0.75) r.tone(180, 170, 0.12, 0.08 * v, "triangle", at); // pipe knock
      else r.tone(48, 46, 3, 0.06 * v, "sawtooth"); // lift motor
    });
  }

  step(zone: Zone2, run: boolean, wet: boolean, crouch: boolean) {
    this.audio.step(run, wet, crouch);
    // hard floors click, carpet swallows
    if (!wet && this.audio.ctx && (zone === "lobby" || zone === "office" || zone === "stairs")) this.raw.noise(0.035, 2600, crouch ? 0.03 : 0.09, "bandpass");
  }
  shutter() { this.audio.click(); this.raw.noise?.call(this.audio, 0.05, 4200, 0.3, "highpass", undefined, 0.07); this.raw.tone.call(this.audio, 2400, 5200, 0.5, 0.012, "sine", undefined, 0.1); }
  ding() { this.fx((r) => { r.tone(880, 880, 0.5, 0.08); r.tone(660, 660, 0.8, 0.07, "sine", undefined, 0.3); }); }
  buzz() { this.fx((r) => { for (const d of [0, 0.5]) r.tone(150, 145, 0.35, 0.18, "square", undefined, d); }); }
  paper() { this.fx((r) => r.noise(0.18, 3400, 0.09, "highpass")); }
  pa() { this.fx((r) => { r.tone(523, 523, 0.5, 0.06); r.tone(659, 659, 0.7, 0.05, "sine", undefined, 0.4); r.noise(2, 1500, 0.04, "bandpass", undefined, 1); }); }
  windup(p: THREE.Vector3) { this.fx((r) => r.noise(0.7, 700, 0.5, "bandpass", p.clone().setY(1.6))); }
  swing(spray: boolean) { this.fx((r) => r.noise(spray ? 1.1 : 0.25, spray ? 3000 : 900, spray ? 0.3 : 0.2, spray ? "highpass" : "bandpass")); }
  impact(p: THREE.Vector3) { this.audio.bang(p.clone().setY(1.3), 0.9); this.fx((r) => r.tone(90, 40, 0.25, 0.3, "triangle")); }
  bang(p?: THREE.Vector3, v = 1) { this.audio.bang(p, v); }
  /** something light was bumped */
  knock(v: number) { this.fx((r) => r.tone(150, 60, 0.09, 0.05 + v * 0.1, "triangle")); }
  scrape(p: THREE.Vector3) { this.audio.scrape(p); }
  siren(vol: number) { this.fx((r) => { for (let i = 0; i < 3; i++) { r.tone(500, 760, 1.2, vol, "triangle", undefined, i * 2.4); r.tone(760, 500, 1.2, vol, "triangle", undefined, i * 2.4 + 1.2); } }); }
  /** each ending has its own score */
  score(kind: "normal" | "bad" | "simp" | "true") {
    this.fx((r) => {
      if (kind === "normal") { this.audio.score("good"); this.siren(0.04); return; }
      if (kind === "bad") return this.audio.score("bad");
      const chords = kind === "simp" ? [[110, 130.8, 164.8], [98, 123.5, 146.8], [87.3, 110, 164.8], [110, 138.6, 164.8]] : [[36.7, 38.9, 55], [34.6, 51.9, 73.4], [30.9, 46.2, 49], [27.5, 41.2, 82.4]];
      chords.forEach((ch, i) => ch.forEach((f) => r.tone(f, f * (kind === "true" ? 0.92 : 1.003), 6.5, 0.1, kind === "true" ? "sawtooth" : "sine", undefined, i * 5, true)));
    });
  }
  private fx(fn: (r: Raw) => void) {
    if (this.audio.ctx) fn(this.raw);
  }

  dispose() {
    this.audio.stopVoice();
    void this.audio.ctx?.close();
  }
}

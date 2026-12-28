import * as THREE from "three";
import type { Settings } from "../game/GameState";

type Out = AudioNode;

/** All sound is synthesised with WebAudio: nothing to download, nothing to 404. */
export class AudioManager {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private sfx!: GainNode;
  private music!: GainNode;
  private noiseBuf!: AudioBuffer;
  private verb!: ConvolverNode;
  private windGain!: GainNode;
  private humGain!: GainNode;
  private chaseGain!: GainNode;
  private tensionGain!: GainNode;
  private heartT = 0;
  private dripT = 2;
  private breathT = 0;
  private chaseT = 0;
  private settings: Settings;

  constructor(settings: Settings) {
    this.settings = settings;
  }

  /** Must be called from a user gesture. */
  init() {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    try {
      this.ctx = new AudioContext();
    } catch {
      return;
    }
    const c = this.ctx;
    this.master = c.createGain();
    const comp = c.createDynamicsCompressor();
    this.master.connect(comp).connect(c.destination);
    this.sfx = c.createGain();
    this.music = c.createGain();
    this.sfx.connect(this.master);
    this.music.connect(this.master);
    this.noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // cheap synthetic reverb impulse for the empty corridors
    const ir = c.createBuffer(2, c.sampleRate * 1.8, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const b = ir.getChannelData(ch);
      for (let i = 0; i < b.length; i++) b[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / b.length, 3);
    }
    this.verb = c.createConvolver();
    this.verb.buffer = ir;
    const vg = c.createGain();
    vg.gain.value = 0.35;
    this.verb.connect(vg).connect(this.sfx);

    this.windGain = this.loopNoise("bandpass", 320, 0.8);
    this.humGain = this.loopOsc([50, 100.4, 151], "sine");
    this.chaseGain = this.loopOsc([55, 58.3, 82.4], "sawtooth", 420);
    this.tensionGain = this.loopOsc([73.4, 77.8, 146.2], "triangle", 600);
    this.applyVolumes();
  }

  applyVolumes() {
    if (!this.ctx) return;
    this.master.gain.value = this.settings.master;
    this.sfx.gain.value = this.settings.sfx;
    this.music.gain.value = this.settings.music;
  }

  private loopNoise(type: BiquadFilterType, freq: number, q: number) {
    const c = this.ctx!;
    const src = c.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.value = 0;
    const lfo = c.createOscillator();
    const lg = c.createGain();
    lfo.frequency.value = 0.11;
    lg.gain.value = freq * 0.35;
    lfo.connect(lg).connect(f.frequency);
    lfo.start();
    src.connect(f).connect(g).connect(this.sfx);
    src.start();
    return g;
  }

  private loopOsc(freqs: number[], type: OscillatorType, cutoff = 2000) {
    const c = this.ctx!;
    const g = c.createGain();
    g.gain.value = 0;
    const f = c.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = cutoff;
    f.connect(g).connect(this.music);
    for (const fr of freqs) {
      const o = c.createOscillator();
      o.type = type;
      o.frequency.value = fr;
      o.connect(f);
      o.start();
    }
    return g;
  }

  private ramp(g: GainNode, v: number, t = 0.6) {
    g.gain.setTargetAtTime(v, this.ctx!.currentTime, t);
  }

  private dest(pos?: THREE.Vector3): Out {
    const c = this.ctx!;
    if (!pos) return this.sfx;
    const p = c.createPanner();
    p.panningModel = "HRTF";
    p.distanceModel = "inverse";
    p.refDistance = 2;
    p.rolloffFactor = 1.1;
    p.positionX.value = pos.x;
    p.positionY.value = pos.y;
    p.positionZ.value = pos.z;
    p.connect(this.sfx);
    p.connect(this.verb);
    return p;
  }

  listener(cam: THREE.Camera) {
    if (!this.ctx) return;
    const l = this.ctx.listener;
    const p = new THREE.Vector3(), f = new THREE.Vector3();
    cam.getWorldPosition(p);
    cam.getWorldDirection(f);
    if (l.positionX) {
      l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z;
      l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z;
      l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0;
    }
  }

  private noise(dur: number, freq: number, vol: number, type: BiquadFilterType = "lowpass", pos?: THREE.Vector3, delay = 0, q = 1) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + delay;
    const s = c.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.001, vol), t + Math.min(0.02, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.dest(pos));
    s.start(t, Math.random());
    s.stop(t + dur + 0.05);
  }

  private tone(f0: number, f1: number, dur: number, vol: number, type: OscillatorType = "sine", pos?: THREE.Vector3, delay = 0, music = false) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.05, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(music ? this.music : this.dest(pos));
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  step(run: boolean, water = false, crouch = false) {
    const v = crouch ? 0.06 : run ? 0.32 : 0.16;
    if (water) this.noise(0.35, 900 + Math.random() * 600, v * 1.3, "bandpass");
    else {
      this.noise(0.09, 500 + Math.random() * 250, v);
      this.noise(0.05, 2600, v * 0.2, "bandpass", undefined, 0.03);
    }
  }
  monsterStep(pos: THREE.Vector3, run: boolean) {
    this.tone(70, 35, 0.22, run ? 0.9 : 0.55, "sine", pos);
    this.noise(0.16, 260, run ? 0.8 : 0.45, "lowpass", pos);
  }
  growl(pos: THREE.Vector3, intensity = 1) {
    this.tone(95, 48, 1.4, 0.45 * intensity, "sawtooth", pos);
    this.tone(101, 60, 1.3, 0.3 * intensity, "square", pos);
    this.noise(1.2, 700, 0.35 * intensity, "bandpass", pos, 0.05, 5);
  }
  clicks(pos: THREE.Vector3) {
    for (let i = 0; i < 7; i++) this.noise(0.03, 1800 + Math.random() * 1500, 0.5, "bandpass", pos, i * 0.07 + Math.random() * 0.03, 8);
  }
  shriek(pos?: THREE.Vector3) {
    this.tone(420, 1100, 0.5, 0.25, "sawtooth", pos);
    this.tone(437, 160, 1.3, 0.3, "sawtooth", pos, 0.2);
    this.noise(1.1, 2400, 0.35, "bandpass", pos, 0, 3);
  }
  stinger() {
    [220, 233, 466, 493].forEach((f, i) => this.tone(f, f * 0.96, 1.6, 0.09, "sawtooth", undefined, i * 0.015, true));
    this.tone(60, 30, 1.2, 0.5, "sine", undefined, 0, true);
  }
  doorCreak(pos: THREE.Vector3, slam = false) {
    this.tone(180 + Math.random() * 60, 320, 0.8, 0.07, "sawtooth", pos);
    this.noise(0.7, 900, 0.14, "bandpass", pos, 0.05, 12);
    if (slam) this.bang(pos, 1);
  }
  bang(pos?: THREE.Vector3, vol = 1) {
    this.noise(0.5, 380, 0.9 * vol, "lowpass", pos);
    this.tone(90, 40, 0.5, 0.6 * vol, "sine", pos);
    this.metal(pos, 0.25 * vol);
  }
  metal(pos?: THREE.Vector3, vol = 0.4) {
    [523, 787, 1231, 1873].forEach((f) => this.tone(f * (0.97 + Math.random() * 0.06), f * 0.98, 0.6 + Math.random() * 0.6, vol * 0.25, "sine", pos));
    this.noise(0.08, 3000, vol, "highpass", pos);
  }
  scrape(pos: THREE.Vector3) {
    for (let i = 0; i < 5; i++) this.noise(0.35, 2800 + i * 300, 0.3, "bandpass", pos, i * 0.22, 14);
  }
  collapse() {
    for (let i = 0; i < 14; i++) this.noise(0.6, 150 + Math.random() * 700, 0.8, "lowpass", undefined, i * 0.13);
    this.tone(80, 22, 2.4, 0.8);
  }
  pickup() { this.noise(0.12, 3200, 0.14, "bandpass"); this.tone(660, 880, 0.14, 0.05); }
  confirm() { this.tone(520, 520, 0.18, 0.07, "triangle"); this.tone(780, 780, 0.35, 0.06, "triangle", undefined, 0.12); }
  denied() { this.tone(160, 140, 0.25, 0.12, "square"); }
  beep(f = 900) { this.tone(f, f, 0.08, 0.07, "square"); }
  click() { this.noise(0.04, 2400, 0.25, "bandpass"); }
  cloth() { this.noise(0.5, 1400, 0.09, "bandpass"); }
  splash(pos: THREE.Vector3) { this.noise(0.8, 1100, 0.9, "bandpass", pos); this.noise(0.5, 400, 0.6, "lowpass", pos, 0.1); }
  power() { this.tone(30, 110, 2.5, 0.35, "sawtooth"); this.noise(2, 300, 0.25); this.metal(undefined, 0.3); }
  alarm() { for (let i = 0; i < 8; i++) this.tone(620, 440, 0.55, 0.12, "square", undefined, i * 0.75); }
  siren() { for (let i = 0; i < 6; i++) { this.tone(500, 760, 1.2, 0.05, "triangle", undefined, i * 2.4); this.tone(760, 500, 1.2, 0.05, "triangle", undefined, i * 2.4 + 1.2); } }
  phone(pos: THREE.Vector3) { for (let i = 0; i < 16; i++) this.tone(i % 2 ? 1300 : 1050, 1100, 0.05, 0.2, "square", pos, i * 0.06 + (i > 7 ? 0.5 : 0)); }
  tape() {
    this.click();
    for (let i = 0; i < 18; i++) this.noise(0.9, 1800 + Math.random() * 800, 0.035, "bandpass", undefined, i * 0.7);
  }
  voice(text: string) {
    try {
      const s = window.speechSynthesis;
      s.cancel();
      const u = new SpeechSynthesisUtterance(text.replace(/["…]/g, ""));
      u.rate = 0.85; u.pitch = 0.7; u.volume = this.settings.master * this.settings.sfx;
      s.speak(u);
    } catch { /* subtitles are always shown */ }
  }
  stopVoice() { try { window.speechSynthesis.cancel(); } catch { /* none */ } }

  /** Ending / menu score: slow pads. */
  score(kind: "bad" | "good") {
    const chords = kind === "bad"
      ? [[55, 58.3, 82.4], [51.9, 77.8, 110], [46.2, 49, 69.3], [41.2, 43.6, 61.7]]
      : [[130.8, 196, 329.6], [110, 220, 261.6], [87.3, 174.6, 349.2], [130.8, 261.6, 392]];
    chords.forEach((ch, i) => ch.forEach((f) => this.tone(f, f * (kind === "bad" ? 0.94 : 1), 6.5, 0.09, kind === "bad" ? "sawtooth" : "triangle", undefined, i * 5, true)));
  }

  /** Dynamic mix. danger 0..1 (proximity), chase flag, zone ambience. */
  update(dt: number, s: { zone: string; danger: number; chase: boolean; hidden: boolean; playing: boolean; tired: number }) {
    if (!this.ctx) return;
    this.ramp(this.windGain, s.zone === "surface" ? 0.09 : s.zone === "sewer" ? 0.06 : 0.025);
    this.ramp(this.humGain, s.zone === "basement" ? 0.035 : 0.006);
    this.ramp(this.chaseGain, s.chase ? 0.16 : 0, s.chase ? 0.3 : 2.5);
    this.ramp(this.tensionGain, !s.chase && s.danger > 0.35 ? (s.danger - 0.35) * 0.09 : 0, 1.5);
    if (!s.playing) return;
    this.dripT -= dt;
    if (this.dripT < 0 && s.zone !== "surface") {
      this.dripT = 1.5 + Math.random() * (s.zone === "sewer" ? 2 : 7);
      this.tone(1400 + Math.random() * 600, 500, 0.12, 0.05);
      if (Math.random() < 0.2) this.noise(1.5, 180, 0.15);
    }
    const stress = Math.max(s.chase ? 1 : 0, s.danger, s.hidden ? 0.55 : 0);
    this.heartT -= dt;
    if (stress > 0.3 && this.heartT < 0) {
      this.heartT = 1.15 - stress * 0.7;
      this.tone(62, 40, 0.14, 0.5 * stress);
      this.tone(55, 36, 0.14, 0.35 * stress, "sine", undefined, 0.19);
    }
    this.breathT -= dt;
    if ((s.hidden || s.tired > 0.4) && this.breathT < 0) {
      this.breathT = s.hidden ? 1.9 : 1.1;
      this.noise(0.6, 900, s.hidden ? 0.05 : 0.09 * s.tired, "bandpass");
      this.noise(0.5, 600, 0.04, "bandpass", undefined, 0.75);
    }
    this.chaseT -= dt;
    if (s.chase && this.chaseT < 0) {
      this.chaseT = 0.36;
      this.tone(110, 50, 0.18, 0.35, "triangle", undefined, 0, true);
      this.noise(0.08, 3000, 0.04, "highpass");
    }
  }
}
